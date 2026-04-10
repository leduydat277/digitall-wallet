const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { logOutDevice } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.logOutDevice', () => {

	let deviceCollection
	let req, res
	let sandbox
	let testDevices = [], idDevice
	const DEVICE_ID = 'test-device-id'
	const USER_ID = 'test-user-id'
	const CLIENT_CODE = 'test-client-code'
	before(async () => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		try {
			const testDeviceResult = await deviceCollection.insertOne({
				deviceId: DEVICE_ID,
				user: {
					id: USER_ID
				},
				client: CLIENT_CODE,
			})
			idDevice = testDeviceResult.insertedId.toString()
			testDevices.push(idDevice)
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
			badRequest: sinon.spy(),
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
	})

	it('should log out device successfully', async () => {
		await logOutDevice(req, res)
		expect(res.ok.calledOnce).to.be.true

		const device = await deviceCollection.findOne({ _id: new ObjectId(idDevice) })
		expect(device).to.be.an('object')
		expect(device.status).to.equal(constant.STATUS.LOCKED)
	})

	it('should return badRequest if request body is empty', async () => {
		req.body = {}
		await logOutDevice(req, res)
		expect(res.badRequest.calledOnce).to.be.true
	})

	it('should return badRequest if not having user', async () => {
		req.info.user = undefined
		await logOutDevice(req, res)
		expect(res.badRequest.calledOnce).to.be.true
	})

	it('should return server error if having error when update device', async () => {
		sandbox.stub(Device, 'update').throws('Unexpected error')
		await logOutDevice(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})