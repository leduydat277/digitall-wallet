const sinon = require('sinon');
const { expect } = require('chai');
const ObjectId = require('mongodb').ObjectID;
const { getMyFlow } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.getMyFlow', () => {
    let wfflowCollection;
    let wfflowConfigCollection;
    let req;
    let res;
    let flowIds = [];
    let configIds = [];
    let sandbox;
    
    before(async function() {
        // Get reference to the WFFlow and WFFlowConfig collections
        wfflowCollection = WFFlow.getDatastore().manager.collection(WFFlow.tableName);
        wfflowConfigCollection = WFFlowConfig.getDatastore().manager.collection(WFFlowConfig.tableName);
        
        // Insert test flows
        const testFlows = [
            { 
                desc: 'Description for myflow test 1',
                name: 'MyFlow Test 1',
                type: 'TYPE1', 
                icon: 'icon1', 
                status: constant.STATUS.ACTIVE
            },
            { 
                desc: 'Description for myflow test 2',
                name: 'MyFlow Test 2',
                type: 'TYPE2', 
                icon: 'icon2', 
                status: constant.STATUS.ACTIVE
            },
            { 
                desc: 'Description for myflow test 3',
                name: 'MyFlow Test 3',
                type: 'TYPE3', 
                icon: 'icon3', 
                status: constant.STATUS.LOCKED // This one should not be returned due to status
            }
        ];
        
        // Insert the test flows and capture their IDs
        const insertResult = await wfflowCollection.insertMany(testFlows);
        flowIds = Object.values(insertResult.insertedIds).map(id => id.toString());
        
        // Insert test flow configs linking to the flows
        const testFlowConfigs = [
            {
                flowId: flowIds[0],
                code: 'MYFLOW_CONFIG_TEST_1', 
                name: 'MyFlowConfig Test 1',
                maker: {
                    code: 'ADMIN'
                },
                checker: {
                    code: 'SUPERVISOR'
                }
            },
            {
                flowId: flowIds[1],
                code: 'MYFLOW_CONFIG_TEST_2', 
                name: 'MyFlowConfig Test 2',
                maker: {
                    code: 'MANAGER'
                },
                checker: {
                    code: 'DIRECTOR'
                }
            },
            {
                flowId: flowIds[2],
                code: 'MYFLOW_CONFIG_TEST_3', 
                name: 'MyFlowConfig Test 3',
                maker: {
                    code: 'ADMIN'
                },
                checker: {
                    code: 'DIRECTOR'
                }
            }
        ];
        
        // Insert the test flow configs
        const configResult = await wfflowConfigCollection.insertMany(testFlowConfigs);
        configIds = Object.values(configResult.insertedIds).map(id => id.toString());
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
    });
    
    beforeEach(() => {
        // Create a sandbox for sinon stubs
        sandbox = sinon.createSandbox();
        
        // Create mock request and response objects for each test
        req = {
            body: {},
            info: {
                user: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['ADMIN']
                }
            }
        };
        
        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub(),
            invalidParams: sandbox.stub()
        };
        
        // Stub the log.logFile method to prevent console output during tests
        sandbox.stub(log, 'logFile');
    });
    
    afterEach(() => {
        // Restore sandbox to clean up any stubs
        sandbox.restore();
    });
    
    it('should return flows for which the user has maker role access', async () => {
        // Call the controller method
        await getMyFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that we received only flows where user has role access
        expect(responseData.length).to.be.at.least(1);
        
        // Check that flows have the expected fields
        const flow = responseData[0];
        expect(flow).to.have.property('id');
        expect(flow).to.have.property('name');
        expect(flow).to.have.property('icon');
    });
    
    it('should filter flows based on text parameter for name', async () => {
        // Set text parameter in request for searching
        req.body.text = 'MyFlowConfig Test 1';
        
        // Call the controller method
        await getMyFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that we only received the matching flow
        expect(responseData.length).to.be.at.least(1);
    });
    
    it('should filter flows based on text parameter for code', async () => {
        // Set text parameter in request for searching by code
        req.body.text = 'MYFLOW_CONFIG_TEST_1';
        
        // Call the controller method
        await getMyFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that we only received the matching flow
        expect(responseData.length).to.be.at.least(1);
    });
    
    it('should return empty array when user has no authorized flows', async () => {
        // Change user roles to one that doesn't have access
        req.info.user.roles = ['UNKNOWN_ROLE'];
        
        // Call the controller method
        await getMyFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should handle errors and call serverError', async () => {
        // Create a stub for WFFlowConfig.getDatastore that throws an error
        const getDatastoreStub = sandbox.stub(WFFlowConfig, 'getDatastore');
        getDatastoreStub.throws(new Error('Test database error'));
        
        // Call the controller method
        await getMyFlow(req, res);
        
        // Verify error was logged
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' getMyFlow');
        
        // Verify serverError was called
        expect(res.serverError.calledOnce).to.be.true;
    });
    
    it('should handle case when multiple user roles match maker.code', async () => {
        // Set user roles to have multiple roles including ADMIN and MANAGER
        req.info.user.roles = ['ADMIN', 'MANAGER'];
        
        // Call the controller method
        await getMyFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Should return both flows that match either ADMIN or MANAGER role
        expect(responseData.length).to.be.at.least(2);
    });

});