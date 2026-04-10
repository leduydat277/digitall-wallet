const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { findAgents } = require('../../../../api/controllers/AgentController');

describe('AgentController.findAgents', () => {

	let agentCollection, offerFactoryCollection
	let req, res
	let idAgent, idOfferFactory
	let sandbox
	const thisMoment = moment()
	const CONFIG = {
		CODE: 'test-code',
		NAME: 'test-name',
		PHONE: 'test-phone',
		EMAIL: 'test-email',
		ROLES: ['test-role'],
		TYPE: 'test-type',
		OFFER: 'test-offer',
		STATUS: 'test-status',
		STATE: 'test-state',
		KYC_TYPE: 'test-kycType',
		FATHER_NAME: 'test-fatherName',
		MOTHER_NAME: 'test-motherName',
		OWNER_NAME: 'test-ownerName',
		MARITAL_STATUS: 'test-maritalStatus',
		PHONE_2: 'test-phone2',
		CONTACT_NUMBER: 'test-contactNumber',
		ID_NUMBER: 'test-idNumber',
		NRIC_CODE: 'test-nricCode',
		OLD_NRIC: 'test-oldNric',
		PASSPORT_COUNTRY_CODE: 'test-passportCountryCode',
		PASSPORT_NO: 'test-passportNo',
		PASSPORT_EXPIRE_DATE: thisMoment.add(10, 'years').format('YYYY-MM-DD'),
		TIN_NUMBER: 'test-tinNumber',
		STAFF_REFERRAL: 'test-staffReferral',
	}

	before(async () => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
		offerFactoryCollection = OfferFactory.getDatastore().manager.collection(OfferFactory.tableName)
		const offerFactoryResult = await offerFactoryCollection.insertOne({
			name: CONFIG.OFFER,
			role: 'agent'
		})
		idOfferFactory = offerFactoryResult.insertedId.toString()
		const agentResult = await agentCollection.insertOne({
			code: CONFIG.CODE,
			name: CONFIG.NAME,
			phone: CONFIG.PHONE,
			email: CONFIG.EMAIL,
			roles: CONFIG.ROLES,
			type: CONFIG.TYPE,
			offer: idOfferFactory,
			status: CONFIG.STATUS,
			state: CONFIG.STATE,
			createdAt: thisMoment.toDate(),
			updatedAt: thisMoment.toDate(),
			kycType: CONFIG.KYC_TYPE,
			ownerInfo: {
				fatherName: CONFIG.FATHER_NAME,
				motherName: CONFIG.MOTHER_NAME,
			},
			ownerName: CONFIG.OWNER_NAME,
			maritalStatus: CONFIG.MARITAL_STATUS,
			phone2: CONFIG.PHONE_2,
			contactNumber: CONFIG.CONTACT_NUMBER,
			nric: {
				idNumber: CONFIG.ID_NUMBER,
				number: CONFIG.ID_NUMBER,
				code: CONFIG.NRIC_CODE,
				name: CONFIG.NAME,
				type: CONFIG.KYC_TYPE,
			},
			oldNric: CONFIG.OLD_NRIC,
			passportInfo: {
				countryCode: CONFIG.PASSPORT_COUNTRY_CODE,
				passportNo: CONFIG.PASSPORT_NO,
				expireDate: CONFIG.PASSPORT_EXPIRE_DATE,
			},
			electoral: {
				idNumber: CONFIG.ID_NUMBER,
			},
			tinNumber: CONFIG.TIN_NUMBER,
			staffReferral: CONFIG.STAFF_REFERRAL,
			openHours: [
				{
					status: 1,
					day: 'Monday',
					openHours: {
						timeFrom: '08:00',
						timeTo: '18:00',
					}
				},
				{
					status: 0,
					day: 'Tuesday',
				}
			],
			openHoursType: 'test-openHoursType',
			accountNumber: crypto.encrypt('test-accountNumber'),
			shopImages: ['test-shopImages'],
			documents: {
				agreementContract: ['test-agreementContract'],
				businessDocuments: ['test-businessDocuments'],
				bankAccountOpenForm: ['test-bankAccountOpenForm'],
				bankLinkageForm: ['test-bankLinkageForm'],
			},
			nricImages: [
				{ type: 'front', url: 'test-nricFrontUrl' },
				{ type: 'back', url: 'test-nricBackUrl' },
			]
		})
		idAgent = agentResult.insertedId.toString()
	})

	after(async () => {
		if (idAgent) {
			await agentCollection.deleteOne({
				_id: new ObjectId(idAgent)
			})
		}
		if (idOfferFactory) {
			await offerFactoryCollection.deleteOne({
				_id: new ObjectId(idOfferFactory)
			})
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			body: {
				skip: 0,
				limit: 10,
				code: CONFIG.CODE,
				name: CONFIG.NAME,
				phone: CONFIG.PHONE,
				email: CONFIG.EMAIL,
				roles: CONFIG.ROLES,
				type: CONFIG.TYPE,
				offer: idOfferFactory,
				status: [CONFIG.STATUS],
				state: CONFIG.STATE,
				startDate: thisMoment.format('YYYY-MM-DD'),
				endDate: thisMoment.format('YYYY-MM-DD'),
				activatedDate: thisMoment.format('YYYY-MM-DD'),
				kycType: CONFIG.KYC_TYPE,
				fromModificationDate: thisMoment.format('YYYY-MM-DD'),
				toModificationDate: thisMoment.format('YYYY-MM-DD'),
				fatherName: CONFIG.FATHER_NAME,
				motherName: CONFIG.MOTHER_NAME,
				ownerName: CONFIG.OWNER_NAME,
				maritalStatus: CONFIG.MARITAL_STATUS,
				phone2: CONFIG.PHONE_2,
				contactNumber: CONFIG.CONTACT_NUMBER,
				nric: {
					idNumber: CONFIG.ID_NUMBER,
					oldNric: CONFIG.OLD_NRIC,
				},
				passportInfo: {
					countryCode: CONFIG.PASSPORT_COUNTRY_CODE,
					passportNo: CONFIG.PASSPORT_NO,
					expireDate: thisMoment.format('YYYY-MM-DD'),
				},
				electoral: {
					idNumber: CONFIG.ID_NUMBER,
				},
				tinNumber: CONFIG.TIN_NUMBER,
				staffReferral: CONFIG.STAFF_REFERRAL,
			},
			info: {
				user: {
					id: 'test-officer-id',
					phone: 'test-officer-phone',
					name: 'test-officer-name',
				},
				client: {
					code: 'officer',
				}
			}
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			error: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(() => {
		sandbox.restore()
	})

	describe('findAgents', () => {
		it('should return agents data', async () => {
			await findAgents(req, res)
			expect(res.ok.calledOnce).to.be.true
			const response = res.ok.firstCall.args[0]
			expect(response).to.be.an('object')
			expect(response).to.have.property('data')
			expect(response.data).to.be.an('array')
			expect(response.data.length).to.be.greaterThan(0)
		})

		it('should still return agents data if roles and status are JSON string', async () => {
			req.body.roles = JSON.stringify(CONFIG.ROLES)
			req.body.status = JSON.stringify([CONFIG.STATUS])
			await findAgents(req, res)
			expect(res.ok.calledOnce).to.be.true
			const response = res.ok.firstCall.args[0]
			expect(response).to.be.an('object')
			expect(response).to.have.property('data')
			expect(response.data).to.be.an('array')
			expect(response.data.length).to.be.greaterThan(0)
		})

		it('should return agent data by selectRecords', async () => {
			req.body = {
				skip: 0,
				limit: 10,
				selectRecords: [idAgent]
			}
			await findAgents(req, res)
			expect(res.ok.calledOnce).to.be.true
			const response = res.ok.firstCall.args[0]
			expect(response).to.be.an('object')
			expect(response).to.have.property('data')
			expect(response.data).to.be.an('array')
			expect(response.data.length).to.be.greaterThan(0)
		})

		it('should return invalid params if selectRecords is not an array', async () => {
			req.body = {
				skip: 0,
				limit: 10,
				selectRecords: idAgent
			}
			await findAgents(req, res)
			expect(res.invalidParams.calledOnce).to.be.true
		})

		it('should return agent data if there is no agent found', async () => {
			sandbox.stub(Agent, 'find').returns({
				select: sandbox.stub().returns({
					skip: sandbox.stub().returns({
						limit: sandbox.stub().returns({
							sort: sandbox.stub().returns({
								meta: sandbox.stub().returns([])
							})
						})
					})
				})
			})
			await findAgents(req, res)
			expect(res.ok.calledOnce).to.be.true
			const response = res?.ok?.firstCall?.args?.[0]
			expect(response).to.be.an('object')
			expect(response).to.have.property('data')
			expect(response.data).to.be.an('array')
			expect(response.data.length).to.be.equal(0)
		})

		it('should return server error if there is an unexpected error', async () => {
			sandbox.stub(Agent, 'count').throws('Unexpected Error')
			await findAgents(req, res)
			expect(res.serverError.calledOnce).to.be.true
		})
	})
})