const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { lockAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.lockAgent', function () {

    // Collection references for direct database access
    let agentCollection, authCollection, pocketCollection, agentHistoryCollection;
    // Request and response objects for testing
    let req, res;
    // Sinon sandbox for managing stubs and mocks
    let sandbox;
    // Track created records to clean up after tests
    let listAgents = [], listAuths = [], listPockets = [], listHistories = [];
    // IDs for test records
    let idAgent, idAuth, idPocket;

    // Set up database connections before all tests
    before(() => {
        // Get direct collection access for database operations
        agentCollection = Agent.getDatastore().manager.collection(Agent.tableName);
        authCollection = Auth.getDatastore().manager.collection(Auth.tableName);
        pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName);
        agentHistoryCollection = AgentHistory.getDatastore().manager.collection(AgentHistory.tableName);
    });

    // Set up test data before each test
    beforeEach(async () => {
        // Create a fresh sandbox for each test
        sandbox = sinon.createSandbox();
        
        try {
            // Create a test agent record in the database (ACTIVE status)
            const agentResult = await agentCollection.insertOne({
                name: 'test-agent',
                code: 'test-code',
                phone: 'test-phone',
                offer: 'test-offer',
                status: Agent.STATUS.ACTIVE,
            });
            idAgent = agentResult.insertedId.toString();
            listAgents.push(idAgent);
            
            // Create a test auth record linked to the agent (ACTIVE status)
            const authResult = await authCollection.insertOne({
                user: idAgent,
                client: 'agent',
                status: Auth.STATUS.ACTIVE,
            });
            idAuth = authResult.insertedId.toString();
            listAuths.push(idAuth);
            
            // Create a test customer auth record for the same agent
            const customerAuthResult = await authCollection.insertOne({
                user: idAgent,
                client: 'customer',
                status: Auth.STATUS.ACTIVE,
            });
            listAuths.push(customerAuthResult.insertedId.toString());
            
            // Create a test pocket record linked to the agent
            const pocketResult = await pocketCollection.insertOne({
                user: idAgent,
                client: 'agent',
                status: Agent.STATUS.ACTIVE,
            });
            idPocket = pocketResult.insertedId.toString();
            listPockets.push(idPocket);
            
        } catch (error) {
            console.error('Error in before each:', error);
        }
        
        // Set up test request object
        req = {
            id: 'req-id',
            info: {
                user: {
                    id: 'test-officer-id',
                    email: 'test-email',
                    name: 'test-officer-name',
                    roles: ['admin'],
                    phone: 'test-phone',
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
                aid: idAgent,
                note: 'test locking note',
                deviceId: 'test-device-id'
            }
        };
        
        // Create response object with spy methods
        res = {
            ok: sandbox.spy(),
            badRequest: sandbox.spy(),
            notFound: sandbox.spy(),
            error: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Stub external dependencies
        sandbox.stub(crypto, 'GenerateSignature').returns('generated-checksum');
        sandbox.stub(pubsub, 'publish');
        sandbox.stub(log, 'logFile');
        sandbox.stub(Agent, 'recordAgentHistory').resolves({ id: 'history-123' });
        
        // Set up config environment stub
        sandbox.stub(configEnv, 'RSA_CHECKSUM_KEY').value('test-key');
    });

    // Clean up after each test
    afterEach(async () => {
        // Restore stubs and spies
        sandbox.restore();
        
        try {
            // Remove test agent records
            await agentCollection.deleteMany({
                _id: {
                    $in: listAgents.map(id => new ObjectId(id))
                }
            });
            
            // Remove test auth records
            await authCollection.deleteMany({
                _id: {
                    $in: listAuths.map(id => new ObjectId(id))
                }
            });
            
            // Remove test pocket records
            await pocketCollection.deleteMany({
                _id: {
                    $in: listPockets.map(id => new ObjectId(id))
                }
            });
            
            // Remove test history records
            await agentHistoryCollection.deleteMany({
                _id: {
                    $in: listHistories.map(id => new ObjectId(id))
                }
            });
            
            // Reset tracking arrays
            listAgents = [];
            listAuths = [];
            listPockets = [];
            listHistories = [];
        } catch (error) {
            console.error('Error in after each:', error);
        }
    });

    // Test the happy path - successful agent locking
    it('should lock an agent successfully', async () => {
        // Execute the controller method
        await lockAgent(req, res);
        
        // Verify the response was successful
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the agent was updated correctly
        const agent = await agentCollection.findOne({
            _id: new ObjectId(idAgent)
        });
        
        // Check all expected fields were updated
        expect(agent).to.be.an('object');
        expect(agent).to.have.property('status', Agent.STATUS.LOCKED);
        expect(agent).to.have.property('activatedBy');
        expect(agent.activatedBy).to.have.property('id', 'test-officer-id');
        expect(agent.activatedBy).to.have.property('name', 'test-officer-name');
        expect(agent).to.have.property('statusChangedAt');
        expect(agent).to.have.property('note', 'test locking note');
        
        // Verify auth status was updated
        const auth = await authCollection.findOne({
            user: idAgent,
            client: 'agent'
        });
        expect(auth).to.have.property('status', Agent.STATUS.LOCKED);
        expect(auth).to.have.property('lockedAt');
        
        // Verify customer auth checksum was updated
        const customerAuth = await authCollection.findOne({
            user: idAgent,
            client: 'customer'
        });
        expect(customerAuth).to.have.property('checksum', 'generated-checksum');
        
        // Verify pocket status was updated
        const pocket = await pocketCollection.findOne({
            user: idAgent
        });
        expect(pocket).to.have.property('status', Agent.STATUS.LOCKED);
        
        // Verify event was published
        expect(pubsub.publish.calledOnce).to.be.true;
        expect(pubsub.publish.firstCall.args[0]).to.equal('AGENT_NEW_LOCKED');
        
        // Verify agent history was recorded
        expect(Agent.recordAgentHistory.calledOnce).to.be.true;
        expect(Agent.recordAgentHistory.firstCall.args[1]).to.deep.equal({ 
            id: 'test-officer-id', 
            name: 'test-officer-name', 
            roles: ['admin'] 
        });
        expect(Agent.recordAgentHistory.firstCall.args[2]).to.equal(AgentHistory.ACTION.CHANGE_STATUS);
        
        // Verify logging occurred
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('officer');
        expect(log.logFile.firstCall.args[1]).to.equal('lockAgent');
        expect(log.logFile.firstCall.args[2]).to.equal('SUCCESS');
    });

    // Test validation - missing agent ID
    it('should return bad request if agent ID is missing', async () => {
        // Remove agent ID from the request
        delete req.body.aid;
        
        // Execute the controller method
        await lockAgent(req, res);
        
        // Verify bad request response was returned
        expect(res.badRequest.calledOnce).to.be.true;
        
        // Verify no database updates occurred
        const agent = await agentCollection.findOne({
            _id: new ObjectId(idAgent)
        });
        expect(agent.status).to.equal(Agent.STATUS.ACTIVE);
    });

    // Test validation - missing note
    it('should return bad request if note is missing', async () => {
        // Remove note from the request
        delete req.body.note;
        
        // Execute the controller method
        await lockAgent(req, res);
        
        // Verify bad request response was returned
        expect(res.badRequest.calledOnce).to.be.true;
        
        // Verify no database updates occurred
        const agent = await agentCollection.findOne({
            _id: new ObjectId(idAgent)
        });
        expect(agent.status).to.equal(Agent.STATUS.ACTIVE);
    });

    // Test case when agent is not found or not in correct status
    it('should return error if agent is not found or not in active status', async () => {
        // Update agent status to LOCKED (which means it's already locked)
        await agentCollection.updateOne(
            { _id: new ObjectId(idAgent) },
            { $set: { status: Agent.STATUS.LOCKED } }
        );
        
        // Execute the controller method
        await lockAgent(req, res);
        
        // Verify error response with specific code was returned
        expect(res.error.calledOnce).to.be.true;
        const errorArg = res.error.firstCall.args[0];
        expect(errorArg).to.deep.equal(respCode.get(res, respCode.ERR_LOCK_ACCOUNT));
    });

    // Test auth update failure
    it('should handle failure during auth update', async () => {
        // Stub Auth.update to throw an error
        sandbox.stub(Auth, 'update').rejects(new Error('Auth update failed'));
        
        // Execute the controller method
        await lockAgent(req, res);
        
        // Verify server error is returned
        expect(res.serverError.calledOnce).to.be.true;
        
        // Verify error message is passed correctly
        const response = res.serverError.firstCall.args[0];
        expect(response).to.be.an('object');
        expect(response).to.have.property('message', 'Auth update failed');
        
        // Verify error is logged
        expect(log.logFile.calledWith('AgentController', ' updateBankaccountAgent', 'Auth update failed')).to.be.true;
    });


    // Test with missing agent
    it('should handle case when agent does not exist', async () => {
        // Use a non-existent agent ID
        req.body.aid = new ObjectId().toString();
        
        // Execute the controller method
        await lockAgent(req, res);
        
        // Verify error response with specific code was returned
        expect(res.error.calledOnce).to.be.true;
        const errorArg = res.error.firstCall.args[0];
        expect(errorArg).to.deep.equal(respCode.get(res, respCode.ERR_LOCK_ACCOUNT));
    });

    // Test successful logging with all fields properly sent
    it('should log all required information on successful locking', async () => {
        // Execute the controller method
        await lockAgent(req, res);
        
        // Verify the log was called with correct parameters
        expect(log.logFile.calledOnce).to.be.true;
        
        // Get the log data object (fourth parameter to logFile)
        const logData = log.logFile.firstCall.args[3];
        
        // Verify the log contains all required fields
        expect(logData).to.have.property('reqId', 'req-id');
        expect(logData).to.have.property('type', 'admin');
        expect(logData).to.have.property('category', 'operation');
        expect(logData).to.have.property('action', 'lockAgent');
        expect(logData).to.have.property('date');
        expect(logData).to.have.property('user');
        expect(logData.user).to.have.property('id', 'test-officer-id');
        expect(logData.user).to.have.property('email', 'test-email');
        expect(logData.user).to.have.property('deviceId', 'test-device-id');
        expect(logData).to.have.property('feature', 'audit');
        expect(logData).to.have.property('message', 'officer lock AGENT');
        expect(logData).to.have.property('input');
        expect(logData).to.have.property('output');
        expect(logData.output).to.have.property('statusCode', 200);
        expect(logData.output.data).to.have.property('code', 'test-code');
        expect(logData.output.data).to.have.property('phone', 'test-phone');
    });
});