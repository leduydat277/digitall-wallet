const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { ObjectId } = require('mongodb');
const { merchantPockets } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.merchantPockets', () => {

	let pocketCollection
	let req, res
	let sandbox
	let pocketId

	const CONFIG = {
		USER_ID: new ObjectId().toString(),
		CLIENT: 'merchant'
	}

	before(async () => {
		pocketCollection = await Pocket.getDatastore().manager.collection(Pocket.tableName)

		const pocketResult = await pocketCollection.insertOne({
			user: CONFIG.USER_ID,
			phone: '1234567890',
			client: CONFIG.CLIENT,
			name: 'Test Pocket',
			category: 'test',
			type: 'test',
			isDefault: true,
			balance: 0,
			suspend: false,
			currency: 'test',
			status: 'active',
			transDate: new Date(),
			createdAt: new Date(),
			updatedAt: new Date(),
		})
		pocketId = pocketResult.insertedId.toString()
	})

	after(async () => {
		if (pocketId) {
			await pocketCollection.deleteOne({ _id: ObjectId(pocketId) })
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				userId: CONFIG.USER_ID,
				client: CONFIG.CLIENT
			}
		}
		res = {
			badRequest: sandbox.spy(),
			serverError: sandbox.spy(),
			ok: sandbox.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return merchant pockets successfully', async () => {
		// Act
		await merchantPockets(req, res)

		// Assert
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.have.property('data')
	})

	it('should return badRequest when no userId is provided', async () => {
		// Arrange
		req.body.userId = undefined

		// Act
		await merchantPockets(req, res)

		// Assert
		expect(res.badRequest.calledOnce).to.be.true
		expect(res.ok.called).to.be.false
	})

	it('should return serverError if failed to find merchant pockets', async () => {
		// Arrange
		const pocketFindStub = sandbox.stub(Pocket, 'find').throws('Error')

		// Act
		await merchantPockets(req, res)

		// Assert
		expect(res.serverError.calledOnce).to.be.true
		expect(res.ok.called).to.be.false
		expect(pocketFindStub.calledOnce).to.be.true
	})

})