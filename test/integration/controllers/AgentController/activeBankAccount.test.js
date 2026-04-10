const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { activeBankAccount } = require('../../../../api/controllers/AgentController');

describe('AgentController.activeBankAccount', () => {

	let bankAccountCollection, agentCollection
	let req, res
	let sandbox
	let idBankAccount, idAgent
	const CONFIG = {
		CLIENT: 'agent'
	}

	before(() => {
		bankAccountCollection = BankAccount.getDatastore().manager.collection(BankAccount.tableName)
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()

		const agentResult = await agentCollection.insertOne({})
		idAgent = agentResult.insertedId.toString()

		const bankAccountResult = await bankAccountCollection.insertOne({
			user: idAgent,
			client: CONFIG.CLIENT,
			state: BankAccount.STATE.ACTIVE,
			accountName: 'test-account-name',
			accountNo: 'test-account-no',
			refBank: 'test-ref-bank',
		})
		idBankAccount = bankAccountResult.insertedId.toString()

		req = {
			id: 'test-id',
			ipSource: 'test-ip',
			headers: {
				clientip: 'test-client-ip',
				'cloudfront-viewer-country': 'test-country',
				'x-forwarded-for': 'test-forwarded-for',
				'content-length': 'test-content-length',
				'accept-language': 'en-US',
			},
			connection: {
				remoteAddress: 'test-remote-address',
			},
			ip: 'test-ip',
			info: {
				user: {
					id: idAgent,
					email: 'test-officer-email',
					name: 'test-officer-name',
					roles: ['officer'],
					phone: 'test-officer-phone',
				},
				client: {
					code: 'test-client-code',
				}
			},
			body: {
				deviceId: 'test-device-id',
				bank: {
					id: idBankAccount,
					user: idAgent,
					client: CONFIG.CLIENT
				}
			}
		}
		res = {
			ok: sandbox.spy(),
			badRequest: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(async () => {
		if (idBankAccount) {
			await bankAccountCollection.deleteMany({
				_id: {
					$in: [new ObjectId(idBankAccount)]
				}
			})
		}
		if (idAgent) {
			await agentCollection.deleteMany({
				_id: {
					$in: [new ObjectId(idAgent)]
				}
			})
		}
		sandbox.restore()
	})

	it('should active bank account', async () => {
		await activeBankAccount(req, res)
		expect(res.ok.called).to.be.true
	})

	it('should return badRequest if there is no bank information', async () => {
		delete req.body.bank
		await activeBankAccount(req, res)
		expect(res.badRequest.called).to.be.true
	})

	it('should return badRequest if there is no bank id information', async () => {
		delete req.body.bank.id
		await activeBankAccount(req, res)
		expect(res.badRequest.called).to.be.true
	})

	it('should return badRequest if there is no bank user information', async () => {
		delete req.body.bank.user
		await activeBankAccount(req, res)
		expect(res.badRequest.called).to.be.true
	})

	it('should return badRequest if there is no bank client information', async () => {
		delete req.body.bank.client
		await activeBankAccount(req, res)
		expect(res.badRequest.called).to.be.true
	})

	it('should return serverError if there is an unexpected error', async () => {
		sandbox.stub(BankAccount, 'update').throws('Unexpected error')
		await activeBankAccount(req, res)
		expect(res.serverError.called).to.be.true
	})
})