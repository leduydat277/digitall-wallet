const { expect } = require('chai');
const sinon = require('sinon');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');
const { createFlow } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.createFlow', () => {
    let wfflowCollection;
    let req;
    let res;
    let flowId;
    let sandbox;

    const CODE = `UNIT_TEST_FLOW_CODE_${moment().format('YYYYMMDDHHmmss')}`;

    before(async function() {
        // Get reference to the WFFlow collection
        wfflowCollection = WFFlow.getDatastore().manager.collection(WFFlow.tableName);
    });
    
    beforeEach(() => {
        // Initialize sinon sandbox for stubbing and mocking
        sandbox = sinon.createSandbox();
        
        // Initialize mock request object
        req = {
            body: {
                name: 'Test Flow',
                desc: 'Test Flow Description',
                fields: JSON.stringify([
                    {
                        fieldName: 'field1',
                        fieldFormat: 'STRING',
                        status: true
                    },
                    {
                        fieldName: 'field2',
                        fieldFormat: 'NUMBER',
                        status: false
                    }
                ]),
                type: 'single',
                action: {
                    type: 'API_CALL'
                }
            },
            info: {
                user: {
                    id: 'user123',
                    name: 'Test User',
                    code: 'TEST_USER',
                    phone: '1234567890',
                    roles: ['ADMIN']
                },
                client: {
                    code: 'TEST_CLIENT'
                }
            }
        };
        
        // Initialize mock response object
        res = {
            ok: sandbox.stub().returns({ data: {} }),
            invalidParams: sandbox.stub().returns({ error: 'Invalid parameters' }),
            serverError: sandbox.stub().returns({ error: 'Server error' }),
            error: sandbox.stub().returns({ error: 'Custom error' })
        };
        
        // Stub common methods
        sandbox.stub(common, 'checkEnum').resolves(1);
        sandbox.stub(common, 'createDigitsCode').returns(CODE);
        
        // Stub log methods to prevent console output during tests
        sandbox.stub(log, 'logFile');
        sandbox.stub(sails, 'log');
    });
    
    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore()

        try {
            // Clean up all test flow documents created during tests
            if (flowId) {
                await wfflowCollection.deleteOne({ _id: new ObjectId(flowId) })
                flowId = null
            } else {
                await wfflowCollection.deleteMany({ code: CODE })
            }
        } catch (err) {
            console.error('Error cleaning up test flows:', err)
        }
    })

    it('should successfully create a flow with valid parameters', async () => {
        // Add optional fields to the request
        req.body.icon = 'test-icon';
        req.body.validations = JSON.stringify([{
            validateFunc: 'testValidation',
            validateFields: ['field1'],
            errorCode: '1001',
            errorMsg: 'Test validation error',
            order: 1
        }]);
        req.body.fieldBuilder = JSON.stringify([{
            name: 'builderField1',
            order: 1,
            rule: 'fixed',
            datatype: 'string',
            source: 'test-source'
        }]);
        req.body.formBuilder = {
            MAKER: {
                api: ['testApi'],
                params: JSON.stringify({ param1: 'value1' })
            }
        };
        
        // Call the controller method
        await createFlow(req, res);
    
        // Verify response
        expect(res.ok.calledOnce).to.be.true;

        const response = res?.ok?.firstCall?.args?.[0];
        expect(response).to.have.property('data');
        expect(response.data).to.have.property('id');
        flowId = response.data.id;
        const createdFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(createdFlow).to.exist;
        expect(createdFlow).to.have.property('name', 'Test Flow');
        expect(createdFlow).to.have.property('desc', 'Test Flow Description');
        expect(createdFlow).to.have.property('code', CODE);
        expect(createdFlow).to.have.property('status', constant.STATUS.PENDING);
        expect(createdFlow).to.have.property('fieldBuilder').that.is.an('array');
        expect(createdFlow).to.have.property('createdBy');
        expect(createdFlow.createdBy).to.have.property('id', 'user123');
        expect(createdFlow.createdBy).to.have.property('name', 'Test User');
        expect(createdFlow.createdBy).to.have.property('roles').that.includes('ADMIN');
    
    });
    
    it('should use provided code instead of generating one', async () => {
        // Add a custom code to request
        req.body.code = CODE;
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        const response = res?.ok?.firstCall?.args?.[0];
        expect(response).to.have.property('data');
        expect(response.data).to.have.property('id');
        flowId = response.data.id;
        const createdFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(createdFlow).to.exist;
        expect(createdFlow).to.have.property('code', CODE);

        // Verify createDigitsCode wasn't called
        expect(common.createDigitsCode.called).to.be.false;
    });
    
    it('should return invalidParams when name is missing', async () => {
        // Remove required name field
        delete req.body.name;
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when desc is missing', async () => {
        // Remove required desc field
        delete req.body.desc;
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when fields are missing', async () => {
        // Remove required fields
        delete req.body.fields;
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when action is missing', async () => {
        // Remove required action
        delete req.body.action;
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when action.type is missing', async () => {
        // Set action without type
        req.body.action = {};
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when status is invalid', async () => {
        // Set invalid status
        req.body.status = 'INVALID_STATUS';
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when fields array is empty', async () => {
        // Set empty fields array
        req.body.fields = JSON.stringify([]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when field has missing required properties', async () => {
        // Set invalid field (missing fieldFormat)
        req.body.fields = JSON.stringify([{
            fieldName: 'field1'
            // Missing fieldFormat
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when field format validation fails', async () => {
        // Make checkEnum fail
        common.checkEnum.resolves(-1);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should handle validations properly', async () => {
        // Add validations to the request
        req.body.validations = JSON.stringify([{
            validateFunc: 'testValidation',
            validateFields: ['field1'],
            errorCode: '1001',
            errorMsg: 'Test validation error',
            order: 1
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
    
        const response = res?.ok?.firstCall?.args?.[0];
        expect(response).to.have.property('data');
        expect(response.data).to.have.property('id');
        flowId = response.data.id;
        const createdFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(createdFlow).to.exist;
        expect(createdFlow).to.have.property('validations');
        expect(createdFlow.validations).to.be.an('array');
        expect(createdFlow.validations[0]).to.have.property('validateFunc', 'testValidation');
    });
    
    it('should return invalidParams when validations is not a valid JSON string', async () => {
        // Set invalid validations (not a JSON string)
        req.body.validations = 'invalidValidations';

        // Call the controller method
        await createFlow(req, res);

        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return invalidParams when fields is not a valid JSON string', async () => {
        // Set invalid fields (not a JSON string)
        req.body.fields = 'invalidFields';

        // Call the controller method
        await createFlow(req, res);

        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return invalidParams when validations have missing required properties', async () => {
        // Set invalid validations (missing validateFields)
        req.body.validations = JSON.stringify([{
            validateFunc: 'testValidation',
            // Missing validateFields
            errorCode: '1001',
            errorMsg: 'Test validation error',
            order: 1
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when validations have duplicate orders', async () => {
        // Set validations with duplicate orders
        req.body.validations = JSON.stringify([
            {
                validateFunc: 'validation1',
                validateFields: ['field1'],
                errorCode: '1001',
                errorMsg: 'Test validation error 1',
                order: 1
            },
            {
                validateFunc: 'validation2',
                validateFields: ['field2'],
                errorCode: '1002',
                errorMsg: 'Test validation error 2',
                order: 1  // Same order as first validation
            }
        ]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should handle fieldBuilder properly', async () => {
        // Add fieldBuilder to the request
        req.body.fieldBuilder = JSON.stringify([{
            name: 'builderField1',
            order: 1,
            rule: 'fixed',
            datatype: 'string',
            source: 'test-source'
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data');
        expect(response.data).to.have.property('id');
        flowId = response.data.id;
        const createdFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(createdFlow).to.exist;
        expect(createdFlow).to.have.property('fieldBuilder');
        expect(createdFlow.fieldBuilder).to.be.an('array');
        expect(createdFlow.fieldBuilder[0]).to.have.property('name', 'builderField1');
        expect(createdFlow.fieldBuilder[0]).to.have.property('rule', 'fixed');
        expect(createdFlow.fieldBuilder[0]).to.have.property('source', 'test-source');
    });

    it('should return invalidParams when fieldBuilder is not a valid JSON string', async () => {
        // Set invalid fieldBuilder (not a JSON string)
        req.body.fieldBuilder = 'invalidFieldBuilder';

        // Call the controller method
        await createFlow(req, res);

        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when fieldBuilder has missing required properties', async () => {
        // Set invalid fieldBuilder (missing rule)
        req.body.fieldBuilder = JSON.stringify([{
            name: 'builderField1',
            order: 1,
            // Missing rule
            datatype: 'string'
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when using query rule without query property', async () => {
        // Set invalid fieldBuilder for query rule
        req.body.fieldBuilder = JSON.stringify([{
            name: 'builderField1',
            order: 1,
            rule: 'query',
            datatype: 'string'
            // Missing query
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when using fixed rule without source property', async () => {
        // Set invalid fieldBuilder for fixed rule
        req.body.fieldBuilder = JSON.stringify([{
            name: 'builderField1',
            order: 1,
            rule: 'fixed',
            datatype: 'string'
            // Missing source
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when using mapping rule without variable property', async () => {
        // Set invalid fieldBuilder for mapping rule
        req.body.fieldBuilder = JSON.stringify([{
            name: 'builderField1',
            order: 1,
            rule: 'mapping',
            datatype: 'string',
            source: 'test-source'
            // Missing variable
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return invalidParams when errorCode is NaN', async () => {
        // Set invalid fieldBuilder for mapping rule
        req.body.fieldBuilder = JSON.stringify([{
            name: 'builderField1',
            order: 1,
            rule: 'mapping',
            datatype: 'string',
            source: 'test-source',
            variable: 'test-variable',
            // errorCode is NaN
            errorCode: 'NaN'
        }]);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return error when flow code already exists', async () => {
        // Stub WFFlow.find to return existing flow with the same code
        const existingFlow = { id: 'existingFlow', code: CODE };
        sandbox.stub(WFFlow, 'find').returns({
            limit: sandbox.stub().resolves([existingFlow])
        })
        
        // Stub respCode.get for error code
        const errorObj = { code: 'ERR_CODE_EXISTED', message: 'Code already exists' };
        sandbox.stub(respCode, 'get').returns(errorObj);
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(respCode.get.calledOnce).to.be.true;
        expect(respCode.get.firstCall.args[1]).to.equal(respCode.ERR_CODE_EXISTED);
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should set status to ACTIVE when provided', async () => {
        // Set ACTIVE status
        req.body.status = constant.STATUS.ACTIVE;
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        const response = res?.ok?.firstCall?.args?.[0];
        expect(response).to.have.property('data');
        expect(response.data).to.have.property('id');
        flowId = response.data.id;
        const createdFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(createdFlow).to.exist;
        expect(createdFlow).to.have.property('status', constant.STATUS.ACTIVE);
        
    });
    
    it('should handle server errors', async () => {
        // Make WFFlow.find throw an error
        sandbox.stub(WFFlow, 'find').throws(new Error('Database error'));
        
        // Call the controller method
        await createFlow(req, res);
        
        // Verify error handling
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' createFlow');
        
        // Verify response
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});