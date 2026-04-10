const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { getTransactionSummary } = require('../../../../api/controllers/AgentController');

describe('AgentController.getTransactionSummary', () => {

	let transactionCollection
	let req, res
	let sandbox
	let idTransaction, userId, serviceId
	const thisMoment = moment()
	const CONFIG = {
		SENDER_PHONE: 'test-sender-phone',
		RECEIVER_PHONE: 'test-receiver-phone',
		CODE: 'test-code',
		STATUS: 'test-status',
	}

	before(async () => {
		transactionCollection = Transaction.getDatastore().manager.collection(Transaction.tableName)
		userId = new ObjectId().toString()
		serviceId = new ObjectId().toString()
		const transactionResult = await transactionCollection.insertOne({
			processedAt: thisMoment.toDate(),
			sender: {
				id: userId,
				phone: CONFIG.SENDER_PHONE,
			},
			receiver: {
				id: userId,
				phone: CONFIG.RECEIVER_PHONE,
			},
			service: serviceId,
			code: CONFIG.CODE,
			status: CONFIG.STATUS,
		})
		idTransaction = transactionResult.insertedId.toString()
	})

	after(async () => {
		if (idTransaction) {
			await transactionCollection.deleteMany({
				_id: {
					$in: [new ObjectId(idTransaction)]
				}
			})
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				userId: userId, 
				skip: 0, 
				limit: 10, 
				startDate: thisMoment.format('YYYY-MM-DD'), 
				endDate: thisMoment.format('YYYY-MM-DD'), 
				service: serviceId, 
				status: CONFIG.STATUS, 
				code: CONFIG.CODE, 
				sender: CONFIG.SENDER_PHONE,
				receiver: CONFIG.RECEIVER_PHONE
			},
		}
		res = {
			ok: sandbox.spy(),
			badRequest: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should get transaction summary successfully', async () => {
		await getTransactionSummary(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should get transaction summary successfully without skip and limit', async () => {
		delete req.body.skip
		delete req.body.limit
		await getTransactionSummary(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should return bad request if userId is not provided', async () => {
		delete req.body.userId
		await getTransactionSummary(req, res)
		expect(res.badRequest.called).to.be.true
	})

	it('should return server error if an unexpected error occurs', async () => {
		sandbox.stub(Transaction, 'count').throws('Unexpected Error')
		await getTransactionSummary(req, res)
		expect(res.serverError.called).to.be.true
	});
});