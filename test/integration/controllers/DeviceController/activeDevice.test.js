const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { activeDevice } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.activeDevice', () => {

	let deviceCollection, deviceHistoryCollection
	let req, res
	let testDevices = [], idDevice
	let sandbox
	const CONFIG = {
		DEVICE_ID: 'test-device-id',
		USER_ID: 'test-user-id',
		CLIENT_CODE: 'officer',
	}


	before(() => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
		deviceHistoryCollection = DeviceHistory.getDatastore().manager.collection(DeviceHistory.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		try {
			const testDeviceResult = await deviceCollection.insertOne({
				client: CONFIG.CLIENT_CODE,
				deviceId: CONFIG.DEVICE_ID,
				user: {
					id: CONFIG.USER_ID
				},
				client: CONFIG.CLIENT_CODE,
				status: constant.STATUS.LOCKED
			})
			idDevice = testDeviceResult.insertedId.toString()
			testDevices.push(idDevice)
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
					code: CONFIG.CLIENT_CODE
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
			error: sinon.spy(),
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
			await deviceHistoryCollection.deleteMany({
				refId: {
					$in: testDevices
				}
			})
		}
	})

	it('should active device successfully', async () => {
		await activeDevice(req, res)
		expect(res.ok.called).to.be.true
		const updatedDevice = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(updatedDevice).to.be.an('object')
		expect(updatedDevice).to.have.property('status', constant.STATUS.ACTIVE)
		expect(updatedDevice).to.have.property('checksum')
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: idDevice })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', constant.STATUS.ACTIVE)
	})

	it('should return invalidParams error if request body not contain id', async () => {
		delete req.body.id
		await activeDevice(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return invalidParams error if request body not contain note', async () => {
		delete req.body.note
		await activeDevice(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return invalidParams error if request info not contain user', async () => {
		delete req.info.user
		await activeDevice(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return error if device not found', async () => {
		await deviceCollection.deleteMany({ _id: new ObjectId(idDevice) })
		await activeDevice(req, res)
		expect(res.error.called).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_DATA_INVALID.message)
	})

	it('should return error if update device return nothing', async () => {
		sandbox.stub(Device, 'updateOne').returns({
			set: () => {
				return null
			}
		})
		await activeDevice(req, res)
		expect(res.error.called).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_DATA_INVALID.message)
	})

	it('should return error if update device return error', async () => {
		sandbox.stub(Device, 'updateOne').throws('Unexpected error')
		await activeDevice(req, res)
		expect(res.serverError.called).to.be.true
	})
})