const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const { viewDevice } = require('../../../../api/controllers/Core/DeviceController');

describe('DeviceController.viewDevice', () => {
	
	let req, res
	let sandbox

	const CONFIG = {
		DEVICE_ID: 'test-device-id',
		USER_ID: 'test-user-id',
	}

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		const deviceId = crypto.encryptAdvance(CONFIG.DEVICE_ID, configEnv.ENCRYPT_DEVICE)
		req = {
			body: { deviceId },
			info: {
				user : {
					id: CONFIG.USER_ID
				}
			}
		}
		res = {
			ok: sinon.spy(),
			invalidParams: sinon.spy(),
			serverError: sinon.spy(),
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return view device succesfully', async () => {
		await viewDevice(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data', CONFIG.DEVICE_ID)
	})

	it('should return invalid params error if request body not have deviceId', async () => {
		delete req.body.deviceId
		await viewDevice(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return invalid params error if request info not have user', async () => {
		delete req.info.user
		await viewDevice(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(crypto, 'decryptAdvance').throws('Unexpected Error')
		await viewDevice(req, res)
		expect(res.serverError.called).to.be.true
	})
})