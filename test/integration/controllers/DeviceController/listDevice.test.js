const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { listDevice } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.listDevice', () => {
	let deviceCollection, requestDeviceCollection
  let req, res
	let sandbox
	let testDevices = [], testRequestDevices = []
	const SEARCH = 'test-device-os'
	const USER_ID = 'test-user-id'
	before(async () => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
		requestDeviceCollection = RequestDevice.getDatastore().manager.collection(RequestDevice.tableName)

		const testDeviceRes1 = await deviceCollection.insertOne({
			deviceId: 'test-device-id-1',
			deviceName: 'test-device-name-1',
			os: SEARCH,
			osVersion: SEARCH,
			state: Device.STATE.UNAUTHORIZED,
			user: {
				id: USER_ID
			}
		})
		testDevices.push(testDeviceRes1.insertedId.toString())
		const testDeviceRes2 = await deviceCollection.insertOne({
			deviceId: 'test-device-id-2',
			deviceName: 'test-device-name-2',
			os: SEARCH,
			osVersion: SEARCH,
			user: {
				id: USER_ID
			}
		})
		testDevices.push(testDeviceRes2.insertedId.toString())
		const testRequestDeviceRes1 = await requestDeviceCollection.insertOne({
			device: {
				deviceId: 'test-device-id-1',
				deviceName: 'test-device-name-1',
			}
		})
		testRequestDevices.push(testRequestDeviceRes1.insertedId.toString())
		const testRequestDeviceRes2 = await requestDeviceCollection.insertOne({
			device: {
				deviceId: 'test-device-id-2',
				deviceName: 'test-device-name-2',
			}
		})
		testRequestDevices.push(testRequestDeviceRes2.insertedId.toString())
	})

	after(async () => {
		if (testDevices.length) {
			await deviceCollection.deleteMany({
				_id: {
					$in: testDevices.map(id => new ObjectId(id))
				}
			})
		}
		if (testRequestDevices.length) {
			await requestDeviceCollection.deleteMany({
				_id: {
					$in: testRequestDevices.map(id => new ObjectId(id))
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
				search: SEARCH,
				createdAt: {
					'>=': moment().format('YYYY-MM-DD'),
					'<=': moment().format('YYYY-MM-DD')
				}
			},
			info: {
				user: {
					id: USER_ID,
				}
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

	it('should return list device successfully', async () => {
		await listDevice(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return list device successfully without skip and limit', async () => {
		req.body.skip = undefined
		req.body.limit = undefined
		await listDevice(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response).to.have.property('count')
		expect(response.count).to.be.a('number')
	})

	it('should return server error if device count throw error', async () => {
		sandbox.stub(Device, 'count').throws('Unexpected error')
		await listDevice(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})