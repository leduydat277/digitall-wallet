const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { logOutDeviceAdmin } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.logOutDeviceAdmin', () => {

	let deviceCollection, authCollection, authHistoryCollection, deviceHistoryCollection
	let req, res
	let sandbox
	let testDevices = [], testAuths = [], testAuthHistories = [], idDevice, idAuth, idAuthHistory
	const CONFIG = {
		USER_ID: 'test-user-id',
		LOCKED_EVENT: 'test-locked-event',
		DEVICE_ID: 'test-device-id',
		CLIENT: 'test-client',
	}
	before(() => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
		authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
		authHistoryCollection = AuthHistory.getDatastore().manager.collection(AuthHistory.tableName)
		deviceHistoryCollection = DeviceHistory.getDatastore().manager.collection(DeviceHistory.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		try {
			const testDeviceResult = await deviceCollection.insertOne({
				user: {
					id: CONFIG.USER_ID
				},
				deviceId: CONFIG.DEVICE_ID,
				client: CONFIG.CLIENT,
				status: constant.STATUS.ACTIVE
			})
			idDevice = testDeviceResult.insertedId.toString()
			testDevices.push(idDevice)
			const testAuthResult = await authCollection.insertOne({
				user: CONFIG.USER_ID,
			})
			idAuth = testAuthResult.insertedId.toString()
			testAuths.push(idAuth)
			const testAuthHistoryResult = await authHistoryCollection.insertOne({
				user: CONFIG.USER_ID,
				deviceId: CONFIG.DEVICE_ID,
				client: CONFIG.CLIENT,
				status: constant.STATUS.ACTIVE,
			})
			idAuthHistory = testAuthHistoryResult.insertedId.toString()
			testAuthHistories.push(idAuthHistory)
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
					id: CONFIG.USER_ID,
				},
				client: {
					code: CONFIG.CLIENT
				},
				deviceId: CONFIG.DEVICE_ID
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
			error	: sinon.spy(),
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
		if (testAuths.length) {
			await authCollection.deleteMany({
				_id: {
					$in: testAuths.map(id => new ObjectId(id))
				}
			})
		}
		if (testAuthHistories.length) {
			await authHistoryCollection.deleteMany({
				_id: {
					$in: testAuthHistories.map(id => new ObjectId(id))
				}
			})
		}
	})

	it('should log out admin device successfully', async () => {
		await logOutDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const authHistory = await authHistoryCollection.findOne({ _id: new ObjectId(idAuthHistory) })
		expect(authHistory).to.be.an('object')
		expect(authHistory).to.have.property('status', constant.STATUS.EXPIRED)
		const device = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(device).to.be.an('object')
		expect(device).to.have.property('status', constant.STATUS.PENDING)
		expect(device).to.have.property('checksum')
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: idDevice })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', 'logOutDeviceInDevice')
	})

	it('should return invalid params error if request body not having id', async () => {
		delete req.body.id
		await logOutDeviceAdmin(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return error if device not found', async () => {
		req.body.id = 'test-not-found-id'
		await logOutDeviceAdmin(req, res)
		expect(res.error.called).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_LOG_OUT_DEVICE.message)
	})

	it('should return error if auth not found', async () => {
		sandbox.stub(Auth, 'findOne').returns({
			select: sinon.stub().returns(null)
		})
		await logOutDeviceAdmin(req, res)
		expect(res.error.called).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_DATA_INVALID.message)
	})

	it('should only update auth history without update device if device status is pending', async () => {
		await deviceCollection.updateOne({ _id: new ObjectId(idDevice) }, {
			$set: {
				status: constant.STATUS.PENDING
			}
		})
		await logOutDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const authHistory = await authHistoryCollection.findOne({ _id: new ObjectId(idAuthHistory) })
		expect(authHistory).to.be.an('object')
		expect(authHistory).to.have.property('status', constant.STATUS.EXPIRED)
	})

	it('should log out admin device successfully and reset device lock events if device have lockedEvents', async () => {
		await deviceCollection.updateOne({ _id: new ObjectId(idDevice) }, {
			$set: {
				lockedEvents: {[CONFIG.LOCKED_EVENT]: {}}
			}
		})
		await logOutDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const authHistory = await authHistoryCollection.findOne({ _id: new ObjectId(idAuthHistory) })
		expect(authHistory).to.be.an('object')
		expect(authHistory).to.have.property('status', constant.STATUS.EXPIRED)
		const device = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(device).to.be.an('object')
		expect(device).to.have.property('status', constant.STATUS.PENDING)
		expect(device).to.have.property('checksum')
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: idDevice })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', 'logOutDeviceInDevice')
	})

	it('should log out admin device and reset locked until successfully if is locked until expired', async () => {
		await deviceCollection.updateOne({ _id: new ObjectId(idDevice) }, {
			$set: {
				lockedUntil: moment().subtract(5, 'minutes').toDate()
			}
		})
		await logOutDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const authHistory = await authHistoryCollection.findOne({ _id: new ObjectId(idAuthHistory) })
		expect(authHistory).to.be.an('object')
		expect(authHistory).to.have.property('status', constant.STATUS.EXPIRED)
		const device = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(device).to.be.an('object')
		expect(device).to.have.property('status', constant.STATUS.PENDING)
		expect(device).to.have.property('checksum')
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: idDevice })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', 'logOutDeviceInDevice')
	})

	it('should log out admin device and reset user auth locked until successfully if user auth is locked until time', async () => {
		await authCollection.updateOne({ _id: new ObjectId(idAuth) }, {
			$set: {
				lockedUntil: moment().subtract(5, 'minutes').toDate()
			}
		})
		await logOutDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const authHistory = await authHistoryCollection.findOne({ _id: new ObjectId(idAuthHistory) })
		expect(authHistory).to.be.an('object')
		expect(authHistory).to.have.property('status', constant.STATUS.EXPIRED)
		const device = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(device).to.be.an('object')
		expect(device).to.have.property('status', constant.STATUS.PENDING)
		expect(device).to.have.property('checksum')
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: idDevice })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', 'logOutDeviceInDevice')
	})

	it('should log out admin device and reset user auth lock events successfully if user auth have locked events', async () => {
		await authCollection.updateOne({ _id: new ObjectId(idAuth) }, {
			$set: {
				lockedEvents: {[CONFIG.LOCKED_EVENT]: {}}
			}
		})
		await logOutDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const authHistory = await authHistoryCollection.findOne({ _id: new ObjectId(idAuthHistory) })
		expect(authHistory).to.be.an('object')
		expect(authHistory).to.have.property('status', constant.STATUS.EXPIRED)
		const device = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(device).to.be.an('object')
		expect(device).to.have.property('status', constant.STATUS.PENDING)
		expect(device).to.have.property('checksum')
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: idDevice })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', 'logOutDeviceInDevice')
	})

	it('should log out admin device and reset user auth lock devices successfully if user auth have locked devices', async () => {
		await authCollection.updateOne({ _id: new ObjectId(idAuth) }, {
			$set: {
				lockedDevices: [CONFIG.DEVICE_ID]
			}
		})
		await logOutDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const authHistory = await authHistoryCollection.findOne({ _id: new ObjectId(idAuthHistory) })
		expect(authHistory).to.be.an('object')
		expect(authHistory).to.have.property('status', constant.STATUS.EXPIRED)
		const device = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(device).to.be.an('object')
		expect(device).to.have.property('status', constant.STATUS.PENDING)
		expect(device).to.have.property('checksum')
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: idDevice })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', 'logOutDeviceInDevice')
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Device, 'findOne').throws('Unexpected Error')
		await logOutDeviceAdmin(req, res)
		expect(res.serverError.called).to.be.true
	})
})