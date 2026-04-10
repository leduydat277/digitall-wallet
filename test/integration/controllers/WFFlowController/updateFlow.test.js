const { expect } = require('chai');
const sinon = require('sinon');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');
const { updateFlow } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.updateFlow', () => {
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
    
    beforeEach(async () => {
        // Initialize sinon sandbox for stubbing and mocking (non-DB operations)
        sandbox = sinon.createSandbox();
        
        // Insert a test flow to update
        const testFlow = {
            code: CODE,
            name: 'Original Flow Name',
            desc: 'Original Flow Description',
            type: constant.WORKFLOW.SINGLE_TYPE,
            fields: [{
                fieldName: 'originalField',
                fieldFormat: 'STRING',
                status: 1
            }],
            action: {
                type: 'API_CALL'
            },
            status: constant.STATUS.PENDING
        };
        
        // Actually insert the flow into the database
        const result = await wfflowCollection.insertOne(testFlow);
        flowId = result.insertedId.toString();
        
        // Initialize mock request object with our test flow ID
        req = {
            body: {
                id: flowId,
                name: 'Updated Flow Name',
                desc: 'Updated Flow Description',
                type: constant.WORKFLOW.SINGLE_TYPE,
                fields: JSON.stringify([
                    {
                        fieldName: 'updatedField1',
                        fieldFormat: 'STRING',
                        status: true
                    },
                    {
                        fieldName: 'updatedField2',
                        fieldFormat: 'NUMBER',
                        status: false
                    }
                ]),
                action: {
                    type: 'UPDATED_API_CALL'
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
            error: sandbox.stub().returns({ error: 'Custom error' }),
            badRequest: sandbox.stub().returns({ error: 'Bad request' })
        };
        
        // Stub non-DB methods
        sandbox.stub(common, 'checkEnum').resolves(1);
        
        // Stub log methods to prevent console output during tests
        sandbox.stub(log, 'logFile');
        sandbox.stub(sails, 'log');
    });
    
    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore();
        
        // Clean up the test flow from the database
        try {
            if (flowId) {
                await wfflowCollection.deleteOne({ _id: new ObjectId(flowId) });
                flowId = null;
            } else {
                await wfflowCollection.deleteMany({ code: CODE });
            }
        } catch (err) {
            console.error('Error cleaning up test flows:', err);
        }
    });

    it('should successfully update a flow with valid parameters', async () => {
        // Add optional fields to the request
        req.body.icon = 'updated-icon';
        req.body.validations = JSON.stringify([{
            validateFunc: 'updatedValidation',
            validateFields: ['updatedField1'],
            errorCode: '2001',
            errorMsg: 'Updated validation error',
            order: 1
        }]);
        req.body.fieldBuilder = JSON.stringify([{
            name: 'updatedBuilderField',
            order: 1,
            rule: 'fixed',
            datatype: 'string',
            source: 'updated-source'
        }]);
        req.body.formBuilder = {
            MAKER: {
                api: ['updatedApi'],
                params: JSON.stringify({ param1: 'updatedValue' })
            }
        };
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the flow was actually updated in the database
        const updatedFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(updatedFlow).to.exist;
        expect(updatedFlow).to.have.property('name', 'Updated Flow Name');
        expect(updatedFlow).to.have.property('desc', 'Updated Flow Description');
        expect(updatedFlow).to.have.property('action');
        expect(updatedFlow.action).to.have.property('type', 'UPDATED_API_CALL');
        expect(updatedFlow).to.have.property('fields').that.is.an('array');
        expect(updatedFlow.fields.length).to.equal(2);
        expect(updatedFlow.fields[0]).to.have.property('fieldName', 'updatedField1');
        expect(updatedFlow.fields[1]).to.have.property('fieldName', 'updatedField2');
        expect(updatedFlow).to.have.property('icon', 'updated-icon');
        expect(updatedFlow).to.have.property('validations').that.is.an('array');
        expect(updatedFlow).to.have.property('fieldBuilder').that.is.an('array');
        expect(updatedFlow).to.have.property('updatedBy');
        expect(updatedFlow.updatedBy).to.have.property('id', 'user123');
        expect(updatedFlow.updatedBy).to.have.property('name', 'Test User');
    });
    
    it('should return invalidParams when id is missing', async () => {
        // Remove required id field
        delete req.body.id;
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify the database wasn't changed
        const unchangedFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(unchangedFlow).to.have.property('name', 'Original Flow Name');
    });
    
    it('should return invalidParams when name is missing', async () => {
        // Remove required name field
        delete req.body.name;
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when desc is missing', async () => {
        // Remove required desc field
        delete req.body.desc;
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when fields are missing', async () => {
        // Remove required fields
        delete req.body.fields;
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when action is missing', async () => {
        // Remove required action
        delete req.body.action;
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when action.type is missing', async () => {
        // Set action without type
        req.body.action = {};
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when type is missing', async () => {
        // Remove type field
        delete req.body.type;
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when type is invalid', async () => {
        // Set invalid type
        req.body.type = 'INVALID_TYPE';
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when status is invalid', async () => {
        // Set invalid status
        req.body.status = 'INVALID_STATUS';
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest when fields array is empty', async () => {
        // Set empty fields array
        req.body.fields = JSON.stringify([]);
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when field has missing required properties', async () => {
        // Set invalid field (missing fieldFormat)
        req.body.fields = JSON.stringify([{
            fieldName: 'field1'
            // Missing fieldFormat
        }]);
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when field format validation fails', async () => {
        // Make checkEnum fail
        common.checkEnum.resolves(-1);
        
        // Call the controller method
        await updateFlow(req, res);
        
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
        await updateFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the validations were saved to the database
        const updatedFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(updatedFlow).to.exist;
        expect(updatedFlow).to.have.property('validations');
        expect(updatedFlow.validations).to.be.an('array');
        expect(updatedFlow.validations[0]).to.have.property('validateFunc', 'testValidation');
    });
    
    it('should return invalidParams when validations is not a valid JSON string', async () => {
        // Set invalid validations (not a JSON string)
        req.body.validations = 'invalidValidations';

        // Call the controller method
        await updateFlow(req, res);

        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return invalidParams when fields is not a valid JSON string', async () => {
        // Set invalid fields (not a JSON string)
        req.body.fields = 'invalidFields';

        // Call the controller method
        await updateFlow(req, res);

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
        await updateFlow(req, res);
        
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
        await updateFlow(req, res);
        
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
        await updateFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the fieldBuilder was saved to the database
        const updatedFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(updatedFlow).to.exist;
        expect(updatedFlow).to.have.property('fieldBuilder');
        expect(updatedFlow.fieldBuilder).to.be.an('array');
        expect(updatedFlow.fieldBuilder[0]).to.have.property('name', 'builderField1');
        expect(updatedFlow.fieldBuilder[0]).to.have.property('rule', 'fixed');
        expect(updatedFlow.fieldBuilder[0]).to.have.property('source', 'test-source');
    });

    it('should return invalidParams when fieldBuilder is not a valid JSON string', async () => {
        // Set invalid fieldBuilder (not a JSON string)
        req.body.fieldBuilder = 'invalidFieldBuilder';

        // Call the controller method
        await updateFlow(req, res);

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
        await updateFlow(req, res);
        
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
        await updateFlow(req, res);
        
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
        await updateFlow(req, res);
        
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
        await updateFlow(req, res);
        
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
        await updateFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should set status when provided', async () => {
        // Set status
        req.body.status = constant.STATUS.ACTIVE;
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the status was updated in the database
        const updatedFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(updatedFlow).to.exist;
        expect(updatedFlow).to.have.property('status', constant.STATUS.ACTIVE);
    });
    
    it('should handle server errors', async () => {
        // Make the update operation fail
        sandbox.stub(WFFlow, 'update').throws('Test error');
        
        // Call the controller method
        await updateFlow(req, res);
        
        // Verify error handling
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' updateFlow');
        
        // Verify response
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});