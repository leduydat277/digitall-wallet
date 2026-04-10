const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const { listDeviceByUser } = require('../../../../api/controllers/AgentController');

describe('AgentController.listDeviceByUser', function () {

	it('should return list devices by user', async function () {
		const req = {
			body: {}
		}
		const res = {
			ok: sinon.spy(),
			badRequest: sinon.spy(),
			serverError: sinon.spy()
		}
		await listDeviceByUser(req, res)
	})

})