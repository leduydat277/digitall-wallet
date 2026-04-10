const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { detailAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.detailAgent', () => {

	let agentCollection, offerCollection, agentStatisticCollection, bankCollection
	let req, res
	let sandbox
	let idAgent, idOffer, idAgentStatistic, idBank
	const SERVICE = 'test-service'


	before(async () => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
		offerCollection = OfferFactory.getDatastore().manager.collection(OfferFactory.tableName)
		agentStatisticCollection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName)
		bankCollection = Bank.getDatastore().manager.collection(Bank.tableName)
		try {
			const bankResult = await bankCollection.insertOne({
				bankName: 'test-bank'
			})
			idBank = bankResult.insertedId.toString()
			const offerResult = await offerCollection.insertOne({
				name: 'test-offer',
				level: 1,
			})
			idOffer = offerResult.insertedId.toString()
			const agentResult = await agentCollection.insertOne({
				name: 'test-agent',
				code: 'test-code',
				phone: 'test-phone',
				offer: idOffer,
				refBank: idBank,
				accountNumber: crypto.encrypt('test-account-number')
			})
			idAgent = agentResult.insertedId.toString()
			const week = moment().format('w');
			const month = moment().format('M');
			const day = moment().format('YYYY-MM-DD')
			const year = moment().format('YYYY');
			const agentStatisticResult = await agentStatisticCollection.insertOne({
				user: idAgent,
				transRecordsOnTime: {
					annually: {
						[year]: {
							[SERVICE]: 0
						}
					},
					monthly: {
						[month]: {
							[SERVICE]: 0
						}
					},
					weekly: {
						[week]: {
							[SERVICE]: 0
						}
					},
					daily: {
						[day]: {
							[SERVICE]: 0
						}
					}
				}, 
				onBoardingRecords: 'test-onboarding',
				transRecordsOnService: 'test-service',
			})
			idAgentStatistic = agentStatisticResult.insertedId.toString()
		} catch (error) {
			console.error('Error in before each:', error)
		}
	})

	after(async () => {
		try {
			await agentCollection.deleteMany({ _id: ObjectId(idAgent) })
			await offerCollection.deleteMany({ _id: ObjectId(idOffer) })
			await agentStatisticCollection.deleteMany({ _id: ObjectId(idAgentStatistic) })
			await bankCollection.deleteMany({ _id: ObjectId(idBank) })
		} catch (error) {
			console.error('Error in after each:', error)
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			id: 'req-id',
			info: {
				user: {

				},
				client: {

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
				id: idAgent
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

	it('should return agent detail', async () => {
		await detailAgent(req, res)
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', 200)
		expect(response).to.have.property('data')
	})

	it('should still return agent detail if there is an unexpected error when find bank', async () => {
		sandbox.stub(Bank, 'findOne').throws('Unexpected error')
		await detailAgent(req, res)
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', 200)
		expect(response).to.have.property('data')
	})

	it('should return error if there is an unexpected error when find agent', async () => {
		sandbox.stub(Agent, 'findOne').throws('Unexpected error')
		await detailAgent(req, res)
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', 200)
		expect(response).to.have.property('data')
		expect(response.data).to.have.property('err', respCode.INTERNAL_SERVER_ERROR.err)
	})

	it('should return server error if there is an unexpected error', async () => {
		// creating can't get property of undefined error
		delete req.info
		await detailAgent(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})