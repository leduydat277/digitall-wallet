const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { listPocketsByUser } = require('../../../../api/controllers/AgentController');

describe('AgentController.listPocketsByUser', function () {

	let pocketCollection
	let req, res
	let sandbox
	let listPockets = []
	const thisMoment = moment()
	const CONFIG = {
		USER_ID: 'test-user-id',
		CLIENT: 'test-client',
		STATUS: 'test-status'
	}


	before(async () => {
		pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName)
		const pocketResult1 = await pocketCollection.insertOne({
			user: CONFIG.USER_ID,
			client: CONFIG.CLIENT,
			isDefault: true,
			name: 'test-pocket-1',
			balance: 0,
			createdAt: thisMoment.toDate(),
			status: CONFIG.STATUS
		})
		listPockets.push(pocketResult1.insertedId.toString())
		const pocketResult2 = await pocketCollection.insertOne({
			user: CONFIG.USER_ID,
			client: CONFIG.CLIENT,
			isDefault: true,
			name: 'test-pocket-2',
			balance: 0,
			createAt: thisMoment.toDate(),
			status: CONFIG.STATUS
		})
		listPockets.push(pocketResult2.insertedId.toString())
	})

	after(async () => {
		if (listPockets.length) {
			await pocketCollection.deleteMany({
				_id: {
					$in: listPockets.map(id => new ObjectId(id))
				}
			})
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				userId: CONFIG.USER_ID,
				client: CONFIG.CLIENT,
				startDate: thisMoment.format('YYYY-MM-DD'),
				endDate: thisMoment.format('YYYY-MM-DD'),
				status: CONFIG.STATUS,
				skip: 0,
				limit: 10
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

	it('should return list pockets client', async () => {
		await listPocketsByUser(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should return list pockets without skip and limit', async () => {
		delete req.body.skip
		delete req.body.limit
		await listPocketsByUser(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('array')
		expect(response.data.length).to.be.greaterThan(0)
	})

	it('should return bad request if userId is not provided', async () => {
		delete req.body.userId
		await listPocketsByUser(req, res)
		expect(res.badRequest.calledOnce).to.be.true
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Pocket, 'find').throws('Unexpected Error')
		await listPocketsByUser(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})