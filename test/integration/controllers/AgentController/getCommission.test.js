const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { getCommission } = require('../../../../api/controllers/AgentController');

describe('AgentController.getCommission', () => {

	let pocketCollection, transactionTrailCollection
	let req, res
	let sandbox
	let idPocket, transactionTrails = []
	const thisMoment = moment()

	const CONFIG = {
		PHONE: 'test-phone',
		client: 'agent',
		CODE: 'test-code',
	}

	before(async () => {
		pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName)
		transactionTrailCollection = TransactionTrail.getDatastore().manager.collection(TransactionTrail.tableName)
		const pocketResult = await pocketCollection.insertOne({
			phone: CONFIG.PHONE,
			client: CONFIG.client,
			type: Pocket.TYPE.PRIMARY,
			isDefault: true,
			status: Pocket.STATUS.ACTIVE,
		})
		idPocket = pocketResult.insertedId.toString()
		const transactionTrailResult1 = await transactionTrailCollection.insertOne({
      createdAt: thisMoment.toDate(),
      status: constant.STATUS.DONE,
      outputMessage: {
        SENDERPHONE: CONFIG.PHONE,
        SENDERCLIENT: CONFIG.client,
        RECEIVERPHONE: CONFIG.PHONE,
        RECEIVERCLIENT: CONFIG.client,
        TOTALAMOUNT: 1000,
        AMOUNT: 1000,
      },
      code: CONFIG.CODE,
      transStepLog: {
        3: {
          glPostingLog: [
            {
              debit: {
                type: 'productLevel',
                pocketId: idPocket,
              },
              credit: {
                type: 'glLevel',
                pocketId: new ObjectId().toString(),
              },
							amount: 1000,
            },
          ],
        },
      },
    })
		transactionTrails.push(transactionTrailResult1.insertedId.toString())
		const transactionTrailResult2 = await transactionTrailCollection.insertOne({
      createdAt: thisMoment.toDate(),
      status: constant.STATUS.DONE,
      outputMessage: {
        SENDERPHONE: CONFIG.PHONE,
        SENDERCLIENT: CONFIG.client,
        RECEIVERPHONE: CONFIG.PHONE,
        RECEIVERCLIENT: CONFIG.client,
        TOTALAMOUNT: 1000,
        AMOUNT: 1000,
      },
      code: CONFIG.CODE,
      transStepLog: {
        3: {
          glPostingLog: [
            {
              debit: {
                type: 'glLevel',
                pocketId: new ObjectId().toString(),
              },
              credit: {
                type: 'productLevel',
                pocketId: idPocket,
              },
							amount: 1000,
            },
          ],
        },
      },
    })
		transactionTrails.push(transactionTrailResult2.insertedId.toString())
	})

	after(async () => {
		if (idPocket) {
			await pocketCollection.deleteMany({
				_id: {
					$in: [new ObjectId(idPocket)]
				}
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
				user: {
					phone: CONFIG.PHONE,
				}
			}
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return commission', async () => {
		await getCommission(req, res)
		expect(res.ok.called).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		expect(response.data).to.be.an('object')
		expect(response.data).to.have.property('daily')
		expect(response.data).to.have.property('weekly')
		expect(response.data).to.have.property('monthly')
	})

	it('should return invalid params if user is not provided', async () => {
		delete req.body.user
		await getCommission(req, res)
		expect(res.invalidParams.called).to.be.true
	})

	it('should return server error if pocket is not found', async () => {
		sandbox.stub(Pocket, 'findOne').returns(null)
		await getCommission(req, res)
		expect(res.serverError.called).to.be.true
	})

	it('should return server error if an error occurs', async () => {
		sandbox.stub(Pocket, 'findOne').throws('Unexpected error')
		await getCommission(req, res)
		expect(res.serverError.called).to.be.true
	})
})