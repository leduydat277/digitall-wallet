const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { createMerchant } = require('../../../../api/controllers/MerchantController');
const constant = require('../../../../api/services/constant');

describe('MerchantController.createMerchant', () => {
	// Get the MongoDB collection directly to avoid model hooks/validations
	let merchantCollection,
    authCollection,
    pocketCollection,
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
		insertedAuthId,
		insertedPocketId,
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

	const kycTypePassportData = {
		kycType: constant.KYC_TYPE.PASSPORT,
		passportInfo: {
			countryCode: 'VN',
			issueDate: ISSUE_DATE,
			expireDate: EXPIRE_DATE,
			passportNo: '00000000000',
		},
		passportImage: 'test-passport-image.png',
	}

	const kycTypeElectoralData = {
    kycType: constant.KYC_TYPE.ELECTION,
    electoral: {
      idNumber: '00000000000',
      issueDate: ISSUE_DATE,
      expireDate: EXPIRE_DATE,
    },
		electoralBack: 'test-electoral-back.png',
		electoralFront: 'test-electoral-front.png',
  }

	before(async () => {
		merchantCollection = Merchant.getDatastore().manager.collection(Merchant.tableName)
		authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
		pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName)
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
				...mockedMerchantData,
			}
		}
		res = {
			ok: sandbox.spy(),
			error: sandbox.spy(),
		}
	})

	afterEach(async () => {
		sandbox.restore()
		if(insertedMerchantId) {
			await merchantCollection.deleteOne({
				_id: ObjectId(insertedMerchantId)
			})
		} else {
			await merchantCollection.deleteOne({
				phone: mockedMerchantData.phone,
				createdAt: {
					$gte: moment(THIS_MOMENT).subtract(1, 'hours').toDate()
				}
			})
		}
		if(insertedAuthId) {
			await authCollection.deleteOne({
				_id: ObjectId(insertedAuthId)
			})
		} else {
			await authCollection.deleteOne({
				phone: mockedMerchantData.phone,
				createdAt: {
					$gte: moment(THIS_MOMENT).subtract(1, 'hours').toDate()
				}
			})
		}
		if(insertedPocketId) {
			await pocketCollection.deleteOne({
				_id: ObjectId(insertedPocketId)
			})
		} else {
			await pocketCollection.deleteOne({
				phone: mockedMerchantData.phone,
				createdAt: {
					$gte: moment(THIS_MOMENT).subtract(1, 'hours').toDate()
				}
			})
		}
		if(insertedMerchantStatisticId) {
			await merchantStatisticCollection.deleteOne({
				_id: ObjectId(insertedMerchantStatisticId)
			})
		} else {
			await merchantStatisticCollection.deleteOne({
				phone: mockedMerchantData.phone,
				createdAt: {
					$gte: moment(THIS_MOMENT).subtract(1, 'hours').toDate()
				}
			})
		}
		if(insertedShopId) {
			await shopCollection.deleteOne({
				_id: ObjectId(insertedShopId)
			})
		} else {
			await shopCollection.deleteOne({
				'owner.phone': mockedMerchantData.phone,
				createdAt: {
					$gte: moment(THIS_MOMENT).subtract(1, 'hours').toDate()
				}
			})
		}
	})

	it('should create a merchant with id card kyc successfully', async () => {
		// Arrange
		req.body = {
			...req.body,
			... kycTypeIdCardData,
		}

		// Act
		await createMerchant(req, res)

		// Assert
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data').that.is.an('object')
		expect(response.data).to.have.property('id').that.is.a('string')
		insertedMerchantId = response.data.id

		// Check if the merchant is created
		const merchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) })
		expect(merchant).to.be.an('object')

		// Check if the auth, pocket, merchantStatistic, and shop are created
		const auth = await authCollection.findOne({ user: insertedMerchantId })
		expect(auth).to.be.an('object')
		insertedAuthId = auth._id.toString()
		const pocket = await pocketCollection.findOne({ user: insertedMerchantId })
		expect(pocket).to.be.an('object')
		insertedPocketId = pocket._id.toString()
		const merchantStatistic = await merchantStatisticCollection.findOne({ user: insertedMerchantId })
		expect(merchantStatistic).to.be.an('object')
		insertedMerchantStatisticId = merchantStatistic._id.toString()
		const shop = await shopCollection.findOne({ 'owner.id' : insertedMerchantId })
		expect(shop).to.be.an('object')
		insertedShopId = shop._id.toString()
	})

	it('should create a merchant with passport kyc successfully', async () => {
		// Arrange
		req.body = {
			...req.body,
			... kycTypePassportData,
		}

		// Act
		await createMerchant(req, res)

		// Assert
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data').that.is.an('object')
		expect(response.data).to.have.property('id').that.is.a('string')
		insertedMerchantId = response.data.id

		// Check if the merchant is created
		const merchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) })
		expect(merchant).to.be.an('object')

		// Check if the auth, pocket, merchantStatistic, and shop are created
		const auth = await authCollection.findOne({ user: insertedMerchantId })
		expect(auth).to.be.an('object')
		insertedAuthId = auth._id.toString()
		const pocket = await pocketCollection.findOne({ user: insertedMerchantId })
		expect(pocket).to.be.an('object')
		insertedPocketId = pocket._id.toString()
		const merchantStatistic = await merchantStatisticCollection.findOne({ user: insertedMerchantId })
		expect(merchantStatistic).to.be.an('object')
		insertedMerchantStatisticId = merchantStatistic._id.toString()
		const shop = await shopCollection.findOne({ 'owner.id' : insertedMerchantId })
		expect(shop).to.be.an('object')
		insertedShopId = shop._id.toString()
	})

	it('should create a merchant with electoral kyc successfully', async () => {
		// Arrange
		req.body = {
			...req.body,
			... kycTypeElectoralData,
		}

		// Act
		await createMerchant(req, res)

		// Assert
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data').that.is.an('object')
		expect(response.data).to.have.property('id').that.is.a('string')
		insertedMerchantId = response.data.id

		// Check if the merchant is created
		const merchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) })
		expect(merchant).to.be.an('object')

		// Check if the auth, pocket, merchantStatistic, and shop are created
		const auth = await authCollection.findOne({ user: insertedMerchantId })
		expect(auth).to.be.an('object')
		insertedAuthId = auth._id.toString()
		const pocket = await pocketCollection.findOne({ user: insertedMerchantId })
		expect(pocket).to.be.an('object')
		insertedPocketId = pocket._id.toString()
		const merchantStatistic = await merchantStatisticCollection.findOne({ user: insertedMerchantId })
		expect(merchantStatistic).to.be.an('object')
		insertedMerchantStatisticId = merchantStatistic._id.toString()
		const shop = await shopCollection.findOne({ 'owner.id' : insertedMerchantId })
		expect(shop).to.be.an('object')
		insertedShopId = shop._id.toString()
	})

	it('should return invalid params error if the request body missing phone', async () => {
		// Arrange
		delete req.body.phone
		
		// Act
		await createMerchant(req, res)

		// Assert
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', respCode.INVALID_PARAMS.err)
	})

	it('should return invalid params error if the request body missing tinNumber', async () => {
		// Arrange
		delete req.body.tinNumber

		// Act
		await createMerchant(req, res)

		// Assert
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', respCode.INVALID_PARAMS.err)
	})

	it('should return invalid params error if failed to validate input', async () => {
		// Arrange
		sandbox.stub(validateData, 'validateInput').returns({
			status: true,
			message: 'Invalid input',
		})

		// Act
		await createMerchant(req, res)

		// Assert
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', respCode.INVALID_PARAMS.err)
	})

	it('should return error if failed to validateUniqueKYC', async () => {
		// Arrange
		sandbox.stub(validateData, 'validateUniqueKYC').returns({
			status: false,
			message: 'Failed to validate unique kyc',
		})
		req.body = {
			...req.body,
			... kycTypeIdCardData,
		}

		// Act
		await createMerchant(req, res)

		// Assert
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', 8080)
	})

	it('should return merchant existed error if the merchant existed', async () => {
		// Arrange
		req.body = {
			...req.body,
			... kycTypeIdCardData,
		}
		const existedMerchant = await merchantCollection.insertOne({
			phone: req.body.phone,
			tinNumber: req.body.tinNumber,
		})
		// Act
		await createMerchant(req, res)

		await merchantCollection.deleteOne({
			_id: ObjectId(existedMerchant.insertedId)
		})

		// Assert
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', respCode.ERR_MERCHANT_EXITS.err)
	})

})