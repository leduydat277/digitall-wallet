const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { removeDeviceAdmin } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.removeDeviceAdmin', () => {
	
	let deviceCollection, deviceHistoryCollection , tokenCollection, refreshTokenCollection
	let req, res
	let sandbox
	let testDevices = [], testTokens = [], testRefreshTokens = [], idDevice
	const CONFIG = {
		DEVICE_ID: 'test-device-id',
		USER_ID: 'test-user-id',
		CLIENT: 'officer',
	}

	before(() => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
		deviceHistoryCollection = DeviceHistory.getDatastore().manager.collection(DeviceHistory.tableName)
		tokenCollection = Token.getDatastore().manager.collection(Token.tableName)
		refreshTokenCollection = RefreshToken.getDatastore().manager.collection(RefreshToken.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		try {
			const testDeviceResult = await deviceCollection.insertOne({
				client: CONFIG.CLIENT,
				deviceId: CONFIG.DEVICE_ID,
				user: {
					id: CONFIG.USER_ID
				},
				client: CONFIG.CLIENT
			})
			idDevice = testDeviceResult.insertedId.toString()
			testDevices.push(idDevice)
	
			const testTokenResult = await tokenCollection.insertOne({
				client: CONFIG.CLIENT,
				deviceId: CONFIG.DEVICE_ID,
			})
			testTokens.push(testTokenResult.insertedId.toString())
	
			const testRefreshTokenResult = await refreshTokenCollection.insertOne({
				client: CONFIG.CLIENT,
				user: CONFIG.USER_ID,
				deviceId: CONFIG.DEVICE_ID,
			})
			testRefreshTokens.push(testRefreshTokenResult.insertedId.toString())
		} catch (error) {
			console.log('error in before each', error)
		}
		req = {
			id: 'test-request-id',
			body: {
				id: idDevice,
				note: 'test-note'
			},
			info: {
				user: {
					id: 'officer-user-id',
				},
				client: {
					code: CONFIG.CLIENT
				},
				deviceId: 'officer-device-id'
			},
			ipSource: 'test-ip',
			ip: 'test-ip',
			headers: {
				clientip: 'test-ip',
				'accept-language': 'test-language',
				'content-length': 'test-length',
				'cloudfront-viewer-country': 'test-country',
				'x-forwarded-for': 'test-forwarded-for',
			},
			connection: {
				remoteAddress: 'test-remote-address'
			}
		}
		res = {
			invalidParams: sinon.spy(),
			error: sinon.spy(),
			ok: sinon.spy(),
			serverError: sinon.spy(),
		}
	})
	
	afterEach(async () => {
		sandbox.restore()
		try {
			if (testDevices.length) {
				await deviceCollection.deleteMany({
					_id: {
						$in: testDevices.map(id => new ObjectId(id))
					}
				})
				await deviceHistoryCollection.deleteMany({
					refId: {
						$in: testDevices
					}
				})
			}
			if (testTokens.length) {
				await tokenCollection.deleteMany({
					_id: {
						$in: testTokens.map(id => new ObjectId(id))
					}
				})
			}
			if (testRefreshTokens.length) {
				await refreshTokenCollection.deleteMany({
					_id: {
						$in: testRefreshTokens.map(id => new ObjectId(id))
					}
				})
			}
		} catch (error) {
			console.log('error in after each', error)
		}
	})

	it('Should remove device successfully', async () => {
		await removeDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const device = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(device).to.be.null
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: idDevice })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', 'removed')
		const token = await tokenCollection.findOne({ _id: new ObjectId(testTokens[0]) })
		expect(token).to.be.null
		const refreshToken = await refreshTokenCollection.findOne({ _id: new ObjectId(testRefreshTokens[0]) })
		expect(refreshToken).to.be.null
	})

	it('should return invalid params error if request body not have id', async () => {
		delete req.body.id
		await removeDeviceAdmin(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return invalid params error if request body not have note', async () => {
		delete req.body.note
		await removeDeviceAdmin(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return invalid params error if request info not have user', async () => {
		delete req.info.user
		await removeDeviceAdmin(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return error if device not found', async () => {
		await deviceCollection.deleteOne({ _id: new ObjectId(idDevice) })
		await removeDeviceAdmin(req, res)
		expect(res.error.called).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_DATA_INVALID.message)
	})

	it('should return error if user remove current using device', async () => {
		req.info.deviceId = CONFIG.DEVICE_ID
		req.info.user.id = CONFIG.USER_ID
		await removeDeviceAdmin(req, res)
		expect(res.error.called).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_WRONG_DELETE_OWNER_DEVICE.message)
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Device, 'findOne').throws('Unexpected Error')
		await removeDeviceAdmin(req, res)
		expect(res.serverError.called).to.be.true
	})

	it('should return error if deviceCollection.remove return nothing', async () => {
		sandbox.stub(mongoConnector, 'getClient').returns({
			db: () => ({
				collection: () => ({
					remove: () => null
				})
			}),
			s: {
				options: {
					dbName: 'test-db'
				}
			}
		})
		await removeDeviceAdmin(req, res)
		expect(res.error.called).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_DATA_INVALID.message)
	})

	it('should return error if deviceCollection.remove return nothing removed', async () => {
		sandbox.stub(mongoConnector, 'getClient').returns({
			db: () => ({
				collection: () => ({
					remove: () => ({
						resut: {
							n: 0
						}	
					})
				})
			}),
			s: {
				options: {
					dbName: 'test-db'
				}
			}
		})
		await removeDeviceAdmin(req, res)
		expect(res.error.called).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_DATA_INVALID.message)
	})

})