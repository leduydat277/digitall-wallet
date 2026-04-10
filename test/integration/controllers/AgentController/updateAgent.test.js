const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { updateAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.updateAgent', () => {

	let agentCollection,
		agentCategoryCollection,
		offerFactoryCollection,
		countryCollection,
		provinceCollection,
		districtCollection,
		townshipCollection
	let req, res
	let sandbox
	let idAgentCategory, idOffer, idCountry, idProvince, idDistrict, idTownship
	let idAgent
	const CONFIG = {
		PHONE: '70000007',
	}

	const mockAgentData = {
		"ownerName": "test-ownerName",
		"name": "test-name",
		"avatar": "test-avatar",
		"phone": CONFIG.PHONE,
		"birth": "1999-12-31",
		"maritalStatus": "single",
		"kycType": "idCard",
		"idCard": {
			"idNumber": "00000000000",
			"issueDate": "1999-12-31",
			"expireDate": "2099-12-31"
		},
		"nricBack": "test-nric-back",
		"nricFront": "test-nric-front",
		"offer": "test-offer",
		"address": "test-address",
		"lat": 1,
		"long": 1,
		"openHoursType": "247",
		"gender": "Male",
		"tinNumber": "test-tinNumber",
		"registeredCapital": "test-registeredCapital",
		"numberOfStaff": 1,
		"businessCertificate": "test-businessCertificate",
		"debtCertificate": "test-debtCertificate",
		"crc": "test-crc",
		"licenseActivity": "test-licenseActivity",
		"branch": "test-branch",
		"dateOpening": "test-dateOpen",
	}


	before(async () => {
		agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
		agentCategoryCollection = AgentCategory.getDatastore().manager.collection(AgentCategory.tableName)
		offerFactoryCollection = OfferFactory.getDatastore().manager.collection(OfferFactory.tableName)
		countryCollection = Country.getDatastore().manager.collection(Country.tableName)
		provinceCollection = Province.getDatastore().manager.collection(Province.tableName)
		districtCollection = District.getDatastore().manager.collection(District.tableName)
		townshipCollection = Township.getDatastore().manager.collection(Township.tableName)

		const agentCategoryResult = await agentCategoryCollection.insertOne({
			name: 'test-agent-category',
			code: 'test-agent-category-code'
		})
		idAgentCategory = agentCategoryResult.insertedId.toString()
		mockAgentData.mcc = idAgentCategory
		const offerFactoryResult = await offerFactoryCollection.insertOne({
			name: 'test-offer',
			code: 'test-offer-code',
		})
		idOffer = offerFactoryResult.insertedId.toString()
		mockAgentData.offer = idOffer
		const countryResult = await countryCollection.insertOne({
			name: 'test-country',
			code: 'test-country-code',
		})
		idCountry = countryResult.insertedId.toString()
		mockAgentData.country = idCountry
		const provinceResult = await provinceCollection.insertOne({
			name: 'test-province',
			code: 'test-province-code',
		})
		idProvince = provinceResult.insertedId.toString()
		mockAgentData.province = idProvince
		const districtResult = await districtCollection.insertOne({
			name: 'test-district',
			code: 'test-district-code',
		})
		idDistrict = districtResult.insertedId.toString()
		mockAgentData.district = idDistrict
		const townshipResult = await townshipCollection.insertOne({
			name: 'test-township',
			code: 'test-township-code',
		})
		idTownship = townshipResult.insertedId.toString()
		mockAgentData.township = idTownship
	})

	after(async () => {
		await agentCategoryCollection.deleteOne({ _id: ObjectId(idAgentCategory) })
		await offerFactoryCollection.deleteOne({ _id: ObjectId(idOffer) })
		await countryCollection.deleteOne({ _id: ObjectId(idCountry) })
		await provinceCollection.deleteOne({ _id: ObjectId(idProvince) })
		await districtCollection.deleteOne({ _id: ObjectId(idDistrict) })
		await townshipCollection.deleteOne({ _id: ObjectId(idTownship) })
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()

		const agentResult = await agentCollection.insertOne(mockAgentData)
		idAgent = agentResult.insertedId.toString()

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
				id: idAgent,
				...mockAgentData
			}
		}
		res = {
			ok: sandbox.spy(),
			invalidParams: sandbox.spy(),
			error: sandbox.spy(),
			serverError: sandbox.spy()
		}
	})

	afterEach(async () => {
		sandbox.restore()
		if (idAgent) {
			await agentCollection.deleteOne({ _id: ObjectId(idAgent) })
		} else {
			await agentCollection.deleteOne({ phone: CONFIG.PHONE })
		}
	})

	it('should update agent succesfully', async () => {
		await updateAgent(req, res)
		expect(res.ok.calledOnce).to.be.true
	})

	it('should return invalidParams if id is not provided', async () => {
		delete req.body.id
		await updateAgent(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return error if agent not found', async () => {
		sandbox.stub(Agent, 'findOne').returns(null)
		await updateAgent(req, res)
		expect(res.error.calledOnce).to.be.true
	})

	it('should return error if there is an invalid input', async () => {
		sandbox.stub(validateData, 'validateInput').returns({
			status: true
		})
		await updateAgent(req, res)
		expect(res.error.calledOnce).to.be.true
	})

	it('should return error if agent kyc is not unique', async () => {
		sandbox.stub(validateData, 'validateUniqueKYC').returns({
			status: false,
		})
		await updateAgent(req, res)
		expect(res.error.calledOnce).to.be.true
	})

	it('should return error if there is an unexpected error while update agent', async () => {
		sandbox.stub(Agent, 'updateOne').returns({
			set: () => {
				return null
			}
		})
		await updateAgent(req, res)
		expect(res.error.calledOnce).to.be.true
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Agent, 'findOne').throws('Unexpected error')
		await updateAgent(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})