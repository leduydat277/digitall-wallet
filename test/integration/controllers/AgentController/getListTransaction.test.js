const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { getListTransaction } = require('../../../../api/controllers/AgentController');

describe('AgentController.getListTransaction', () => {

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
			name: 'test-transaction',
			amount: 1000,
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
			info: {
				user: {
					id: userId
				}
			}
		}
		res = {
			ok: sandbox.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should get list transaction successfully', async () => {
		await getListTransaction(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})
});