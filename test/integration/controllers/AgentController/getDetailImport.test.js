const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { getDetailImport } = require('../../../../api/controllers/AgentController');

describe('AgentController.getDetailImport', () => {

	let req, res
	let sandbox

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				parent: 'req-parent',
			},
		}
		res = {
			invalidParams: sandbox.spy(),
			serverError: sandbox.spy(),
		}
		sandbox.stub(TaskQueue, 'getDetailImport').resolves({
				data: [], count: 0, link: '',
		})
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return import detail successfully', async () => {
		await getDetailImport(req, res)
		expect(TaskQueue.getDetailImport.calledOnce).to.be.true
	})

	it('should return invalidParams if no parent provided', async () => {
		delete req.body.parent
		await getDetailImport(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return server error if there is an error', async () => {
		TaskQueue.getDetailImport.throws('Unexpected error')
		await getDetailImport(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})