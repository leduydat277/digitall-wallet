const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { createSubMerchant } = require('../../../../api/controllers/MerchantController');
const constant = require('../../../../api/services/constant');

describe('MerchantController.createSubMerchant', () => {
	// Get the MongoDB collection directly to avoid model hooks/validations
	let merchantCollection,
		authCollection,
		merchantStatisticCollection,
		offerFactoryCollection,
		countryCollection,
		provinceCollection,
		districtCollection,
		townshipCollection

	let sandbox
	let 
		insertedOfferFactoryId,
		insertedCountryId,
		insertedProvinceId,
		insertedDistrictId,
		insertedTownshipId,
		insertedMerchantId,
		insertedSubMerchantId,
		insertedAuthId,
		insertedMerchantStatisticId

	let req, res

	const THIS_MOMENT = moment().format('YYYY-MM-DD HH:mm:ss')
	const ISSUE_DATE = moment(THIS_MOMENT).subtract(1, 'years').format('YYYY-MM-DD')
	const EXPIRE_DATE = moment(THIS_MOMENT).add(9, 'years').format('YYYY-MM-DD')

	const CONFIG = {
		OWNER_PHONE: 'test-owner-phone',
		OWNER_NAME: 'test-owner-name',
	}

	const mockedMerchantData = {
		'phone': CONFIG.OWNER_PHONE, 
		'code': 'test-code', 
		'name': CONFIG.OWNER_NAME, 
		'ownerName': CONFIG.OWNER_NAME, 
		'regName': 'test-reg-name',
	}

	const mockedSubMerchantData = {
		phone: '777777777',
		ownerName: CONFIG.OWNER_NAME,
		name: 'test-name',
		avatar: 'test-avatar.png',
		birth: moment(THIS_MOMENT).subtract(20, 'years').format('YYYY-MM-DD'),
		gender: 'Male',
		ownerInfo: {
			address: 'test-address',
		},
		ownerPhone: CONFIG.OWNER_PHONE,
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
		merchantStatisticCollection = MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName)
		offerFactoryCollection = OfferFactory.getDatastore().manager.collection(OfferFactory.tableName)
		countryCollection = Country.getDatastore().manager.collection(Country.tableName)
		provinceCollection = Province.getDatastore().manager.collection(Province.tableName)
		districtCollection = District.getDatastore().manager.collection(District.tableName)
		townshipCollection = Township.getDatastore().manager.collection(Township.tableName)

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
			await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) })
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
				...mockedSubMerchantData,
			}
		}
		res = {
			ok: sandbox.spy(),
			error: sandbox.spy(),
		}
		sandbox.stub(validateData, 'validateSubMerchantRole').returns({ status: 0, data: "" })
		sandbox.stub(validateData, 'validateListShop').returns({ status: 0, data: [""] })
	})

	afterEach(async () => {
		sandbox.restore()
		if (insertedSubMerchantId) {
			await merchantCollection.deleteOne({
				_id: ObjectId(insertedSubMerchantId)
			})
			insertedSubMerchantId = null
		} else {
			await merchantCollection.deleteOne({
				phone: mockedSubMerchantData.phone,
				createdAt: {
					$gte: moment(THIS_MOMENT).subtract(1, 'hours').toDate()
				}
			})
		}
		if (insertedAuthId) {
			await authCollection.deleteOne({
				_id: ObjectId(insertedAuthId)
			})
			insertedAuthId = null
		} else {
			await authCollection.deleteOne({
				phone: mockedSubMerchantData.phone,
				createdAt: {
					$gte: moment(THIS_MOMENT).subtract(1, 'hours').toDate()
				}
			})
		}
		if (insertedMerchantStatisticId) {
			await merchantStatisticCollection.deleteOne({
				_id: ObjectId(insertedMerchantStatisticId)
			})
			insertedMerchantStatisticId = null
		} else {
			await merchantStatisticCollection.deleteOne({
				phone: mockedSubMerchantData.phone,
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
		await createSubMerchant(req, res)

		// Assert
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data').that.is.an('object')
		expect(response.data).to.have.property('id').that.is.a('string')
		insertedSubMerchantId = response.data.id

		// Check if the merchant is created
		const merchant = await merchantCollection.findOne({ _id: ObjectId(insertedSubMerchantId) })
		expect(merchant).to.be.an('object')
		expect(merchant).to.have.property('isSubMerchant', true)

		// Check if the auth and merchantStatistic are created
		const auth = await authCollection.findOne({ user: insertedSubMerchantId })
		expect(auth).to.be.an('object')
		insertedAuthId = auth._id.toString()
		const merchantStatistic = await merchantStatisticCollection.findOne({ user: insertedSubMerchantId })
		expect(merchantStatistic).to.be.an('object')
		insertedMerchantStatisticId = merchantStatistic._id.toString()
	})

	it('should create a merchant with passport kyc successfully', async () => {
		// Arrange
		req.body = {
			...req.body,
			... kycTypePassportData,
		}

		// Act
		await createSubMerchant(req, res)

		// Assert
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data').that.is.an('object')
		expect(response.data).to.have.property('id').that.is.a('string')
		insertedSubMerchantId = response.data.id

		// Check if the merchant is created
		const merchant = await merchantCollection.findOne({ _id: ObjectId(insertedSubMerchantId) })
		expect(merchant).to.be.an('object')

		// Check if the auth and merchantStatistic are created
		const auth = await authCollection.findOne({ user: insertedSubMerchantId })
		expect(auth).to.be.an('object')
		insertedAuthId = auth._id.toString()
		const merchantStatistic = await merchantStatisticCollection.findOne({ user: insertedSubMerchantId })
		expect(merchantStatistic).to.be.an('object')
		insertedMerchantStatisticId = merchantStatistic._id.toString()

	})

	it('should create a merchant with electoral kyc successfully', async () => {
		// Arrange
		req.body = {
			...req.body,
			... kycTypeElectoralData,
		}

		// Act
		await createSubMerchant(req, res)

		// Assert
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data').that.is.an('object')
		expect(response.data).to.have.property('id').that.is.a('string')
		insertedSubMerchantId = response.data.id

		// Check if the merchant is created
		const merchant = await merchantCollection.findOne({ _id: ObjectId(insertedSubMerchantId) })
		expect(merchant).to.be.an('object')

		// Check if the auth and merchantStatistic are created
		const auth = await authCollection.findOne({ user: insertedSubMerchantId })
		expect(auth).to.be.an('object')
		insertedAuthId = auth._id.toString()
		const merchantStatistic = await merchantStatisticCollection.findOne({ user: insertedSubMerchantId })
		expect(merchantStatistic).to.be.an('object')
		insertedMerchantStatisticId = merchantStatistic._id.toString()
	})

	it('should return invalid params error if the request body missing phone', async () => {
		// Arrange
		delete req.body.phone

		// Act
		await createSubMerchant(req, res)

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
		await createSubMerchant(req, res)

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
		})
		// Act
		await createSubMerchant(req, res)

		await merchantCollection.deleteOne({
			_id: ObjectId(existedMerchant.insertedId)
		})

		// Assert
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err', respCode.ERR_PHONE_EXIST.err)
	})

})