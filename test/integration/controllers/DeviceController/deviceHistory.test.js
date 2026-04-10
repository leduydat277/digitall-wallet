const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { deviceHistory } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.deviceHistory', () => {

	let authHistoryCollection
	let req, res
	let sandbox
	let testAuthHistories = []
	const thisMoment = moment()
	const CONFIG = {
    DEVICE_NAME: 'test-device-name',
    DEVICE_ID: 'test-device-id',
    STATUS: 'test-status',
    PHONE: 'test-phone',
    LOCK_EVENT: 'test-lock-event',
    CHANNEL: 'officer',
    IP: 'test-ip',
    TRANSREFID: 'test-transrefid',
    TYPE: 'test-type',
		USER_ID: 'test-user-id',
  }


	before(async () => {
		authHistoryCollection = AuthHistory.getDatastore().manager.collection(AuthHistory.tableName)
		const testDeviceResult = await authHistoryCollection.insertOne({
			deviceName: CONFIG.DEVICE_NAME,
			deviceId: CONFIG.DEVICE_ID,
			status: CONFIG.STATUS,
			phone: CONFIG.PHONE,
			lockEvent: CONFIG.LOCK_EVENT,
			client: CONFIG.CHANNEL,
			ip: CONFIG.IP,
			transRefId: CONFIG.TRANSREFID,
			type: CONFIG.TYPE,
			created: thisMoment.toDate(),
			updated: thisMoment.toDate(),
			user: CONFIG.USER_ID,
			createdAt: thisMoment.toDate(),
		})
		testAuthHistories.push(testDeviceResult.insertedId.toString())
	})

	after(async () => {
		if (testAuthHistories.length) {
			await authHistoryCollection.deleteMany({
				_id: {
					$in: testAuthHistories.map(id => new ObjectId(id))
				}
			})
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		const deviceId = crypto.encryptAdvance(CONFIG.DEVICE_ID, configEnv.ENCRYPT_DEVICE)
		req = {
			body: {
				skip: 0,
				limit: 10,
				deviceId: deviceId,
			}
		}
		res = {
			invalidParams: sinon.spy(),
			ok: sinon.spy(),
			serverError: sinon.spy(),
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return device history successfully', async () => {
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully without skip and limit', async () => {
		delete req.body.skip
		delete req.body.limit
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return invalid params error if request body not have deviceId', async () => {
		delete req.body.deviceId
		await deviceHistory(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return device history successfully with only startCreated', async () => {
		req.body.startCreated = thisMoment.format('YYYY-MM-DD')
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with only endCreated', async () => {
		req.body.endCreated = thisMoment.format('YYYY-MM-DD')
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with only deviceName', async () => {
		req.body.deviceName = CONFIG.DEVICE_NAME
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with only status', async () => {
		req.body.status = CONFIG.STATUS
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with only phone', async () => {
		req.body.phone = CONFIG.PHONE
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with only lockEvent', async () => {
		req.body.lockEvent = CONFIG.LOCK_EVENT
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with channel and userId', async () => {
		req.body.channel = CONFIG.CHANNEL
		req.body.userId = CONFIG.USER_ID
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with only ip', async () => {
		req.body.ip = CONFIG.IP
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with only transRefId', async () => {
		req.body.transRefId = CONFIG.TRANSREFID
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return device history successfully with only type', async () => {
		req.body.type = CONFIG.TYPE
		await deviceHistory(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return server error if auth history count throw error', async () => {
		sandbox.stub(AuthHistory, 'count').throws('Unexpected error')
		await deviceHistory(req, res)
		expect(res.serverError.called).to.be.true
	})
})
