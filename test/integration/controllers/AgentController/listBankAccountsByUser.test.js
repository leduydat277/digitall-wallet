const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { listBankAccountsByUser } = require('../../../../api/controllers/AgentController');
const constant = require('../../../../api/services/constant');

describe('AgentController.listBankAccountsByUser', function () {
	
	let bankAccountCollection, bankCollection
	let req, res
	let sandbox
	let bankAccounts = [], idBank
	const thisMoment = moment()
	const CONFIG = {
		USER_ID: 'test-user-id',
		SEARCH : 'test-search',
		STATUS: constant.STATUS.PENDING,
		STATE: 'test-state',
	}


	before(async () => {
		bankAccountCollection = await BankAccount.getDatastore().manager.collection(BankAccount.tableName)
		bankCollection = await Bank.getDatastore().manager.collection(Bank.tableName)

		const bankResult = await bankCollection.insertOne({
			bankName: 'test-bank-name',
			logo: 'test-logo',
		})
		idBank = bankResult.insertedId.toString()
		const bankAccountResult1 = await bankAccountCollection.insertOne({
			user: CONFIG.USER_ID,
			accountNoShowed: CONFIG.SEARCH,
			accountName: `${CONFIG.SEARCH}-1`,
			refBank: idBank,
			accountNo: crypto.encrypt('test-account-number-1'),
			status: CONFIG.STATUS,
			expiredOTP: moment().subtract(1, 'days').toDate(),
			state: CONFIG.STATE,
			createdAt: thisMoment.toDate()
		})
		bankAccounts.push(bankAccountResult1.insertedId.toString())
		const bankAccountResult2 = await bankAccountCollection.insertOne({
			user: CONFIG.USER_ID,
			accountNoShowed: CONFIG.SEARCH,
			accountName: `${CONFIG.SEARCH}-2`,
			refBank: idBank,
			accountNo: crypto.encrypt('test-account-number-2'),
			status: CONFIG.STATUS,
			expiredOTP: moment().subtract(1, 'days').toDate(),
			state: CONFIG.STATE,
			createdAt: thisMoment.toDate()
		})
		bankAccounts.push(bankAccountResult2.insertedId.toString())
	})

	after(async () => {
		if (bankAccounts.length) {
			await bankAccountCollection.deleteMany({
				_id: {
					$in: bankAccounts.map(id => new ObjectId(id))
				}
			})
		}
		if (idBank) {
			await bankCollection.deleteOne({
				_id: new ObjectId(idBank)
			})
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				skip: 0,
				limit: 10,
				userId: CONFIG.USER_ID,
				search: CONFIG.SEARCH,
				status: CONFIG.STATUS,
				state: CONFIG.STATE,
				startDate: thisMoment.format('YYYY-MM-DD'),
				endDate: thisMoment.format('YYYY-MM-DD'),
			}
		}
		res = {
			ok: sinon.spy(),
			badRequest: sinon.spy(),
			serverError: sinon.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return list bank accounts by user', async function () {
		await listBankAccountsByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res.ok.firstCall.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should still return list bank accounts by user without skip and limit', async function () {
		delete req.body.skip
		delete req.body.limit
		await listBankAccountsByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res.ok.firstCall.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should return successfully if there is no bank account', async function () {
		sandbox.stub(BankAccount, 'find').returns([])
		await listBankAccountsByUser(req, res)
		expect(res.ok.called).to.be.true
		const response = res.ok.firstCall.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.equal(0)
	})

	it('should return badRequest if userId is not provided', async function () {
		delete req.body.userId
		await listBankAccountsByUser(req, res)
		expect(res.badRequest.calledOnce).to.be.true
	})

	it('should return serverError if an unexpected error occurred', async function () {
		sandbox.stub(BankAccount, 'count').throws('Unexpected error')
		await listBankAccountsByUser(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})