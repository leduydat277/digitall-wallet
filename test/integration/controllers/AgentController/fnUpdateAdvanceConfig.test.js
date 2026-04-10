const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { fnUpdateAdvanceConfig } = require('../../../../api/controllers/AgentController');

describe('AgentController.fnUpdateAdvanceConfig', () => {

	let agentCollection
	let req, res
	let sandbox
	let agentId

	before(() => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		const agentResult = await agentCollection.insertOne({})
		agentId = agentResult.insertedId.toString()
		req = {
			id: 'req-id',
			ipSource: 'req-ip-source',
			headers: {
				clientip: 'req-client-ip',
				'accept-language': 'en',
				'content-length': 0,
				'cloudfront-viewer-country': 'US',
				'x-forwarded-for': 'req-x-forwarded-for',
			},
			ip: 'req-ip',
			connection: {
				remoteAddress: 'req-remote-address',
			},
			body: {
				id: agentId,
				type: 'internal',
				n: 100,
			},
			info: {
				user: {
					id: new ObjectId().toString(),
					email: 'test-email',
					phone: 'test-phone',
					name: 'test-name',
					roles: ['officer'],
				},
				client: {
					code: 'officer',
				}
			}
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			notFound: sandbox.spy(),
			serverError: sandbox.spy(),
		}
	})

	afterEach(async () => {
		if(agentId) {
			await agentCollection.deleteOne({ _id: ObjectId(agentId) })
		}
		sandbox.restore()
	})

	it('should update advance config successfully', async () => {
		await fnUpdateAdvanceConfig(req, res)
		expect(res.ok.calledOnce).to.be.true
	})

	it('should return invalidParams if id is not provided', async () => {
		delete req.body.id
		await fnUpdateAdvanceConfig(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if type is not provided', async () => {
		delete req.body.type
		await fnUpdateAdvanceConfig(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if type is not valid', async () => {
		req.body.type = 'invalid'
		await fnUpdateAdvanceConfig(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if type is internal and n is not provided', async () => {
		delete req.body.n
		await fnUpdateAdvanceConfig(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return notFound if agent is not found', async () => {
		req.body.id = new ObjectId().toString()
		await fnUpdateAdvanceConfig(req, res)
		expect(res.notFound.calledOnce).to.be.true
	})

	it('should return serverError if update advance config failed', async () => {
		sandbox.stub(Agent, 'findOne').throws()
		await fnUpdateAdvanceConfig(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
});