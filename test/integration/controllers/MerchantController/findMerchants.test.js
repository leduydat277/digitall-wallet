const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { findMerchants } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.findMerchants', () => {

	let merchantCollection, offerFactoryCollection
	let sandbox
	let req, res
	const thisMoment = moment().format('YYYY-MM-DD HH:mm:ss')
	let merchantId, offerFactoryId

	const CONFIG = {
		OWNER_PHONE: '4444444444',
		OWNER_CODE: 'TEST_OWNER_001',
		IS_SUB_MERCHANT: false,
		MERCHANT_3RD_PT: 'merchant',
		PHONE2: '2222222222',
		CONTACT_NUMBER: '3333333333',
		MARITAL_STATUS: 'SINGLE',
		FATHER_NAME: 'Test Father One',
		MOTHER_NAME: 'Test Mother One',
		OWNER_NAME: 'Test Owner One',
		CODE: 'TEST001',
		NAME: 'Test Shop ABC',
		PHONE: '1111111111',
		EMAIL: 'test1@example.test',
		TYPE: 'merchant',
		OFFER: 'OFFER001',
		MCC: '1111',
		ROLES: ['test_role_1', 'test_role_2'],
		STATUS: 'ACTIVE',
		STATE: 'released',
		TIME: moment(thisMoment).format('YYYY-MM-DD'),
		KYC_TYPE: 'TEST_KYC_1',
		TIN_NUMBER: 'TEST_TIN_111',
		STAFF_REFERRAL: 'TEST_STAFF_111',
		NRIC_ID_NUMBER: 'TEST_ID_111',
		NRIC_OLD_NRIC: 'TEST_OLD_111',
		PASSPORT_COUNTRY_CODE: 'XX',
		PASSPORT_NO: 'TEST_PP_111',
		PASSPORT_EXPIRE_DATE: moment(thisMoment).add(10, 'years').format('YYYY-MM-DD'),
		ELECTORAL_ID_NUMBER: 'TEST_EL_111',
	}

	const mockRequestBody = {
    ownerPhone: CONFIG.OWNER_PHONE,
    ownerCode: CONFIG.OWNER_CODE,
    isSubMerchant: CONFIG.IS_SUB_MERCHANT,
    merchant3rdPt: CONFIG.MERCHANT_3RD_PT,
    phone2: CONFIG.PHONE2,
    contactNumber: CONFIG.CONTACT_NUMBER,
    maritalStatus: CONFIG.MARITAL_STATUS,
    fatherName: CONFIG.FATHER_NAME,
    motherName: CONFIG.MOTHER_NAME,
    ownerName: CONFIG.OWNER_NAME,
    code: CONFIG.CODE,
    name: CONFIG.NAME,
    phone: CONFIG.PHONE,
    email: CONFIG.EMAIL,
    type: CONFIG.TYPE,
    mcc: CONFIG.MCC,
    roles: CONFIG.ROLES,
    status: [CONFIG.STATUS],
    state: CONFIG.STATE,
    activatedDate: CONFIG.TIME,
    startDate: CONFIG.TIME,
    endDate: CONFIG.TIME,
    kycType: CONFIG.KYC_TYPE,
    nric: {
			idNumber: CONFIG.NRIC_ID_NUMBER,
			oldNric: CONFIG.NRIC_OLD_NRIC,
		},
    passportInfo: {
			countryCode: CONFIG.PASSPORT_COUNTRY_CODE,
			passportNo: CONFIG.PASSPORT_NO,
			expireDate: CONFIG.PASSPORT_EXPIRE_DATE,
		},
    electoral: {
			idNumber: CONFIG.ELECTORAL_ID_NUMBER,
		},
    tinNumber: CONFIG.TIN_NUMBER,
    staffReferral: CONFIG.STAFF_REFERRAL,
    fromModificationDate: CONFIG.TIME,
    toModificationDate: CONFIG.TIME,
  }

	const mockMerchantData = {
		// Base merchant info
		code: CONFIG.CODE,
		isSubMerchant: CONFIG.IS_SUB_MERCHANT,
		name: CONFIG.NAME,
		phone: CONFIG.PHONE,
		phone2: CONFIG.PHONE2,
		email: CONFIG.EMAIL,
		type: CONFIG.TYPE,
		status: CONFIG.STATUS,
		state: CONFIG.STATE,
		roles: CONFIG.ROLES,
		createdAt: moment(CONFIG.TIME).toDate(),
		updatedAt: moment(CONFIG.TIME).toDate(),
		kycType: CONFIG.KYC_TYPE,
		maritalStatus: CONFIG.MARITAL_STATUS,
		contactNumber: CONFIG.CONTACT_NUMBER,
		tinNumber: CONFIG.TIN_NUMBER,
		staffReferral: CONFIG.STAFF_REFERRAL,
		
		// Owner information
		owner: {
			code: CONFIG.OWNER_CODE,
			phone: CONFIG.OWNER_PHONE,
		},
		ownerName: CONFIG.OWNER_NAME,
		ownerInfo: {
			fatherName: CONFIG.FATHER_NAME,
			motherName: CONFIG.MOTHER_NAME
		},
		
		// ID documents
		nric: {
			idNumber: CONFIG.NRIC_ID_NUMBER,
		},
		oldNric: CONFIG.NRIC_OLD_NRIC,
		passportInfo: {
			countryCode: CONFIG.PASSPORT_COUNTRY_CODE,
			passportNo: CONFIG.PASSPORT_NO,
			expireDate: CONFIG.PASSPORT_EXPIRE_DATE
		},
		electoral: {
			idNumber: CONFIG.ELECTORAL_ID_NUMBER
		},
		
		// Additional classification
		mcc: {
			id: CONFIG.MCC
		}
	};

	before(async () => {
		merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
		offerFactoryCollection = await OfferFactory.getDatastore().manager.collection(OfferFactory.tableName);

		const offerResult = await offerFactoryCollection.insertOne({
			code: 'OFFER001',
			name: 'Test OfferFactory',
			role: 'merchant'
		})
		offerFactoryId = offerResult.insertedId.toString()
		mockMerchantData.offer = offerFactoryId
		mockRequestBody.offer = offerFactoryId
		const merchantResult = await merchantCollection.insertOne({ ...mockMerchantData });
		merchantId = merchantResult.insertedId.toString();
	})

	after(async () => {
		if (merchantId) {
			await merchantCollection.deleteOne({ _id: ObjectId(merchantId) });
		}
		if (offerFactoryId) {
			await offerFactoryCollection.deleteOne({ _id: ObjectId(offerFactoryId) });
		}
	})

	beforeEach(() => {
		sandbox = sinon.createSandbox();

		req = {
			info: {
				user: {
					id: 'test-user-id',
					name: 'Test User',
					phone: '1234567890',
					roles: ['admin']
				},
				client: {
					code: 'test-client-code'
				}
			},
			body: {
				...mockRequestBody,
			}
		}
		res = {
			invalidParams: sandbox.spy(),
			error: sandbox.spy(),
			ok: sandbox.spy(),
			serverError: sandbox.spy(),
		}
	})

	afterEach(() => {
		sandbox.restore();
	})

	it('should return merchant data successfully', async () => {
		// Act
		await findMerchants(req, res);

		// Assert
		expect(res.ok.calledOnce).to.be.true;
		const response = res?.ok?.firstCall?.args[0];
		expect(response).to.be.an('object');
		expect(response).to.have.property('data');
		expect(response.data).to.be.an('array');
		expect(response.data).to.have.length.greaterThan(0);
	})

	it('should return serverError if failed to find merchant data', async () => {
		// Arrange
		sandbox.stub(Merchant, 'find').throws('Error');

		// Act
		await findMerchants(req, res);

		// Assert
		expect(res.serverError.calledOnce).to.be.true;
	})
});