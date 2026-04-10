const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const { getTransactionGroupServiceForAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.getTransactionGroupServiceForAgent', () => {

	let req, res
	
	beforeEach(() => {
		req = {
			body: {
				client: 'agent',
			}
		}
		res = {
			serverError: sinon.spy()
		}
	})

	it('should call User.getTransactionGroupServiceForAgent', async () => {
		const stub = sinon.stub(User, 'getTransactionGroupServiceByUser').resolves()
		await getTransactionGroupServiceForAgent(req, res)
		expect(stub.calledOnce).to.be.true
		stub.restore()
	})

	it('should return serverError if there is an unexpected error', async () => {
		sinon.stub(User, 'getTransactionGroupServiceByUser').throws('Unexpected error')
		await getTransactionGroupServiceForAgent(req, res)
		expect(res.serverError.called).to.be.true
	})
})