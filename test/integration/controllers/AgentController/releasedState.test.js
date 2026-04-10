const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { releasedState } = require('../../../../api/controllers/AgentController');


describe('AgentController.releasedState', () => {
	let agentCollection
	let req, res
	let sandbox
	let idAgent
	const CONFIG = {
		STATE: 'inProgress'
	}

	before(() => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		const agentResult = await agentCollection.insertOne({
			state: CONFIG.STATE
		})
		idAgent = agentResult.insertedId.toString()
		req = {
			body: {
				id: idAgent
			},
			info: {
				user: {
					id: new ObjectId().toString(),
					email: 'test-officer-email',
					name: 'test-officer-name',
					roles: ['officer'],
					phone: 'test-officer-phone',
					deviceId: 'test-device-id',
				},
				client: {
					code: 'test-client-code',
				}
			},
			ipSource: 'test-ip',
			headers: {
				clientip: 'test-client-ip',
				'cloudfront-viewer-country': 'test-country',
				'x-forwarded-for': 'test-forwarded-for',
			},
			connection: {
				remoteAddress: 'test-remote-address',
			},
			ip: 'test-ip',
		}
		res = {
			ok: sandbox.spy(),
			badRequest: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(async () => {
		sandbox.restore()
		if (idAgent) {
			await agentCollection.deleteMany({
				_id: {
					$in: [new ObjectId(idAgent)]
				}
			})
		}
	})

	it('should release state successfully', async () => {
		await releasedState(req, res)
		expect(res.ok.calledOnce).to.be.true
		const agent = await agentCollection.findOne({
			_id: new ObjectId(idAgent)
		})
		expect(agent.state).to.be.equal('released')
		expect(agent.activatedBy).to.be.an('object')
		expect(agent.activatedBy.id).to.be.equal(req.info.user.id)
		expect(agent.activatedBy.name).to.be.equal(req.info.user.name)
	})

	it('should return badRequest if no id provided', async () => {
		delete req.body.id
		await releasedState(req, res)
		expect(res.badRequest.calledOnce).to.be.true
	})

	it('should return serverError if an unexpected error happens', async () => {
		sandbox.stub(Agent, 'update').throws('Unexpected error')
		await releasedState(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})