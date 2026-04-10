const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { getCommissionSummary } = require('../../../../api/controllers/AgentController');

describe('AgentController.getCommissionSummary', () => {

	let agentCollection, transactionTrailCollection
	let req, res
	let sandbox
	let idAgent, idPocket, transactionTrails = []
	const thisMoment = moment()

	const CONFIG = {
		RECEIVER_PHONE: 'test-receiver-phone',
		RECEIVER_CLIENT: 'agent',
		SENDER_PHONE: 'test-sender-phone',
		SENDER_CLIENT: 'customer',
		CODE: 'test-code',
	}

	before(async () => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
		transactionTrailCollection = TransactionTrail.getDatastore().manager.collection(TransactionTrail.tableName)

		const agentResult = await agentCollection.insertOne({
			phone: CONFIG.RECEIVER_PHONE
		})
		idAgent = agentResult.insertedId.toString()
		const mockTransTrails = [
			{
				createdAt: thisMoment.toDate(),
				serviceName: 'test-service',
				status: constant.STATUS.DONE,
				outputMessage: {
					RECEIVERPHONE: CONFIG.RECEIVER_PHONE,
					RECEIVERCLIENT: CONFIG.RECEIVER_CLIENT,
					TOTALAMOUNT: 1000,
					AMOUNT: 1000,
					DISTRIBUTIONCALCULATING: {
						[new ObjectId().toString()]: {
							transAgent: { debit: 100, credit: 1000 },
							redeemAgent: { debit: 100, credit: 1000 },
						}
					},
					TRANSBODY: {
						BENEFICIARYPHONE: CONFIG.RECEIVER_PHONE,
					}
				},
			},
			{
				createdAt: thisMoment.toDate(),
				serviceName: 'test-service',
				status: constant.STATUS.DONE,
				outputMessage: {
					SENDERPHONE: CONFIG.RECEIVER_PHONE,
					SENDERCLIENT: CONFIG.RECEIVER_CLIENT,
					TOTALAMOUNT: 1000,
					AMOUNT: 1000,
					DISTRIBUTIONCALCULATING: {
						[new ObjectId().toString()]: {
							transAgent: { debit: 100, credit: 1000 },
							redeemAgent: { debit: 100, credit: 1000 },
						}
					},
					TRANSBODY: {
						SENDERPHONE: CONFIG.SENDER_PHONE,
					}
				},
			},
			{
				createdAt: thisMoment.toDate(),
				serviceName: 'test-service',
				status: constant.STATUS.DONE,
				outputMessage: {
					RECEIVERPHONE: CONFIG.RECEIVER_PHONE,
					RECEIVERCLIENT: CONFIG.RECEIVER_CLIENT,
					SENDERPHONE: CONFIG.SENDER_PHONE,
					SENDERCLIENT: CONFIG.SENDER_CLIENT,
					TOTALAMOUNT: 1000,
					AMOUNT: 1000,
					DISTRIBUTIONCALCULATING: {
						[new ObjectId().toString()]: {
							transAgent: { debit: 100, credit: 1000 },
							redeemAgent: { debit: 100, credit: 1000 },
						}
					},
					TRANSBODY: {
						SENDERPHONE: CONFIG.SENDER_PHONE,
					}
				},
			},
			{
				createdAt: thisMoment.toDate(),
				serviceName: 'test-service',
				status: constant.STATUS.DONE,
				outputMessage: {
					RECEIVERPHONE: CONFIG.RECEIVER_PHONE,
					RECEIVERCLIENT: CONFIG.RECEIVER_CLIENT,
					SENDERPHONE: CONFIG.SENDER_PHONE,
					SENDERCLIENT: CONFIG.SENDER_CLIENT,
					TOTALAMOUNT: 1000,
					AMOUNT: 1000,
					DISTRIBUTIONCALCULATING: {
						[new ObjectId().toString()]: {
							transAgent: { debit: 100, credit: 1000 },
							redeemAgent: { debit: 100, credit: 1000 },
						}
					},
					TRANSBODY: {}
				},
			}
		]
		const transactionTrailResults = await transactionTrailCollection.insertMany(mockTransTrails)
		if (transactionTrailResults.ops.length > 0) {
			for(let trail of transactionTrailResults.ops) {
				transactionTrails.push(trail._id.toString())
			}
		}
	})

	after(async () => {
		if (idAgent) {
			await agentCollection.deleteOne({
				_id: new ObjectId(idAgent)
			})
		}
		if (transactionTrails.length) {
			await transactionTrailCollection.deleteMany({
				_id: {
					$in: transactionTrails.map(id => new ObjectId(id))
				}
			})
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				id: idAgent, 
				startDate: thisMoment.startOf('month').toDate(), 
				endDate: thisMoment.endOf('month').toDate(), 
				listData: 1, 
				skip: 0,
				limit: 10
			}
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			error: sandbox.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return commission summary', async () => {
		await getCommissionSummary(req, res)
		expect(res.ok.called).to.be.true
	})

	it('should return commission summary with only agent id', async () => {
		req.body = {
			id: idAgent
		}
		await getCommissionSummary(req, res)
		expect(res.ok.called).to.be.true
	})

	it('should return invalid params if id is not provided', async () => {
		delete req.body.id
		await getCommissionSummary(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return invalid params if agent is not found', async () => {
		req.body.id = new ObjectId().toString()
		await getCommissionSummary(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return server error if an error occurs', async () => {
		sandbox.stub(TransactionTrail, 'count').throws('Unexpected error')
		await getCommissionSummary(req, res)
		expect(res.error.called).to.be.true
	})
})