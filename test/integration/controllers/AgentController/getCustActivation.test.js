const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { getCustActivation } = require('../../../../api/controllers/AgentController');

describe('AgentController.getCustActivation', () => {

	let customerCollection
	let req, res
	let sandbox
	let idCustomer, idAgent
	const thisMoment = moment()

	before(async () => {
		customerCollection = Customer.getDatastore().manager.collection(Customer.tableName)
		idAgent = new ObjectId().toString()
		const customerResult = await customerCollection.insertOne({
			createdAt: thisMoment.toDate(),
			onBoard: {
				id: idAgent,
			}
		})
		idCustomer = customerResult.insertedId.toString()
	})

	after(async () => {
		if (idCustomer) {
			await customerCollection.deleteMany({
				_id: {
					$in: [new ObjectId(idCustomer)]
				}
			})
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				agentId: idAgent,
				skip: 0,
				limit: 10,
				cusActStart: thisMoment.format('YYYY-MM-DD'),
				cusActEnd: thisMoment.format('YYYY-MM-DD'),
			}
		}
		res = {
			ok: sandbox.spy(),
			badRequest: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	it('should get customer activation successfully', async () => {
		await getCustActivation(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should get customer activation successfully without skip and limit', async () => {
		delete req.body.skip
		delete req.body.limit
		await getCustActivation(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should return bad request if agentId is not provided', async () => {
		delete req.body.agentId
		await getCustActivation(req, res)
		expect(res.badRequest.calledOnce).to.be.true
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Customer, 'find').throws('Unexpected error')
		await getCustActivation(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})