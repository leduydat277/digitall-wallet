const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { getAgentHistory } = require('../../../../api/controllers/AgentController');

describe('AgentController.getAgentHistory', () => {

	let agentCollection, agentHistoryCollection
	let req, res
	let sandbox
	let agentId, agentHistoryId
	const thisMoment = moment()
	const CONFIG = {
		PHONE: 'test-phone'
	}

	before(async () => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
		agentHistoryCollection = AgentHistory.getDatastore().manager.collection(AgentHistory.tableName)
		const agentResult = await agentCollection.insertOne({
			phone: CONFIG.PHONE
		})
		agentId = agentResult.insertedId.toString()
		await agentHistoryCollection.insertOne({
			refId: agentId,
			createdAt: thisMoment.toDate()
		})
		agentHistoryId = agentResult.insertedId.toString()
	})

	after(async () => {
		if(agentId) {
			await agentCollection.deleteOne({ _id: ObjectId(agentId) })
		}
		if(agentHistoryId) {
			await agentHistoryCollection.deleteOne({ _id: ObjectId(agentHistoryId) })
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				id: agentId, 
				startDate: thisMoment.format('YYYY-MM-DD'), 
				endDate: thisMoment.format('YYYY-MM-DD'), 
				skip: 0,
				limit: 10
			}
		}
		res = {
			invalidParams: sandbox.spy(),
			ok: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return agent history successfully', async () => {
		await getAgentHistory(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data).to.have.length.greaterThan(0)
	})

	it('should return agent history successfully if there is only agent id provided', async () => {
		req.body = { id: agentId }
		await getAgentHistory(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data).to.have.length.greaterThan(0)
	})

	it('should return invalidParams if id is not provided', async () => {
		delete req.body.id
		await getAgentHistory(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalid params if agent is not found', async () => {
		req.body.id = new ObjectId().toString()
		await getAgentHistory(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return server error if there is an error', async () => {
		sandbox.stub(AgentHistory, 'count').throws('Unexpected error')
		await getAgentHistory(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})