const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const { customerOnboarding } = require('../../../../api/controllers/AgentController');
const UserController = require('../../../../api/controllers/UserController');

describe('AgentController.customerOnboarding', () => {

	let countryCollection,
    provinceCollection,
    districtCollection,
    townshipCollection,
		customerCollection,
		authCollection,
		pocketCollection,
		customerStatisticCollection,
		deviceCollection
	let req, res
	let sandbox
	let countryId, provinceId, districtId, townshipId
	let customerId, authId, pocketId, customerStatisticId, deviceId
	
	const CONFIG = {
		COUNTRY_CODE: 'test-country-code',
		PROVINCE_CODE: 'test-province-code',
		DISTRICT_CODE: 'test-district-code',
		TOWNSHIP_CODE: 'test-township-code',
		PHONE: '01010101',
		DEVICE_ID: 'test-device-id',
		FIREBASE_TOKEN: 'test-firebase-token',
		NAME: 'test-name',
		GENDER: 'Male',
		BIRTH: moment().subtract(20, 'years').format('YYYY-MM-DD'),
		REFER_CODE: 'test-refer-code',
		ADDRESS: 'test-address',
		NRIC: 'test-nric',
		ONBOARD: 'test-onboard',
		IS_RESIDENT: true,
	}

	before(async () => {
		countryCollection = Country.getDatastore().manager.collection(Country.tableName)
		provinceCollection = Province.getDatastore().manager.collection(Province.tableName)
		districtCollection = District.getDatastore().manager.collection(District.tableName)
		townshipCollection = Township.getDatastore().manager.collection(Township.tableName)
		customerCollection = Customer.getDatastore().manager.collection(Customer.tableName)
		authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
		pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName)
		customerStatisticCollection = CustomerStatistic.getDatastore().manager.collection(CustomerStatistic.tableName)
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)

		const countryResult = await countryCollection.insertOne({
			code: CONFIG.COUNTRY_CODE,
		})
		countryId = countryResult.insertedId.toString()
		const provinceResult = await provinceCollection.insertOne({
			country: CONFIG.COUNTRY_CODE,
			code: CONFIG.PROVINCE_CODE,
		})
		provinceId = provinceResult.insertedId.toString()
		const districtResult = await districtCollection.insertOne({
			province: CONFIG.PROVINCE_CODE,
			code: CONFIG.DISTRICT_CODE,
		})
		districtId = districtResult.insertedId.toString()
		const townshipResult = await townshipCollection.insertOne({
			district: CONFIG.DISTRICT_CODE,
			code: CONFIG.TOWNSHIP_CODE,
		})
		townshipId = townshipResult.insertedId.toString()
	})

	after(async () => {
		if(countryId) {
			await countryCollection.deleteOne({ _id: ObjectId(countryId) })
		}
		if(provinceId) {
			await provinceCollection.deleteOne({ _id: ObjectId(provinceId) })
		}
		if(districtId) {
			await districtCollection.deleteOne({ _id: ObjectId(districtId) })
		}
		if(townshipId) {
			await townshipCollection.deleteOne({ _id: ObjectId(townshipId) })
		}
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		req = {
			id: 'req-id',
			info: {
					user: {
							id: 'test-user-id',
							email: 'test-email',
							name: 'test-name',
							roles: ['test-role'],
							phone: 'test-phone',
					},
					client: {
							code: CONFIG.CLIENT_CODE,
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
			body: {
				phone: CONFIG.PHONE, 
				deviceId: CONFIG.DEVICE_ID, 
				firebaseToken: CONFIG.FIREBASE_TOKEN, 
				name: CONFIG.NAME, 
				gender: CONFIG.GENDER, 
				birth: CONFIG.BIRTH, 
				referCode: CONFIG.REFER_CODE, 
				address: CONFIG.ADDRESS, 
				kycType: constant.KYC_TYPE.ID_CARD, 
				nric: {
					idNumber: CONFIG.NRIC,
					issueDate: moment().subtract(1, 'years').format('YYYY-MM-DD'),
					expireDate: moment().add(9, 'years').format('YYYY-MM-DD'),
				}, 
				onBoard: CONFIG.ONBOARD, 
				country: CONFIG.COUNTRY_CODE, 
				province: CONFIG.PROVINCE_CODE, 
				district: CONFIG.DISTRICT_CODE,
				township: CONFIG.TOWNSHIP_CODE,
				isResident: CONFIG.IS_RESIDENT,
				nricImages: {
					front: 'test-front.png',
					back: 'test-back.png',
				},
				passportInfo: {},
				electoral: {},
				portrait: 'test-portrait.png',
				portraitLeft: 'test-portrait-left.png',
				portraitRight: 'test-portrait-right.png',
			},
		}
		res = {
			ok: sandbox.spy(),
			error: sandbox.spy(),
			invalidParams: sandbox.spy(),
			serverError: sandbox.spy(),
		}
		const deviceResult = await deviceCollection.insertOne({
			deviceId: CONFIG.DEVICE_ID,
			client: 'customer'
		})
		deviceId = deviceResult.insertedId.toString()
	})

	afterEach(async () => {
		sandbox.restore()
		if(customerId) {
			await customerCollection.deleteOne({ _id: ObjectId(customerId) }) 
		} else {
			await customerCollection.deleteOne({ phone: CONFIG.PHONE })
		}
		if(authId) {
			await authCollection.deleteOne({ _id: ObjectId(authId) })
		} else {
			await authCollection.deleteOne({ phone: CONFIG.PHONE })
		}
		if(pocketId) {
			await pocketCollection.deleteOne({ _id: ObjectId(pocketId) })
		} else {
			await pocketCollection.deleteOne({ phone: CONFIG.PHONE })
		}
		if(customerStatisticId) {
			await customerStatisticCollection.deleteOne({ _id: ObjectId(customerStatisticId) })
		} else {
			await customerStatisticCollection.deleteOne({ phone: CONFIG.PHONE })
		}
		if(deviceId) {
			await deviceCollection.deleteOne({ _id: ObjectId(deviceId) })
		} else {
			await deviceCollection.deleteOne({ deviceId: CONFIG.DEVICE_ID })
		}
		customerId = null
		authId = null
		pocketId = null
		customerStatisticId = null
		deviceId = null
	})

	it('should onboard customer successfully', async () => {
		await customerOnboarding(req, res)
		expect(res.ok.calledOnce).to.be.true
		const customer = await customerCollection.findOne({ phone: CONFIG.PHONE })
		expect(customer).to.be.an('object')
		customerId = customer._id.toString()
		const auth = await authCollection.findOne({ user: customerId })
		expect(auth).to.be.an('object')
		authId = auth._id.toString()
		const pocket = await pocketCollection.findOne({ user: customerId })
		expect(pocket).to.be.an('object')
		pocketId = pocket._id.toString()
		const customerStatistic = await customerStatisticCollection.findOne({ user: customerId })
		expect(customerStatistic).to.be.an('object')
		customerStatisticId = customerStatistic._id.toString()
	})

	it('should return error if birth is invalid', async () => {
		req.body.birth = 'invalid-birth'
		await customerOnboarding(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.WRONG_FORMAT_BIRTH.message)
	})

	it('should return invalidParams if phone is not provided', async () => {
		delete req.body.phone
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if phone is the same as agent phone', async () => {
		req.body.phone = req.info.user.phone
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if deviceId is not provided', async () => {
		delete req.body.deviceId
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if gender is not provided', async () => {
		delete req.body.gender
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if name is not provided', async () => {
		delete req.body.name
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if address is not provided', async () => {
		delete req.body.address
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if kycType is not provided', async () => {
		delete req.body.kycType
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if both nric and electoral are not provided', async () => {
		delete req.body.nric
		delete req.body.electoral
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if country is not found', async () => {
		req.body.country = 'invalid-country'
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if province is not found', async () => {
		req.body.province = 'invalid-province'
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if district is not found', async () => {
		req.body.district = 'invalid-district'
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalidParams if township is not found', async () => {
		req.body.township = 'invalid-township'
		await customerOnboarding(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return error if kyc is not unique', async () => {
		const mockedMessage = 'mocked-message'
		sandbox.stub(validateData, 'validateUniqueKYC').resolves({
			status: false,
			errMessage: mockedMessage,
		})
		await customerOnboarding(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', mockedMessage)
	})

	it('should return error if phone is not valid', async () => {
		req.body.phone = 'invalid-phone'
		await customerOnboarding(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_FORMAT_PHONE.message)
	})

	it('should return serverError if customer is failed to initialize', async () => {
		sandbox.stub(Customer, 'createCustomer').resolves(null)
		await customerOnboarding(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})

	it('should return error if customer is initialized but wrong status', async () => {
		sandbox.stub(Customer, 'createCustomer').resolves({
			status: constant.STATUS.INACTIVE,
		})
		await customerOnboarding(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_CUSTOMER_EXITS.message)
	})

	it('should return error if failed to create customer auth', async () => {
		const mockedMessage = 'mocked-message'
		sandbox.stub(User, 'createPasswordV2').resolves({
			err: 'mocked-error',
			message: mockedMessage,
		})
		await customerOnboarding(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', mockedMessage)
	})

	it('should return serverError if no offer is configured', async () => {
		sandbox.stub(OfferFactory, 'findOfferUser').resolves(null)
		await customerOnboarding(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})

	it('should return error if failed to auto update customer kyc', async () => {
		const mockedMessage = 'mocked-message'
		sandbox.stub(UserController, 'automaticallyUpdateKycV2').resolves({
			err: 'mocked-error',
			message: mockedMessage,
		})
		await customerOnboarding(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', mockedMessage)
	})

	it('should return server error if an unexpected error occurs', async () => {
		sandbox.stub(validateData, 'validateGender').throws('Unexpected error')
		await customerOnboarding(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})

