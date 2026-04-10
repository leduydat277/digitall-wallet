const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { updateBankaccountAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.updateBankaccountAgent', function () {

    // Collection references for direct database access
    let agentCollection, authCollection;
    // Request and response objects for testing
    let req, res;
    // Sinon sandbox for managing stubs and mocks
    let sandbox;
    // Track created records to clean up after tests
    let listAgents = [], listAuths = [], idAgent, idAuth;

    // Set up database connections before all tests
    before(() => {
        // Get direct collection access for database operations
        agentCollection = Agent.getDatastore().manager.collection(Agent.tableName);
        authCollection = Auth.getDatastore().manager.collection(Auth.tableName);
    });

    // Set up test data before each test
    beforeEach(async () => {
        // Create a fresh sandbox for each test
        sandbox = sinon.createSandbox();
        
        try {
            // Create a test agent record in the database
            const agentResult = await agentCollection.insertOne({
                name: 'test-agent',
                code: 'test-code',
                phone: 'test-phone',
                status: Agent.STATUS.PENDING, // Set as pending since we're activating it
            });
            idAgent = agentResult.insertedId.toString();
            listAgents.push(idAgent);
            
            // Create a test auth record linked to the agent
            const authResult = await authCollection.insertOne({
                user: idAgent,
                client: 'agent',
                status: Auth.STATUS.PENDING, // Will be updated to ACTIVE
            });
            idAuth = authResult.insertedId.toString();
            listAuths.push(idAuth);
        } catch (error) {
            console.error('Error in before each:', error);
        }
        
        // Set up test request object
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
                agent: {
                    id: idAgent,
                    name: 'test-agent',
                },
                bankAccount: {
                    accountName: 'Test Account',
                    accountNumber: '1234567890',
                    bank: {
                        id: 'test-bank-id',
                        name: 'Test Bank'
                    }
                },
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
        sandbox.stub(crypto, 'encrypt').returns('encrypted-account-number');
        sandbox.stub(pubsub, 'publish');
        sandbox.stub(log, 'logFile');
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
            
            // Reset tracking arrays
            listAgents = [];
            listAuths = [];
        } catch (error) {
            console.error('Error in after each:', error);
        }
    });

    // Test the happy path - successful bank account update
    it('should update agent bank account details successfully', async () => {
        // Execute the controller method
        await updateBankaccountAgent(req, res);
        
        // Verify the response was successful
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the agent was updated correctly
        const agent = await agentCollection.findOne({
            _id: new ObjectId(idAgent)
        });
        
        // Check all expected fields were updated
        expect(agent).to.be.an('object');
        expect(agent).to.have.property('accountName', 'Test Account');
        expect(agent).to.have.property('accountNumber', 'encrypted-account-number');
        expect(agent).to.have.property('refBank', 'test-bank-id');
        expect(agent).to.have.property('status', Agent.STATUS.ACTIVE);
        expect(agent).to.have.property('activatedBy');
        expect(agent.activatedBy).to.have.property('id', 'test-user-id');
        expect(agent.activatedBy).to.have.property('name', 'test-name');
        expect(agent).to.have.property('statusChangedAt');
        
        // Verify auth status was updated
        const auth = await authCollection.findOne({
            user: idAgent
        });
        expect(auth).to.have.property('status', Auth.STATUS.ACTIVE);
    });

    // Test validation - missing agent
    it('should return bad request if agent is missing', async () => {
        // Remove agent from the request
        delete req.body.agent;
        
        // Execute the controller method
        await updateBankaccountAgent(req, res);
        
        // Verify bad request response was returned
        expect(res.badRequest.calledOnce).to.be.true;
    });

    // Test validation - missing bank account
    it('should return bad request if bankAccount is missing', async () => {
        // Remove bank account from the request
        delete req.body.bankAccount;
        
        // Execute the controller method
        await updateBankaccountAgent(req, res);
        
        // Verify bad request response was returned
        expect(res.badRequest.calledOnce).to.be.true;
    });

    // Test error during auth update
    it('should handle error during auth update', async () => {
        // Let Agent.updateOne work normally but make Auth.updateOne fail
        sandbox.stub(Auth, 'updateOne').rejects(new Error('Auth update failed'));
        
        // Execute the controller method
        await updateBankaccountAgent(req, res);
        
        // Verify server error is returned
        expect(res.serverError.calledOnce).to.be.true;
    });

    // Test generic server error
    it('should return server error if there is an unexpected error', async () => {
        // Simulate a general error in the first database operation
        sandbox.stub(Agent, 'updateOne').throws(new Error('Unexpected error'));
        
        // Execute the controller method
        await updateBankaccountAgent(req, res);
        
        // Verify server error is returned
        expect(res.serverError.calledOnce).to.be.true;
    });
});