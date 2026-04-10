const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { removeDevice } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.removeDevice', () => {

	let deviceCollection, tokenCollection, refreshTokenCollection
	let req, res
	let sandbox
	let testDevices = [], testTokens = [], testRefreshTokens = [], idDevice
	const DEVICE_ID = 'test-device-id'
	const USER_ID = 'test-user-id'
	const USER_PHONE = 'test-phone'
	const CLIENT_CODE = 'test-client-code'
	before(() => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
		tokenCollection = Token.getDatastore().manager.collection(Token.tableName)
		refreshTokenCollection = RefreshToken.getDatastore().manager.collection(RefreshToken.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		try {
			const testDeviceResult = await deviceCollection.insertOne({
				user: {
					phone: USER_PHONE,
					client: CLIENT_CODE,
				},
				deviceId: DEVICE_ID,
			})
			idDevice = testDeviceResult.insertedId.toString()
			testDevices.push(idDevice)
			const testTokenResult = await tokenCollection.insertOne({
				client: CLIENT_CODE,
				user: USER_ID,
				deviceId: DEVICE_ID,
			})
			testTokens.push(testTokenResult.insertedId.toString())
			const testRefreshTokenResult = await refreshTokenCollection.insertOne({
				client: CLIENT_CODE,
				user: USER_ID,
				deviceId: DEVICE_ID,
			})
			testRefreshTokens.push(testRefreshTokenResult.insertedId.toString())
		} catch (error) {
			console.log('error in before each', error)
			
		}
		req = {
			id: 'test-request-id',
			body: {
				id: idDevice
			},
			info: {
				user: {
					id: USER_ID,
					phone: USER_PHONE,
				},
				client: {
					code: CLIENT_CODE
				}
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
			ok: sinon.spy(),
			serverError: sinon.spy(),
		}
	})

	afterEach(async () => {
		sandbox.restore()
		if (testDevices.length) {
			await deviceCollection.deleteMany({
				_id: {
					$in: testDevices.map(id => new ObjectId(id))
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
	})

	it('should remove device successfully', async () => {
		await removeDevice(req, res)
		expect(res.ok.called).to.be.true
		const device = await deviceCollection.findOne({
			_id: new ObjectId(idDevice)
		})
		expect(device).to.be.an('object')
		expect(device.user).to.be.empty
		expect(device.firebaseToken).to.be.empty
		expect(device.status).to.be.equal(constant.STATUS.PENDING)

		const tokens = await tokenCollection.find({
			_id: {
				$in: testTokens.map(id => new ObjectId(id))
			}
		}).toArray()
		expect(tokens).to.be.an('array')
		expect(tokens).to.be.empty

		const refreshTokens = await refreshTokenCollection.find({
			_id: {
				$in: testRefreshTokens.map(id => new ObjectId(id))
			}
		}).toArray()
		expect(refreshTokens).to.be.an('array')
		expect(refreshTokens).to.be.empty
	})

	it('should return invalidParams if id is not provided', async () => {
		req.body.id = ''
		await removeDevice(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return invalidParams if request info not having user', async () => {
		req.info.user = undefined
		await removeDevice(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return serverError if there is an unexpected error', async () => {
		sandbox.stub(Device, 'update').throws('Unexpected error')
		await removeDevice(req, res)
		expect(res.serverError.called).to.be.true
	})
})