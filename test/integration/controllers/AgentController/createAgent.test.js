const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { createAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.createAgent', () => {

	let agentCollection,
    agentCategoryCollection,
    offerFactoryCollection,
    countryCollection,
    provinceCollection,
    districtCollection,
    townshipCollection,
    authCollection,
    pocketCollection,
		agentStatisticCollection
	let req, res
	let sandbox
	let idAgentCategory, idOffer, idCountry, idProvince, idDistrict, idTownship
	let idAgent, idAuth, idPocket, idAgentStatistic
	const TEST_TIME = new Date().toISOString()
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
		authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
		pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName)
		agentStatisticCollection = AgentStatistic.getDatastore().manager.collection(AgentStatistic.tableName)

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
		if(idAgentCategory) {
			await agentCategoryCollection.deleteOne({ _id: ObjectId(idAgentCategory) })
		}
		if(idOffer) {
			await offerFactoryCollection.deleteOne({ _id: ObjectId(idOffer) })
		}
		if(idCountry) {
			await countryCollection.deleteOne({ _id: ObjectId(idCountry) })
		}
		if(idProvince) {
			await provinceCollection.deleteOne({ _id: ObjectId(idProvince) })
		}
		if(idDistrict) {
			await districtCollection.deleteOne({ _id: ObjectId(idDistrict) })
		}
		if(idTownship) {
			await townshipCollection.deleteOne({ _id: ObjectId(idTownship) })
		}
	})

	beforeEach(() => {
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
				...mockAgentData
			}
		}
		res = {
			ok: sandbox.spy(),
			error: sandbox.spy(),
		}
	})

	afterEach(async () => {
		sandbox.restore()
		if (idAgent) {
			await agentCollection.deleteOne({ _id: ObjectId(idAgent) })
		} else {
			await agentCollection.deleteOne({ phone: CONFIG.PHONE, createdAt: { $gte: new Date(TEST_TIME) } })
		}
		if (idAuth) {
			await authCollection.deleteOne({ _id: ObjectId(idAuth) })
		} else {
			await authCollection.deleteOne({ phone: CONFIG.PHONE, createdAt: { $gte: new Date(TEST_TIME) }})
		}
		if (idPocket) {
			await pocketCollection.deleteOne({ _id: ObjectId(idPocket) })
		} else {
			await pocketCollection.deleteOne({ phone: CONFIG.PHONE, createdAt: { $gte: new Date(TEST_TIME) }})
		}
		if (idAgentStatistic) {
			await agentStatisticCollection.deleteOne({ _id: ObjectId(idAgentStatistic) })
		} else {
			await agentStatisticCollection.deleteOne({ phone: CONFIG.PHONE, createdAt: { $gte: new Date(TEST_TIME) }})
		}
	})

	it('should create agent successfully with auth, pocket, agentstatistic records', async () => {
		await createAgent(req, res)
		expect(res.ok.calledOnce).to.be.true
		const response = res?.ok?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('data')
		const data = response.data
		idAgent = data.id
		expect(data).to.have.property('qrcode')
		const auth = await authCollection.findOne({ user: idAgent })
		expect(auth).to.be.an('object')
		idAuth = auth._id.toString()
		const pocket = await pocketCollection.findOne({ user: idAgent })
		expect(pocket).to.be.an('object')
		idPocket = pocket._id.toString()
		const agentStatistic = await agentStatisticCollection.findOne({ user: idAgent })
		expect(agentStatistic).to.be.an('object')
		idAgentStatistic = agentStatistic._id.toString()
	})

	it('should return invalid params if phone is misssing', async () => {
		delete req.body.phone
		await createAgent(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err' , respCode.INVALID_PARAMS.err)
	})

	it('should return invalid params if tinNumber is misssing', async () => {
		delete req.body.tinNumber
		await createAgent(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err' , respCode.INVALID_PARAMS.err)
	})

	it('should return error if agent already exists', async () => {
		sandbox.stub(Agent, 'find').returns({
			limit: () => {
				return [{phone: CONFIG.PHONE}]
			}
		})
		await createAgent(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err' , respCode.ERR_PHONE_EXITS.err)
	})

	it('should return error if agent already exists', async () => {
		sandbox.stub(Agent, 'find').returns({
			limit: () => {
				return [{}]
			}
		})
		await createAgent(req, res)
		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('err' , respCode.ERR_AGENT_EXITS.err)
	})
})