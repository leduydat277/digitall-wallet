const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { exportSubMerchantsInAdmin } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.exportSubMerchantsInAdmin', () => {

	let merchantCollection, offerFactoryCollection
	let req, res
	let idMerchant, idOfferFactory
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
		KYC_TYPE: 'idCard',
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

	const SELECT_FIELDS = [
		{name: 'Offer', value: 'offer', field: 'offer'},
		{name: 'CreatedAt', value: 'createdAt', field: 'createdAt'},
		{name: 'UpdatedAt', value: 'updatedAt', field: 'updatedAt'},
		{name: 'Birth', value: 'birth', field: 'birth'},
		{name: 'PassportInfo.expireDate', value: 'passportInfo.expireDate', field: 'passportInfo'},
		{name: 'Nric.code', value: 'nric.code', field: 'nric'},
		{name: 'Nric.name', value: 'nric.name', field: 'nric'},
		{name: 'Nric.type', value: 'nric.type', field: 'nric'},
		{name: 'Nric.number', value: 'nric.number', field: 'nric'},
		{name: 'OpenHours', value: 'openHours', field: 'openHours'},
		{name: 'OpenHoursType', value: 'openHoursType', field: 'openHoursType'},
		{name: 'KycType', value: 'kycType', field: 'kycType'},
		{name: 'AccountNumber', value: 'accountNumber', field: 'accountNumber'},
		{name: 'ShopImages', value: 'shopImages', field: 'shopImages'},
		{name: 'Documents.agreementContract', value: 'documents.agreementContract', field: 'documents'},
		{name: 'Documents.businessDocuments', value: 'documents.businessDocuments', field: 'documents'},
		{name: 'Documents.bankAccountOpenForm', value: 'documents.bankAccountOpenForm', field: 'documents'},
		{name: 'Documents.bankLinkageForm', value: 'documents.bankLinkageForm', field: 'documents'},
		{name: 'NricImages', value: 'nricImages', field: 'nricImages'},
	]

	before(async () => {
		merchantCollection = Merchant.getDatastore().manager.collection(Merchant.tableName)
		offerFactoryCollection = OfferFactory.getDatastore().manager.collection(OfferFactory.tableName)
		const offerFactoryResult = await offerFactoryCollection.insertOne({
			name: CONFIG.OFFER,
			role: 'merchant'
		})
		idOfferFactory = offerFactoryResult.insertedId.toString()
		const merchantResult = await merchantCollection.insertOne({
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
			openHoursType: '247',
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
			],
			isSubMerchant: true,
		})
		idMerchant = merchantResult.insertedId.toString()
	})

	after(async () => {
		if (idMerchant) {
			await merchantCollection.deleteOne({
				_id: new ObjectId(idMerchant)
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
		sandbox.stub(exportFile, 'buildFields').returns({
			listSelectFields: SELECT_FIELDS.map(item => item.field), 
			headers: SELECT_FIELDS.map(item => item.name)
		})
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
				selectFields: SELECT_FIELDS.map(item => item.value),
				isExport: true,
				method: constant.METHOD_EXPORT.CSV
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

	it('should export merchants data by csv successfully', async () => {
		await exportSubMerchantsInAdmin(req, res)
		expect(res.ok.calledOnce).to.be.true
	})

	it('should return invalid params if selectRecords is not an array', async () => {
		req.body.selectRecords = idMerchant
		await exportSubMerchantsInAdmin(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalid params if there is no selectFields', async () => {
		req.body.selectFields = null
		await exportSubMerchantsInAdmin(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should export merchants data by xlsx successfully', async () => {
		req.body.method = constant.METHOD_EXPORT.XLSX
		await exportSubMerchantsInAdmin(req, res)
		expect(res.ok.calledOnce).to.be.true
	})

	it('should return error if there is no exportFields configured', async () => {
		sandbox.stub(Config.data.FILE_UPLOAD_SETTING.subConfigs['SUB-MERCHANT'], 'value').value({})
		await exportSubMerchantsInAdmin(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.BAD_SYSTEM_CONFIG_INFO.message)
	})

	it('should return error if there is error when building fields', async () => {
		sandbox.restore()
		sandbox.stub(exportFile, 'buildFields').returns(null)
		await exportSubMerchantsInAdmin(req, res)
		expect(res.error.calledOnce).to.be.true
	})

	it('should return error if there are no merchant to export', async () => {
		sandbox.stub(Merchant, 'count').returns({
			meta: () => {
				return 0
			}
		})
		await exportSubMerchantsInAdmin(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_NO_DATA_EXPORT.message)
	})

	it('should return error if there are too many merchants to export', async () => {
		sandbox.stub(Merchant, 'count').returns({
			meta: () => {
				const maxRows = Config?.data?.FILE_UPLOAD_SETTING?.subConfigs?.MERCHANT_MAX_ROWS_EXPORT?.value || constant?.MAX_ROWS_EXPORT;
				return maxRows + 1
			}
		})
		await exportSubMerchantsInAdmin(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_DATA_TOO_BIG.message)
	})

	it('should return error if there is an error when building method', async () => {
		req.body.method = 'test-method'
		sandbox.stub(exportFile, 'buildMethod').returns(null)
		await exportSubMerchantsInAdmin(req, res)
		expect(res.error.calledOnce).to.be.true
	})

	it('should log error if there is an error when exporting data', async () => {
		sandbox.stub(OfferFactory, 'find').throws('Unexpected Error')
		const pubsubSpy = sandbox.spy(pubsub, 'publish')
		const logSpy = sandbox.spy(log, 'logFile')
		await exportSubMerchantsInAdmin(req, res)
		expect(pubsubSpy.called).to.be.true
		expect(logSpy.called).to.be.true
	})
})