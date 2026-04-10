const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { getMasterAgentList } = require('../../../../api/controllers/AgentController');

describe('AgentController.getMasterAgentList', () => {

	let agentCollection
	let req, res
	let sandbox
	let agentId, offerId

	const CONFIG = {
		OFFER_ID: 'test-offer-id'
	}

	before(() => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
	})


	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		offerId = new ObjectId().toString()
		const agentResult = await agentCollection.insertOne({
			offer: offerId,
		})
		agentId = agentResult.insertedId.toString()
		req = {
			body: {
				offerId: CONFIG.OFFER_ID
			},
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			serverError: sandbox.spy(),
		}
		sandbox.stub(Config, 'data').value({
			FILE_UPLOAD_SETTING: {
				subConfigs: {
					AGENT: {
						value: {
							offerMapping: {
								[CONFIG.OFFER_ID]: offerId
							}
						}
					}
				}
			}
		})
	})

	afterEach(async () => {
		sandbox.restore()
		if(agentId) {
			await agentCollection.deleteOne({ _id: ObjectId(agentId) })
		}
	})

	it('should return list import successfully', async () => {
		await getMasterAgentList(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data).to.have.length.greaterThan(0)
	})

	it('should return invalidParams if no offerId provided', async () => {
		delete req.body.offerId
		await getMasterAgentList(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return empty data if there is no offerMapping', async () => {
		Config.data = {}
		await getMasterAgentList(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data).to.have.lengthOf(0)
	})

	it('should return empty data if there is no offerMapping for offerId', async () => {
		req.body.offerId = 'invalid-offer-id'
		await getMasterAgentList(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data).to.have.lengthOf(0)
	})


	it('should return server error if there is an error', async () => {
		sandbox.stub(Agent, 'find').throws('Unexpected error')
		await getMasterAgentList(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})