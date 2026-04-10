const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { closedAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.closedAgent', () => {

		let agentCollection, locationCollection, pocketCollection, cashCodeCollection, authCollection
		let req, res
		let sandbox
		let agentId, locationId, pocketId, cashCodeId, authId

		before(() => {
			agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
			locationCollection = Location.getDatastore().manager.collection(Location.tableName)
			pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName)
			cashCodeCollection = CashCode.getDatastore().manager.collection(CashCode.tableName)
			authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
		})

		beforeEach(async () => {
			sandbox = sinon.createSandbox()
			const agentResult = await agentCollection.insertOne({
				status: constant.STATUS.ACTIVE,
				phone: 'test-phone',
				code: 'test-code',
				name: 'test-name',
				offer: new ObjectId().toString(),
			})
			agentId = agentResult.insertedId.toString()
			const locationResult = await locationCollection.insertOne({
				user: agentId,
				type: 'agent',
				status: constant.STATUS.ACTIVE,
			})
			locationId = locationResult.insertedId.toString()
			const pocketResult = await pocketCollection.insertOne({
				user: agentId,
				client: 'agent',
				balance: 0,
			})
			pocketId = pocketResult.insertedId.toString()
			const authResult = await authCollection.insertOne({
				user: agentId,
				client: 'agent',
			})
			authId = authResult.insertedId.toString()
			sandbox.stub(Agent, 'recordAgentHistory').resolves()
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
					remark: 'test-remark',
					deviceId: 'test-device-id',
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
				badRequest: sandbox.spy(),
				notFound: sandbox.spy(),
				error: sandbox.spy(),
				serverError: sandbox.spy(),
			}
		})

		afterEach(async () => {
			sandbox.restore()
			if(agentId) {
				await agentCollection.deleteOne({
					_id: new ObjectId(agentId)
				})
			}
			if(locationId) {
				await locationCollection.deleteOne({
					_id: new ObjectId(locationId)
				})
			}
			if(pocketId) {
				await pocketCollection.deleteOne({
					_id: new ObjectId(pocketId)
				})
			}
			if(cashCodeId) {
				await cashCodeCollection.deleteOne({
					_id: new ObjectId(cashCodeId)
				})
			}
			if(authId) {
				await authCollection.deleteOne({
					_id: new ObjectId(authId)
				})
			}
		})

		it('should close agent successfully', async () => {
			await closedAgent(req, res)
			expect(res.ok.called).to.be.true
			const agent = await agentCollection.findOne({
				_id: new ObjectId(agentId)
			})
			expect(agent).to.be.an('object')
			expect(agent).to.have.property('status', constant.STATUS.CLOSED)
			const auth = await authCollection.findOne({
				_id: new ObjectId(authId)
			})
			expect(auth).to.be.an('object')
			expect(auth).to.have.property('status', constant.STATUS.CLOSED)
			const location = await locationCollection.findOne({
				_id: new ObjectId(locationId)
			})
			expect(location).to.be.an('object')
			expect(location).to.have.property('status', constant.STATUS.CLOSED)
			const pocket = await pocketCollection.findOne({
				_id: new ObjectId(pocketId)
			})
			expect(pocket).to.be.an('object')
			expect(pocket).to.have.property('status', constant.STATUS.CLOSED)
		})

		it('should return invalidParams if no id provided', async () => {
			delete req.body.id
			await closedAgent(req, res)
			expect(res.invalidParams.called).to.be.true
		})

		it('should return badRequest if agent not found', async () => {
			req.body.id = new ObjectId().toString()
			await closedAgent(req, res)
			expect(res.badRequest.called).to.be.true
		})

		it('should return error if agent already closed', async () => {
			await agentCollection.updateOne({
				_id: new ObjectId(agentId)
			}, {
				$set: {
					status: constant.STATUS.CLOSED
				}
			})
			await closedAgent(req, res)
			expect(res.badRequest.called).to.be.true
		})

		it('should return bad request if location not found', async () => {
			sandbox.stub(Location, 'find').resolves(null)
			await closedAgent(req, res)
			expect(res.badRequest.called).to.be.true
		})

		it('should return error if agent pocket balance is not zero', async () => {
			await pocketCollection.updateOne({
				_id: new ObjectId(pocketId)
			}, {
				$set: {
					balance: 100
				}
			})
			await closedAgent(req, res)
			expect(res.error.called).to.be.true
			const response = res?.error?.firstCall?.args?.[0]
			expect(response).to.be.an('object')
			expect(response).to.have.property('message', respCode.DENIED_CLOSE_ACCOUNT.message)
		})

		it('should return error if user still have pending cashcodes', async () => {
			const cashCodeResult = await cashCodeCollection.insertOne({
				sender: {
					id: agentId,
				},
				status: CashCode.STATUS.PENDING,
			})
			cashCodeId = cashCodeResult.insertedId.toString()
			await closedAgent(req, res)
			expect(res.error.called).to.be.true
			const response = res?.error?.firstCall?.args?.[0]
			expect(response).to.be.an('object')
			expect(response).to.have.property('message', respCode.DENIED_CLOSE_ACCOUNT_CASHCODE.message)
		})

		it('should return server error if error occurred', async () => {
			sandbox.stub(Agent, 'updateOne').throws('Unexpected error')
			await closedAgent(req, res)
			expect(res.serverError.called).to.be.true
		})
})