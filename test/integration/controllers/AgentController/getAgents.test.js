const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { getAgents } = require('../../../../api/controllers/AgentController');

describe('AgentController.getAgents', () => {

    let agentCollection
    let req, res
    let sandbox
    let idAgent

    const CONFIG = {
        SEARCH: 'test-search',
    }

    before(async () => {
        agentCollection = Agent.getDatastore().manager.collection(Agent.tableName)
        const agentResult = await agentCollection.insertOne({
            name: CONFIG.SEARCH,
            code: 'test-code',
            phone: CONFIG.SEARCH,
        })
        idAgent = agentResult.insertedId.toString()
    })

    after(async () => {
        if (idAgent) {
            await agentCollection.deleteMany({
                _id: {
                    $in: [new ObjectId(idAgent)]
                }
            })
        }
    })

    beforeEach(() => {
        sandbox = sinon.createSandbox()
        req = {
            body: {
                search: CONFIG.SEARCH,
                skip: 0,
                limit: 10,
                id: idAgent
            },
        }
        res = {
            ok: sandbox.spy(),
            invalidParams: sandbox.spy(),
            serverError: sandbox.spy()
        }
    })

    afterEach(() => {
        sandbox.restore()
    })

    it('should get agents successfully', async () => {
        await getAgents(req, res)
        expect(res.ok.calledOnce).to.be.true
        const response = res?.ok?.firstCall?.args?.[0]
        expect(response).to.be.an('object')
        expect(response).to.have.property('data')
        expect(response.data).to.be.an('array')
        expect(response.data.length).to.be.greaterThan(0)
    })

    it('should get agents successfully without skip and limit', async () => {
        delete req.body.skip
        delete req.body.limit
        await getAgents(req, res)
        expect(res.ok.calledOnce).to.be.true
        const response = res?.ok?.firstCall?.args?.[0]
        expect(response).to.be.an('object')
        expect(response).to.have.property('data')
        expect(response.data).to.be.an('array')
        expect(response.data.length).to.be.greaterThan(0)
    })

    it('should return server error if there is an unexpected error', async () => {
        sandbox.stub(Agent, 'find').throws('Unexpected error')
        await getAgents(req, res)
        expect(res.serverError.calledOnce).to.be.true
    })
})