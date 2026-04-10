const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { resetPassword } = require('../../../../api/controllers/AgentController');

describe('AgentController.resetPassword', function () {

	let agentCollection, authCollection
	let req, res
	let sandbox
	let listAgents = [], listAuths = [], idAgent, idAuth

	before(() => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
		authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		try {
			const agentResult = await agentCollection.insertOne({
				name: 'test-agent',
				code: 'test-code',
				phone: 'test-phone',
				offer: 'test-offer',
			})
			idAgent = agentResult.insertedId.toString()
			listAgents.push(idAgent)
			const authResult = await authCollection.insertOne({
				user: idAgent,
				client: 'agent',
			})
			idAuth = authResult.insertedId.toString()
			listAuths.push(idAuth)
		} catch (error) {
			console.error('Error in before each:', error)
		}
		req = {
			id: 'req-id',
			info: {
				user: {
					id: 'test-user-id',
					email: 'test-email',
					name: 'test-name',
					roles: ['test-role'],
					phone: ['test-phone'],
					deviceId: 'test-device-id',
					client: 'test-client'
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
			body: {
				user: idAgent,
				note: 'test-note',
			}
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			notFound: sandbox.spy(),
			error: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(async () => {
		sandbox.restore()
		try {
			await agentCollection.deleteMany({
				_id: {
					$in: listAgents.map(id => new ObjectId(id))
				}
			})
			await authCollection.deleteMany({
				_id: {
					$in: listAuths.map(id => new ObjectId(id))
				}
			})
		} catch (error) {
			console.error('Error in after each:', error)
		}
	})

	it('should reset password successfully', async () => {
		await resetPassword(req, res)
		expect(res.ok.calledOnce).to.be.true
		const auth = await authCollection.findOne({
			_id: new ObjectId(idAuth)
		})
		expect(auth).to.be.an('object')
		expect(auth).to.have.property('password')
		expect(auth).to.have.property('checksum')
	})

	it('should return invalid params if requset body not have user', async () => {
		delete req.body.user
		await resetPassword(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalid params if requset body not have note', async () => {
		delete req.body.note
		await resetPassword(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return not found if user not found', async () => {
		sandbox.stub(Agent, 'findOne').returns(null)
		await resetPassword(req, res)
		expect(res.notFound.calledOnce).to.be.true
	})

	it('should return not found if user auth is not found', async () => {
		sandbox.stub(Auth, 'findOne').returns(null)
		await resetPassword(req, res)
		expect(res.notFound.calledOnce).to.be.true
	})

	it('should return error if update auth return nothing', async () => {
		sandbox.stub(Auth, 'update').returns([])
		await resetPassword(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.RESET_PASSWORD_FAILED.message)
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Agent, 'findOne').throws('Unexpected error')
		await resetPassword(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})