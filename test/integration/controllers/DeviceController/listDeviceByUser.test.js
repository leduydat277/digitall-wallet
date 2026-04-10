const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { listDeviceByUser } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.listDeviceByUser', () => {
	let deviceCollection, authCollection
  let req, res
	let sandbox
	let testDevices = [], testAuths = []
	const SEARCH = 'test-device-search'
	const USER_ID = 'test-user-id'
	const DEVICE_ID = 'test-device-id'
	before(async () => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
		authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
		const thisMoment = moment()
		const testDeviceRes = await deviceCollection.insertOne({
			deviceId: DEVICE_ID,
			client: 'test-client',
			user: {
				id: USER_ID
			},
			os: SEARCH,
			osVersion: SEARCH,
			browser: SEARCH,
			browserVersion: SEARCH,
			appVersion: SEARCH,
			lastLoginAt: thisMoment.toDate(),
			address: SEARCH,
			ip: 'test-ip',
			lat: 0,
			long: 0,
			deviceName: `test-device-name`,
			status: 'test-status',
			lockedEvents: {
				'/api/user/loginVerifyOTP': {
					lockedUntil: thisMoment.add(5, 'minutes').toDate()
				},
				'/api/user/loginWithId': {
					lockedUntil: thisMoment.add(10, 'minutes').toDate()
				}
			},
			language: 'test-language',
			createdAt: thisMoment.toDate(),
			updatedAt: thisMoment.toDate(),
			state: 'test-state',
		})
		testDevices.push(testDeviceRes.insertedId.toString())

		const testAuthRes = await authCollection.insertOne({
			user: USER_ID,
			status: 'test-status',
			lockedDevices: {
				[DEVICE_ID]: {
					events: {
						'/api/user/login': {
							lockedUntil: thisMoment.add(5, 'minutes').toDate(),
							status: constant.STATUS.LOCKED
						}
					}
				}
			}
		})
		testAuths.push(testAuthRes.insertedId.toString())
		
	})

	after(async () => {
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
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				userId: USER_ID,
				startDate: '',
				endDate: '',
				loginAtSt: '',
				loginAtEd: '',
				search: SEARCH,
				limit: 10,
				skip: 0,
			}
		}
		res = {
			ok: sinon.spy(),
			badRequest: sinon.spy(),
			serverError: sinon.spy(),
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return list device by user successfully', async () => {
		await listDeviceByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return list device by user successfully without skip and limit', async () => {
		req.body.skip = undefined
		req.body.limit = undefined
		await listDeviceByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return bad request when missing userId', async () => {
		req.body.userId = ''
		await listDeviceByUser(req, res)
		expect(res.badRequest.calledOnce).to.be.true
	})

	it('should return list device by user successfully with only startDate', async () => {
		req.body.startDate = moment().format('YYYY-MM-DD')
		await listDeviceByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return list device by user successfully with only endDate', async () => {
		req.body.endDate = moment().format('YYYY-MM-DD')
		await listDeviceByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return list device by user successfully with only loginAtSt', async () => {
		req.body.loginAtSt = moment().format('YYYY-MM-DD')
		await listDeviceByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return list device by user successfully with only loginAtEd', async () => {
		req.body.loginAtEd = moment().format('YYYY-MM-DD')
		await listDeviceByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Device, 'count').throws('Unexpected error')
		await listDeviceByUser(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})