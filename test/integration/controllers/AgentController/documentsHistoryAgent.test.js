const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;
const { documentsHistoryAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.documentsHistoryAgent', () => {

	let agentHistoryCollection, agentCollection
	let req, res
	let sandbox
	let thisMoment = moment()
	let agenthistoryId, agentId
	const CONFIG = {
		UPDATED_BY: 'test-updated-by',
		USER_ID: 'test-user-id'
	}

	before(async () => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
		agentHistoryCollection = AgentHistory.getDatastore().manager.collection(AgentHistory.tableName)

		const agentResult = await agentCollection.insertOne({
			createAt: thisMoment.toDate(),
			createdBy: { name: CONFIG.UPDATED_BY },
		})
		agentId = agentResult.insertedId.toString()

		const agentHistoryResult = await agentHistoryCollection.insertOne({
			refId: agentId,
			createdAt: thisMoment.toDate(),
			createdBy: { name: CONFIG.UPDATED_BY },

		})
		agenthistoryId = agentHistoryResult.insertedId.toString()
	})

	after(async () => {
		if(agenthistoryId) {
			await agentHistoryCollection.deleteOne({ _id: ObjectId(agenthistoryId) })
		}
		if (agentId) {
			await agentCollection.deleteOne({ _id: ObjectId(agentId) })
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				skip: 0,
				limit: 10, 
				from: thisMoment.format('YYYY-MM-DD'), 
				to: thisMoment.format('YYYY-MM-DD'), 
				updatedBy: CONFIG.UPDATED_BY,
				userId: agentId,
			},
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			serverError: sandbox.spy(),
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return agent document history successfully', async () => {
		await documentsHistoryAgent(req, res)
		expect(res.ok.calledOnce).to.be.true
	})

	it('should return invalid params if userId is not provided', async () => {
		delete req.body.userId
		await documentsHistoryAgent(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return server error if there is an error', async () => {
		sandbox.stub(AgentHistory, 'count').throws('Unexpected error')
		await documentsHistoryAgent(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})