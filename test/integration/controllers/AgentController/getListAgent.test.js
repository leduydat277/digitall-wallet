const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { getListAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.getListAgent', function () {

	let agentCollection
	let req, res
	let sandbox
	let listAgents = []
	const SEARCH = 'test-search'
	const TYPE = 1
	const PROVINCE = 'test-province'
	const DISTRICT = 'test-district'
	before(async () => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
		const agentResult1 = await agentCollection.insertOne({
			name: `${SEARCH}1`,
			address: `${SEARCH}1`,
			avatar: 'test-avatar',
			lat: 0,
			long: 0,
		})
		listAgents.push(agentResult1.insertedId.toString())
		const agentResult2 = await agentCollection.insertOne({
			name: `${SEARCH}2`,
			address: `${SEARCH}2`,
			avatar: 'test-avatar',
			lat: 0,
			long: 0,
			province: PROVINCE,
			district: DISTRICT,
		})
		listAgents.push(agentResult2.insertedId.toString())
	})

	after(async () => {
		await agentCollection.deleteMany({
			_id: {
				$in: listAgents.map(id => new ObjectId(id))
			}
		})
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				skip: 0,
				limit: 10,
			}
		}
		res = {
			ok: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return list agents with distance and unit', async () => {
		await getListAgent(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
		const agent = response.data[0]
		expect(agent).to.have.property('distance')
		expect(agent).to.have.property('unit')
	})

	it('should return list agents by search with distance and unit', async () => {
		req.body.search = SEARCH
		await getListAgent(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
		const agent = response.data[0]
		expect(agent).to.have.property('distance')
		expect(agent).to.have.property('unit')
	})

	it('should return list agents by province with distance and unit', async () => {
		req.body.type = TYPE
		req.body.province = PROVINCE
		await getListAgent(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
		const agent = response.data[0]
		expect(agent).to.have.property('distance')
		expect(agent).to.have.property('unit')
	})

	it('should return list agents by district with distance and unit', async () => {
		req.body.type = TYPE
		req.body.district = DISTRICT
		await getListAgent(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
		const agent = response.data[0]
		expect(agent).to.have.property('distance')
		expect(agent).to.have.property('unit')
	})

	it('should still return list agents with distance and unit without skip and limit', async () => {
		delete req.body.skip
		delete req.body.limit
		await getListAgent(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
		const agent = response.data[0]
		expect(agent).to.have.property('distance')
		expect(agent).to.have.property('unit')
	})

	it('should return server error when there is an unexpected error', async () => {
		sandbox.stub(Agent, 'find').throws('Unexpected error')
		await getListAgent(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})