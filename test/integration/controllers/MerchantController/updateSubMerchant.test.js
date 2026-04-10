const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { updateSubMerchant } = require('../../../../api/controllers/MerchantController');
const constant = require('../../../../api/services/constant');

describe('MerchantController.updateSubMerchant', () => {

	let merchantCollection,
		authCollection,
    merchantStatisticCollection,
		merchantCategoryCollection,
		offerFactoryCollection,
		countryCollection,
		provinceCollection,
		districtCollection,
		townshipCollection

	let sandbox
	let insertedMerchantCategoryId,
		insertedOfferFactoryId,
		insertedCountryId,
		insertedProvinceId,
		insertedDistrictId,
		insertedTownshipId,
		insertedSubMerchantId,
		insertedAuthId,
		insertedMerchantStatisticId,
		insertedMerchantId

	let req, res

	const THIS_MOMENT = moment().format('YYYY-MM-DD HH:mm:ss')
	const ISSUE_DATE = moment(THIS_MOMENT).subtract(1, 'years').format('YYYY-MM-DD')
	const EXPIRE_DATE = moment(THIS_MOMENT).add(9, 'years').format('YYYY-MM-DD')

	
	const mockedSubMerchantData = {
		phone: '777777777',
		ownerName: 'test-owner-name',
		name: 'test-name',
		code: 'test-code',
		avatar: 'test-avatar.png',
		birth: moment(THIS_MOMENT).subtract(20, 'years').format('YYYY-MM-DD'),
		gender: 'Male',
		ownerInfo: {
			address: 'test-address',
		},
		ownerPhone: 'test-owner-phone',
		limitShop: true,
		roles: ['test-role'],
		listShop: ['test-shop'],
	}

	const kycTypeIdCardData = {
		kycType: constant.KYC_TYPE.ID_CARD,
		idCard: {
			idNumber: '00000000000',
			issueDate: ISSUE_DATE,
			expireDate: EXPIRE_DATE,
		},
		nricBack: 'test-nric-back.png',
		nricFront: 'test-nric-front.png',
	}

	const CONFIG = {
		CODE: 'test-code',
		OWNER_PHONE: 'test-owner-phone',
		OWNER_NAME: 'test-owner-name',
	}

	const mockedMerchantData = {
    phone: CONFIG.OWNER_PHONE,
    code: 'test-code',
    name: CONFIG.OWNER_NAME,
    ownerName: CONFIG.OWNER_NAME,
    regName: 'test-reg-name',
    lang: 'en',
  }
	
	before(async () => {
		merchantCollection = Merchant.getDatastore().manager.collection(Merchant.tableName)
		authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
		merchantStatisticCollection = MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName)
		merchantCategoryCollection = MerchantCategory.getDatastore().manager.collection(MerchantCategory.tableName)
		offerFactoryCollection = OfferFactory.getDatastore().manager.collection(OfferFactory.tableName)
		countryCollection = Country.getDatastore().manager.collection(Country.tableName)
		provinceCollection = Province.getDatastore().manager.collection(Province.tableName)
		districtCollection = District.getDatastore().manager.collection(District.tableName)
		townshipCollection = Township.getDatastore().manager.collection(Township.tableName)

		const merchantCategoryResult = await merchantCategoryCollection.insertOne({
			code: 'TEST',
			name: 'Test Merchant Category',
		})
		insertedMerchantCategoryId = merchantCategoryResult.insertedId.toString()
		mockedSubMerchantData.mcc = insertedMerchantCategoryId
		const offerFactoryResult = await offerFactoryCollection.insertOne({
			code: 'OFFER001',
			name: 'Test OfferFactory',
		})
		insertedOfferFactoryId = offerFactoryResult.insertedId.toString()
		mockedSubMerchantData.offer = insertedOfferFactoryId
		const countryResult = await countryCollection.insertOne({
			code: 'TEST',
			name: 'Test Country',
		})
		insertedCountryId = countryResult.insertedId.toString()
		mockedSubMerchantData.ownerInfo.country = insertedCountryId
		const provinceResult = await provinceCollection.insertOne({
			code: 'TEST',
			name: 'Test Province',
		})
		insertedProvinceId = provinceResult.insertedId.toString()
		mockedSubMerchantData.ownerInfo.province = insertedProvinceId
		const districtResult = await districtCollection.insertOne({
			code: 'TEST',
			name: 'Test District',
		})
		insertedDistrictId = districtResult.insertedId.toString()
		mockedSubMerchantData.ownerInfo.district = insertedDistrictId
		const townshipResult = await townshipCollection.insertOne({
			code: 'TEST',
			name: 'Test Township',
		})
		insertedTownshipId = townshipResult.insertedId.toString()
		mockedSubMerchantData.ownerInfo.township = insertedTownshipId
		const merchantResult = await merchantCollection.insertOne({
			...mockedMerchantData,
			globalStatus: constant.GLOABLE_STATUS.LIVE,
		})
		insertedMerchantId = merchantResult.insertedId.toString()
	})

	after(async () => {
		if (insertedMerchantCategoryId) {
			await merchantCategoryCollection.deleteOne({
				_id: ObjectId(insertedMerchantCategoryId),
			})
		}
		if (insertedOfferFactoryId) {
			await offerFactoryCollection.deleteOne({ _id: ObjectId(insertedOfferFactoryId) })
		}
		if (insertedCountryId) {
			await countryCollection.deleteOne({ _id: ObjectId(insertedCountryId) })
		}
		if (insertedProvinceId) {
			await provinceCollection.deleteOne({ _id: ObjectId(insertedProvinceId) })
		}
		if (insertedDistrictId) {
			await districtCollection.deleteOne({ _id: ObjectId(insertedDistrictId) })
		}
		if (insertedTownshipId) {
			await townshipCollection.deleteOne({ _id: ObjectId(insertedTownshipId) })
		}
		if (insertedMerchantId) {
			await merchantCollection.deleteOne({
				_id: ObjectId(insertedMerchantId),
			})
		}
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		const merchantResult = await merchantCollection.insertOne({
			isSubMerchant: true,
		})
		insertedSubMerchantId = merchantResult.insertedId.toString()
		const authResult = await authCollection.insertOne({
			user: insertedSubMerchantId,
			code: CONFIG.CODE,
		})
		insertedAuthId = authResult.insertedId.toString()
		const merchantStatisticResult = await merchantStatisticCollection.insertOne({
			user: insertedSubMerchantId,
		})
		insertedMerchantStatisticId = merchantStatisticResult.insertedId.toString()
		req = {
			id: 'req-id',
			info: {
				user: {
					id: 'test-user-id',
					email: 'test-email',
					name: 'test-name',
					roles: ['test-role'],
					phone: ['test-phone'],
					deviceId: 'test-device-id',
					client: 'test-client'
				},
				client: {
					code: 'test-client-code',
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
				id: insertedSubMerchantId,
				...mockedSubMerchantData,
				...kycTypeIdCardData,
			}
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			json: sandbox.spy(),
			error: sandbox.spy(),
			serverError: sandbox.spy(),
		}
		sandbox.stub(validateData, 'validateSubMerchantRole').returns({ status: 0, data: "" })
		sandbox.stub(validateData, 'validateListShop').returns({ status: 0, data: [""] })
	})

	afterEach(async () => {
		sandbox.restore()
		if (insertedSubMerchantId) {
			await merchantCollection.deleteOne({
				_id: ObjectId(insertedSubMerchantId),
			})
		}
		if (insertedAuthId) {
			await authCollection.deleteOne({
				_id: ObjectId(insertedAuthId),
			})
		}
		if (insertedMerchantStatisticId) {
			await merchantStatisticCollection.deleteOne({
				_id: ObjectId(insertedMerchantStatisticId),
			})
		}
	})


	it('should update merchant successfully', async () => {
		await updateSubMerchant(req, res)
		expect(res.ok.calledOnce).to.be.true
		
		const merchant = await merchantCollection.findOne({
			_id: ObjectId(insertedSubMerchantId),
		})
		expect(merchant).to.be.an('object')
		expect(merchant).to.have.property('updatedBy').to.be.an('object')
		expect(merchant.updatedBy).to.have.property('id', req.info.user.id)
		const auth = await authCollection.findOne({
			user: insertedSubMerchantId,
		})
		expect(auth).to.be.an('object')
		const merchantStatistic = await merchantStatisticCollection.findOne({
			user: insertedSubMerchantId,
		})
		expect(merchantStatistic).to.be.an('object')
	})

	it('should return invalid params error if merchant id is not provided', async () => {
		delete req.body.id
		await updateSubMerchant(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return error if failed to validateInput', async () => {
		sandbox.stub(validateData, 'validateInput').returns({
			status: 1,
			message: 'test-error',
		})
		await updateSubMerchant(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', respCode.INVALID_PARAMS.err)
	})

	it('should return error if merchant not exists', async () => {
		req.body.id = ObjectId().toString()
		await updateSubMerchant(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return error if failed to validateUniqueKYC', async () => {
		sandbox.stub(validateData, 'validateUniqueKYC').returns({
			status: false,
			errMessage: 'test-error',
		})
		await updateSubMerchant(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', 'test-error')
	})

	it('should return error if update merchant return nothing', async () => {
		sandbox.stub(Merchant, 'updateOne').returns({
			set: sandbox.stub().returns(null),
		})
		await updateSubMerchant(req, res)
		expect(res.json.calledOnce).to.be.true
		const response = res?.json?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.ERR_MERCHANT_NOT_EXITS.message)
	})

	it('should return server error if failed to update merchant', async () => {
		sandbox.stub(Merchant, 'updateOne').throws('test-error')
		await updateSubMerchant(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})