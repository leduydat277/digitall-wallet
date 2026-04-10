const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { updateMerchant } = require('../../../../api/controllers/MerchantController');
const constant = require('../../../../api/services/constant');

describe('MerchantController.updateMerchant', () => {

	let merchantCollection,
    merchantStatisticCollection,
    shopCollection,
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
		insertedMerchantId,
		insertedMerchantStatisticId,
		insertedShopId

	let req, res

	const THIS_MOMENT = moment().format('YYYY-MM-DD HH:mm:ss')
	const ISSUE_DATE = moment(THIS_MOMENT).subtract(1, 'years').format('YYYY-MM-DD')
	const EXPIRE_DATE = moment(THIS_MOMENT).add(9, 'years').format('YYYY-MM-DD')

	const mockedMerchantData = {
		phone: '777777777',
		tinNumber: 'test-tin-number',
		ownerName: 'test-owner-name',
		name: 'test-name',
		avatar: 'test-avatar.png',
		birth: moment(THIS_MOMENT).subtract(20, 'years').format('YYYY-MM-DD'),
		maritalStatus: 'single',
		address: 'test-address',
		lat: 1,
		long: 1,
		openHoursType: '247',
		shopImages: ['test-shop-image.png'],
		gender: 'Male',
		registeredCapital: '99999999',
		numberOfStaff: 1,
		businessCertificate: 'business-certificate.png',
		debtCertificate: 'debt-certificate.png',
		crc: 'test-crc',
		licenseActivity: 'test-license-activity',
		branch: 'test-branch',
		dateOpening: 'test-date-opening',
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

	before(async () => {
		merchantCollection = Merchant.getDatastore().manager.collection(Merchant.tableName)
		merchantStatisticCollection = MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName)
		shopCollection = Shop.getDatastore().manager.collection(Shop.tableName)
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
		mockedMerchantData.mcc = insertedMerchantCategoryId
		const offerFactoryResult = await offerFactoryCollection.insertOne({
			code: 'OFFER001',
			name: 'Test OfferFactory',
		})
		insertedOfferFactoryId = offerFactoryResult.insertedId.toString()
		mockedMerchantData.offer = insertedOfferFactoryId
		const countryResult = await countryCollection.insertOne({
			code: 'TEST',
			name: 'Test Country',
		})
		insertedCountryId = countryResult.insertedId.toString()
		mockedMerchantData.country = insertedCountryId
		const provinceResult = await provinceCollection.insertOne({
			code: 'TEST',
			name: 'Test Province',
		})
		insertedProvinceId = provinceResult.insertedId.toString()
		mockedMerchantData.province = insertedProvinceId
		const districtResult = await districtCollection.insertOne({
			code: 'TEST',
			name: 'Test District',
		})
		insertedDistrictId = districtResult.insertedId.toString()
		mockedMerchantData.district = insertedDistrictId
		const townshipResult = await townshipCollection.insertOne({
			code: 'TEST',
			name: 'Test Township',
		})
		insertedTownshipId = townshipResult.insertedId.toString()
		mockedMerchantData.township = insertedTownshipId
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
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		const merchantResult = await merchantCollection.insertOne({})
		insertedMerchantId = merchantResult.insertedId.toString()
		const shopResult = await shopCollection.insertOne({
			owner: {
				id: insertedMerchantId,
			},
			isDefault: true,
		})
		insertedShopId = shopResult.insertedId.toString()
		const merchantStatisticResult = await merchantStatisticCollection.insertOne({
			user: insertedMerchantId,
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
				id: insertedMerchantId,
				...mockedMerchantData,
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
	})

	afterEach(async () => {
		sandbox.restore()
		if (insertedMerchantId) {
			await merchantCollection.deleteOne({
				_id: ObjectId(insertedMerchantId),
			})
		}
		if (insertedShopId) {
			await shopCollection.deleteOne({
				_id: ObjectId(insertedShopId),
			})
		}
		if (insertedMerchantStatisticId) {
			await merchantStatisticCollection.deleteOne({
				_id: ObjectId(insertedMerchantStatisticId),
			})
		}
	})


	it('should update merchant successfully', async () => {
		await updateMerchant(req, res)
		expect(res.ok.calledOnce).to.be.true
		
		const merchant = await merchantCollection.findOne({
			_id: ObjectId(insertedMerchantId),
		})
		expect(merchant).to.be.an('object')
		const shop = await shopCollection.findOne({
			'owner.id': insertedMerchantId,
		})
		expect(shop).to.be.an('object')
		const merchantStatistic = await merchantStatisticCollection.findOne({
			user: insertedMerchantId,
		})
		expect(merchantStatistic).to.be.an('object')
	})

	it('should return invalid params error if merchant id is not provided', async () => {
		delete req.body.id
		await updateMerchant(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return error if failed to validateInput', async () => {
		sandbox.stub(validateData, 'validateInput').returns({
			status: 1,
			message: 'test-error',
		})
		await updateMerchant(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', respCode.INVALID_PARAMS.err)
	})

	it('should return error if failed to validateUniqueKYC', async () => {
		sandbox.stub(validateData, 'validateUniqueKYC').returns({
			status: false,
			errMessage: 'test-error',
		})
		await updateMerchant(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', 'test-error')
	})

	it('should return error if merchant not exists', async () => {
		req.body.id = ObjectId().toString()
		await updateMerchant(req, res)
		expect(res.json.calledOnce).to.be.true
		const response = res?.json?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', respCode.ERR_MERCHANT_NOT_EXITS.err)
	})

	it('should return server error if failed to update merchant', async () => {
		sandbox.stub(Merchant, 'updateOne').throws('test-error')
		await updateMerchant(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})