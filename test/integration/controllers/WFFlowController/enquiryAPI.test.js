const sinon = require('sinon');
const { expect } = require('chai');
const ObjectId = require('mongodb').ObjectID;
const { enquiryAPI } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.enquiryAPI', () => {
    let wfflowCollection;
    let wfflowConfigCollection;
    let req;
    let res;
    let flowIds = [];
    let configIds = [];
    let sandbox;
    
    before(async function() {
        // Get references to the collections
        wfflowCollection = WFFlow.getDatastore().manager.collection(WFFlow.tableName);
        wfflowConfigCollection = WFFlowConfig.getDatastore().manager.collection(WFFlowConfig.tableName);
        
        // Insert test flows with formBuilder data
        const testFlows = [
            { 
                code: 'FLOW_API_TEST_1',
                name: 'API Test Flow 1',
                desc: 'Test Flow for API enquiry',
                status: constant.STATUS.ACTIVE,
                formBuilder: {
                    [constant.WORKFLOW.MAKER]: {
                        api: ['testApiMaker'],
                        params: JSON.stringify({
                            param1: 'value1',
                            param2: '{{input.testParam}}'
                        })
                    },
                    [constant.WORKFLOW.CHECKER]: {
                        api: ['testApiChecker'],
                        params: JSON.stringify({
                            param3: 'value3',
                            param4: '{{input.testParam}}'
                        })
                    }
                }
            },
            { 
                code: 'FLOW_API_TEST_2',
                name: 'API Test Flow 2',
                desc: 'Another Test Flow for API enquiry',
                status: constant.STATUS.ACTIVE,
                formBuilder: {
                    [constant.WORKFLOW.MAKER]: {
                        api: ['differentApi'],
                        params: JSON.stringify({
                            paramA: 'valueA',
                            paramB: '{{input.testParam}}'
                        })
                    }
                }
            }
        ];
        
        // Insert the test flows and store IDs
        const insertResult = await wfflowCollection.insertMany(testFlows);
        flowIds = Object.values(insertResult.insertedIds).map(id => id.toString());
        
        // Insert test flow configs
        const testConfigs = [
            {
                flowId: flowIds[0],
                authentication: { type: 'basic' },
                checker: { code: 'CHECKER_ROLE' },
                maker: { code: 'MAKER_ROLE' }
            },
            {
                flowId: flowIds[1],
                authentication: { type: 'oauth' },
                maker: { code: 'USER_ROLE' }
            }
        ];
        
        // Insert the test configs
        const configResult = await wfflowConfigCollection.insertMany(testConfigs);
        configIds = Object.values(configResult.insertedIds).map(id => id.toString());
    });
    
    after(async function() {
        // Clean up test data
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
        sandbox = sinon.createSandbox();
        
        // Mock request object
        req = {
            body: {
                flowId: flowIds[0],
                api: 'testApiMaker',
                type: constant.WORKFLOW.MAKER,
                testParam: 'paramValue',
								param1: 'paramValue',
								param2: 'paramValue'
            },
            info: {
                user: {
                    id: 'user123',
                    name: 'Test User',
                    roles: ['MAKER_ROLE']
                }
            },
            files: {
                testFile: { data: Buffer.from('test file content') }
            }
        };
        
        // Mock response object
        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub(),
            invalidParams: sandbox.stub(),
            forbidden: sandbox.stub(),
            error: sandbox.stub()
        };
        
        // Mock expression parser
        sandbox.stub(expression, 'parse').returns({
            evaluate: sandbox.stub().callsFake(input => {
                // Simple implementation to simulate expression evaluation
                if (input.testParam) {
                    return input.testParam;
                }
                return 'default';
            })
        });
        
				// Initialize stubs for API methods
				WFFlow.testApiMaker = () => {};
				WFFlow.testApiChecker = () => {};
				WFFlow.differentApi = () => {};

        // Stub WFFlow's API method
        sandbox.stub(WFFlow, 'testApiMaker').resolves({ success: true, data: 'API test result' });
        sandbox.stub(WFFlow, 'testApiChecker').resolves({ success: true, data: 'Checker API result' });
        sandbox.stub(WFFlow, 'differentApi').resolves({ success: true, data: 'Different API result' });
        
        // Stub log.logFile to prevent console output
        sandbox.stub(log, 'logFile');
    });
    
    afterEach(() => {
        sandbox.restore();
    });
    
    it('should successfully call the requested API and return results', async () => {
        await enquiryAPI(req, res);
        
        // Verify that we called the correct API method
        expect(WFFlow.testApiMaker.calledOnce).to.be.true;
        
        // Verify the API was called with proper parameters
        const apiCallArgs = WFFlow.testApiMaker.firstCall.args[0];
        expect(apiCallArgs).to.have.property('param1', 'paramValue');
        expect(apiCallArgs).to.have.property('files').that.deep.equals(req.files);
        
        // Verify the response
        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.firstCall.args[0];
        expect(responseData).to.have.property('data').that.deep.equals({ success: true, data: 'API test result' });
    });
    
    it('should return invalidParams when flowId is missing', async () => {
        // Remove required parameter
        delete req.body.flowId;
        
        await enquiryAPI(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when api parameter is missing', async () => {
        // Remove required parameter
        delete req.body.api;
        
        await enquiryAPI(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when type is missing', async () => {
        // Remove required parameter
        delete req.body.type;
        
        await enquiryAPI(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when type is not in the allowed list', async () => {
        // Set invalid type
        req.body.type = 'INVALID_TYPE';
        
        await enquiryAPI(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when flow does not exist', async () => {
        // Set non-existent flowId
        req.body.flowId = 'nonExistentId';
        
        await enquiryAPI(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when API is not in the formBuilder API list', async () => {
        // Set API that doesn't exist in formBuilder
        req.body.api = 'nonExistentApi';
        
        await enquiryAPI(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return forbidden when user does not have required roles', async () => {
        // Set user with unauthorized role
        req.info.user.roles = ['UNAUTHORIZED_ROLE'];
        
        await enquiryAPI(req, res);
        
        // Verify response
        expect(res.forbidden.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should handle parameters from formBuilder and parse expressions', async () => {
        await enquiryAPI(req, res);
        
        // Verify expression parsing was called
        expect(expression.parse.called).to.be.true;
        
        // Verify API call received processed parameters
        const apiCallArgs = WFFlow.testApiMaker.firstCall.args[0];
        expect(apiCallArgs).to.have.property('param1', 'paramValue');
        expect(apiCallArgs).to.have.property('param2', 'paramValue');  // Should be evaluated from expression
    });
    
    it('should handle API error responses', async () => {
        // Make the API return an error
        WFFlow.testApiMaker.resolves({ err: 'Test API error' });
        
        await enquiryAPI(req, res);
        
        // Verify error response
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal({ err: 'Test API error' });
        expect(res.ok.called).to.be.false;
    });
    
    it('should handle checker type API requests', async () => {
        // Set request for checker API
        req.body.api = 'testApiChecker';
        req.body.type = constant.WORKFLOW.CHECKER;
        req.info.user.roles = ['CHECKER_ROLE'];
        
        await enquiryAPI(req, res);
        
        // Verify correct checker API was called
        expect(WFFlow.testApiChecker.calledOnce).to.be.true;
        expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should handle exceptions and return serverError', async () => {
        // Force an exception
        sandbox.stub(WFFlow, 'findOne').throws(new Error('Test error'));
        
        await enquiryAPI(req, res);
        
        // Verify error logging
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal('enquiryAPI');
        
        // Verify response
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});