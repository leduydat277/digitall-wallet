const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { listDetailWalet } = require('../../../../api/controllers/AgentController');

describe('AgentController.listDetailWalet', () => {

	let transactionCollection
	let req, res
	let sandbox
	let idTransaction, userId, serviceId
	const thisMoment = moment()
	const CONFIG = {
		SENDER_PHONE: 'test-sender-phone',
		RECEIVER_PHONE: 'test-receiver-phone',
		CODE: 'test-code',
		NAME: 'test-name'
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
				client: 'agent'
			},
			receiver: {
				id: userId,
				phone: CONFIG.RECEIVER_PHONE,
				client: 'agent'
			},
			name: CONFIG.NAME,
			service: serviceId,
			code: CONFIG.CODE,
			status: Transaction.STATUS.DONE,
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
			body: {},
			info: {
				user: {
					id: userId
				}
			}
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

	it('should get transaction summary successfully if searchDate is today', async () => {
		req.body.searchDate = 'today'
		await listDetailWalet(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should get transaction summary successfully if searchDate is thisWeek', async () => {
		req.body.searchDate = 'thisWeek'
		await listDetailWalet(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should get transaction summary successfully if searchDate is thisMonth', async () => {
		req.body.searchDate = 'thisMonth'
		await listDetailWalet(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should get transaction summary successfully if searchDate is thisQuarter', async () => {
		req.body.searchDate = 'thisQuarter'
		await listDetailWalet(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should return bad request if searchDate is not provided', async () => {
		delete req.body.searchDate
		await listDetailWalet(req, res)
		expect(res.badRequest.called).to.be.true
	})

	it('should return server error if an unexpected error occurs', async () => {
		req.body.searchDate = 'today'
		sandbox.stub(Transaction, 'find').throws('Unexpected Error')
		await listDetailWalet(req, res)
		expect(res.serverError.called).to.be.true
	});
});