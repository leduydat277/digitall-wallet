const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { listDeviceAdmin } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.listDeviceAdmin', () => {
	
	let deviceCollection
	let req, res
	let sandbox
	let testDevices = []

	const thisMoment = moment()

	const CONFIGS = {
		STATUS: 'test-status',
		NAME: 'test-name',
		PHONE: 'test-phone',
		DEVICE_NAME: 'test-device-name',
		DEVICE_ID: 'test-device-id',
		APP_VERSION: 'test-app-version',
		OS: 'test-os',
		CHANNEL: 'test-channel',
		IP: 'test-ip',
		LOCKED_EVENTS: 'test-locked-events'
	}

	before(async () => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
		const testDeviceRes = await deviceCollection.insertOne({
			lockedUntil: thisMoment.add(5, 'minutes').toDate(),
			createdAt: thisMoment.toDate(),
			lockedAt: thisMoment.toDate(),
			deviceName: CONFIGS.DEVICE_NAME,
			deviceId: CONFIGS.DEVICE_ID,
			status: CONFIGS.STATUS,
			user: {
				phone: CONFIGS.PHONE,
				name: CONFIGS.NAME,
			},
			client: CONFIGS.CHANNEL,
			appVersion: CONFIGS.APP_VERSION,
			os: CONFIGS.OS,
			ip: CONFIGS.IP,
			lockedEvents: {
				[CONFIGS.LOCKED_EVENTS]: {
					lockedUntil: thisMoment.add(5, 'minutes').toDate()
				}
			}
		})
		testDevices.push(testDeviceRes.insertedId.toString())
	})

	after(async () => {
		if (testDevices.length) {
			await deviceCollection.deleteMany({
				_id: {
					$in: testDevices.map(id => new ObjectId(id))
				}
			})
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				skip: 0,
				limit: 10,
			}
		}
		res = {
			ok: sinon.spy(),
			serverError: sinon.spy(),
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should retun list device admin successfully', async () => {
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return list device admin successfully without skip and limit', async () => {
		req.body = {}
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only startLockedUntil', async () => {
		req.body.startLockedUntil = thisMoment.format('YYYY-MM-DD')
		req.body.lockedEvents = CONFIGS.LOCKED_EVENTS
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only endLockedUntil', async () => {
		req.body.endLockedUntil = thisMoment.format('YYYY-MM-DD')
		req.body.lockedEvents = CONFIGS.LOCKED_EVENTS
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only startCreated', async () => {
		req.body.startCreated = thisMoment.format('YYYY-MM-DD')
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only endCreated', async () => {
		req.body.endCreated = thisMoment.format('YYYY-MM-DD')
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only startLockedAt', async () => {
		req.body.startLockedAt = thisMoment.format('YYYY-MM-DD')
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only endLockedAt', async () => {
		req.body.endLockedAt = thisMoment.format('YYYY-MM-DD')
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only deviceName', async () => {
		req.body.deviceName = CONFIGS.DEVICE_NAME
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only deviceId', async () => {
		req.body.deviceId = CONFIGS.DEVICE_ID
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only status', async () => {
		req.body.status = CONFIGS.STATUS
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only phone', async () => {
		req.body.phone = CONFIGS.PHONE
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only name', async () => {
		req.body.name = CONFIGS.NAME
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only channel', async () => {
		req.body.channel = CONFIGS.CHANNEL
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only appVersion', async () => {
		req.body.appVersion = CONFIGS.APP_VERSION
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only os', async () => {
		req.body.os = CONFIGS.OS
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return list device admin successfully with only ip', async () => {
		req.body.ip = CONFIGS.IP
		await listDeviceAdmin(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
		expect(response.count).to.be.greaterThan(0)
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Device, 'getDatastore').throws('Unexpected error')
		await listDeviceAdmin(req, res)
		expect(res.serverError.called).to.be.true
	})
})