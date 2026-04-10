const sinon = require('sinon');
const { expect } = require('chai');
const ObjectId = require('mongodb').ObjectID;
const { userGetDetailFlow } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.userGetDetailFlow', () => {
    let wfflowCollection;
    let wfflowConfigCollection;
    let officerCollection;
    let req;
    let res;
    let flowIds = [];
    let configIds = [];
    let officerIds = [];
    let sandbox;
    
    before(async function() {
        // Get references to the collections
        wfflowCollection = WFFlow.getDatastore().manager.collection(WFFlow.tableName);
        wfflowConfigCollection = WFFlowConfig.getDatastore().manager.collection(WFFlowConfig.tableName);
        officerCollection = Officer.getDatastore().manager.collection(Officer.tableName);
        
        // Insert test flows
        const testFlows = [
            { 
                code: 'FLOW_TEST_1', 
                name: 'Test Flow 1', 
                desc: 'Description for test flow 1', 
                formBuilder: { api: ['testApi'] },
                status: constant.STATUS.ACTIVE
            },
            { 
                code: 'FLOW_TEST_2', 
                name: 'Test Flow 2', 
                desc: 'Description for test flow 2', 
                formBuilder: { api: ['anotherApi'] },
                status: constant.STATUS.ACTIVE
            },
            { 
                code: 'FLOW_TEST_3', 
                name: 'Test Flow 3', 
                desc: 'Description for test flow 3', 
                formBuilder: { api: ['thirdApi'] },
                status: constant.STATUS.ACTIVE
            }
        ];
        
        // Insert the test flows and capture their IDs
        const insertResult = await wfflowCollection.insertMany(testFlows);
        flowIds = Object.values(insertResult.insertedIds).map(id => id.toString());
        
        // Insert test flow configs
        const testConfigs = [
            {
                flowId: flowIds[0],
                authentication: { type: 'basic' },
                checker: { code: 'CHECKER_ROLE', id: 'checker123' },
                maker: { code: 'MAKER_ROLE' }
            },
            {
                flowId: flowIds[1],
                authentication: { type: 'oauth' },
                checker: { code: 'ADMIN_ROLE', id: 'checker456' },
                maker: { code: 'USER_ROLE' }
            },
            {
                flowId: flowIds[2],
                authentication: { type: 'none' },
                maker: { code: 'BASIC_ROLE' }
            }
        ];
        
        // Insert the test configs and capture their IDs
        const configResult = await wfflowConfigCollection.insertMany(testConfigs);
        configIds = Object.values(configResult.insertedIds).map(id => id.toString());
        
        // Insert test officers
        const testOfficers = [
            {
                name: 'Officer 1',
                phone: '1234567890',
                email: 'officer1@example.com',
                offer: 'Special offer 1',
                roles: 'CHECKER_ROLE',
                status: constant.STATUS.ACTIVE
            },
            {
                name: 'Officer 2',
                phone: '0987654321',
                email: 'officer2@example.com',
                offer: 'Special offer 2',
                roles: 'ADMIN_ROLE',
                status: constant.STATUS.ACTIVE
            },
            {
                name: 'Officer 3',
                phone: '5555555555',
                email: 'officer3@example.com',
                offer: 'Special offer 3',
                roles: 'CHECKER_ROLE',
                status: constant.STATUS.INACTIVE
            }
        ];
        
        // Insert the test officers and capture their IDs
        const officerResult = await officerCollection.insertMany(testOfficers);
        officerIds = Object.values(officerResult.insertedIds).map(id => id.toString());
    });
    
    after(async function() {
        // Clean up inserted test data
        if (flowIds.length > 0) {
            const objectIds = flowIds.map(id => new ObjectId(id));
            await wfflowCollection.deleteMany({ _id: { $in: objectIds } });
        }
        
        if (configIds.length > 0) {
            const configObjectIds = configIds.map(id => new ObjectId(id));
            await wfflowConfigCollection.deleteMany({ _id: { $in: configObjectIds } });
        }
        
        if (officerIds.length > 0) {
            const officerObjectIds = officerIds.map(id => new ObjectId(id));
            await officerCollection.deleteMany({ _id: { $in: officerObjectIds } });
        }
    });
    
    beforeEach(() => {
        // Create a sandbox for sinon stubs
        sandbox = sinon.createSandbox();
        
        // Create mock request and response objects for each test
        req = {
            body: {
                flowId: flowIds[0]
            },
            info: {
                user: {
                    id: 'user123',
                    name: 'Test User',
                    phone: '123456789',
                    roles: ['CHECKER_ROLE', 'MAKER_ROLE']
                }
            }
        };
        
        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub(),
            invalidParams: sandbox.stub(),
            error: sandbox.stub()
        };
        
        // Stub the log.logFile method to prevent console output during tests
        sandbox.stub(log, 'logFile');
    });
    
    afterEach(() => {
        // Restore sandbox to clean up any stubs
        sandbox.restore();
    });
    
    it('should return flow details with config and user info when user has checker role', async () => {
        // Call the controller method
        await userGetDetailFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that the response contains the expected fields
        expect(responseData).to.have.property('id').equal(flowIds[0]);
        expect(responseData).to.have.property('code').equal('FLOW_TEST_1');
        expect(responseData).to.have.property('name').equal('Test Flow 1');
        expect(responseData).to.have.property('desc').equal('Description for test flow 1');
        expect(responseData).to.have.property('formBuilder');
        expect(responseData).to.have.property('config');
        expect(responseData.config).to.have.property('authentication');
        expect(responseData.config).to.have.property('checker');
        expect(responseData.config).to.have.property('maker');
        expect(responseData).to.have.property('checkers');
        expect(responseData.checkers).to.be.an('array');
        expect(responseData).to.have.property('user');
        expect(responseData.user).to.have.property('id').equal('user123');
        expect(responseData.user).to.have.property('name').equal('Test User');
        expect(responseData.user).to.have.property('phone').equal('123456789');
    });
    
    it('should return flow details with config and user info when user has maker role', async () => {
        // Set user with maker role only
        req.info.user.roles = ['MAKER_ROLE'];
        
        // Call the controller method
        await userGetDetailFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that the response contains the expected fields
        expect(responseData).to.have.property('id').equal(flowIds[0]);
        expect(responseData).to.have.property('code').equal('FLOW_TEST_1');
        expect(responseData).to.have.property('user');
        expect(responseData.user).to.have.property('id').equal('user123');
    });
    
    it('should return invalidParams when flowId is not provided', async () => {
        // Remove flowId from request
        req.body = {};
        
        // Call the controller method
        await userGetDetailFlow(req, res);
        
        // Verify invalidParams was called
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when flow is not found', async () => {
        // Set a non-existent flowId
        req.body.flowId = 'nonexistentid';
        
        // Call the controller method
        await userGetDetailFlow(req, res);
        
        // Verify invalidParams was called
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return error when user does not have required roles', async () => {
        // Set user without required roles
        req.info.user.roles = ['OTHER_ROLE'];
        
        // Setup respCode.get stub
        const errorObj = { code: 'ERR_ACCESS_FLOW', message: 'Access denied' };
        sandbox.stub(respCode, 'get').returns(errorObj);
        
        // Call the controller method
        await userGetDetailFlow(req, res);
        
        // Verify error was called with the correct error code
        expect(res.error.calledOnce).to.be.true;
        expect(respCode.get.calledWith(res, respCode.ERR_ACCESS_FLOW)).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should handle errors and call serverError', async () => {
        // Create a stub for WFFlow.findOne that throws an error
        const findOneStub = sandbox.stub(WFFlow, 'findOne');
        findOneStub.throws(new Error('Test database error'));
        
        // Call the controller method
        await userGetDetailFlow(req, res);
        
        // Verify error was logged
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' userGetDetailFlow');
        
        // Verify serverError was called
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should not include checkers when config has no checker.id', async () => {
        // Use the flow without checker.id
        req.body.flowId = flowIds[2];
        req.info.user.roles = ['BASIC_ROLE'];
        
        // Call the controller method
        await userGetDetailFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that the response does not have checkers property
        expect(responseData).to.not.have.property('checkers');
    });
});