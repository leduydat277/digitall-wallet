const { expect } = require('chai');
const sinon = require('sinon');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');
const { deleteFlow } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.deleteFlow', () => {
    let wfflowCollection;
    let wfflowConfigCollection;
    let req;
    let res;
    let flowId;
    let configId;
    let sandbox;

    const CODE = `UNIT_TEST_FLOW_CODE_${moment().format('YYYYMMDDHHmmss')}`;

    before(async function() {
        // Get references to the collections
        wfflowCollection = WFFlow.getDatastore().manager.collection(WFFlow.tableName);
        wfflowConfigCollection = WFFlowConfig.getDatastore().manager.collection(WFFlowConfig.tableName);
    });
    
    beforeEach(async () => {
        // Initialize sinon sandbox for stubbing and mocking (non-DB operations)
        sandbox = sinon.createSandbox();
        
        // Insert a test flow to delete
        const testFlow = {
            code: CODE,
            name: 'Test Flow to Delete',
            desc: 'Test flow description',
            type: constant.WORKFLOW.SINGLE_TYPE,
            fields: [{
                fieldName: 'testField',
                fieldFormat: 'STRING',
                status: 1
            }],
            action: {
                type: 'API_CALL'
            },
            // Note: we'll test different status values in different tests
            status: constant.STATUS.PENDING
        };
        
        // Actually insert the flow into the database
        const result = await wfflowCollection.insertOne(testFlow);
        flowId = result.insertedId.toString();
        
        // Create a test config for the flow
        const testConfig = {
            flowId: flowId,
            authentication: { type: 'basic' },
            checker: { code: 'CHECKER_ROLE' },
            maker: { code: 'MAKER_ROLE' }
        };
        
        // Insert the config into the database
        const configResult = await wfflowConfigCollection.insertOne(testConfig);
        configId = configResult.insertedId.toString();
        
        // Initialize mock request object with our test flow ID
        req = {
            body: {
                flowId: flowId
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
        
        // Stub respCode.get for error responses
        sandbox.stub(respCode, 'get').returns({ 
            code: 'ERR_CAN_NOT_DELETE_WORKFLOW', 
            message: 'Cannot delete active workflow'
        });
        
        // Stub log methods to prevent console output during tests
        sandbox.stub(log, 'logFile');
        sandbox.stub(sails, 'log');
    });
    
    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore();
        
        // Clean up the test flow and config from the database
        try {
            if (flowId) {
                await wfflowCollection.deleteOne({ _id: new ObjectId(flowId) });
                flowId = null;
            }
            
            if (configId) {
                await wfflowConfigCollection.deleteOne({ _id: new ObjectId(configId) });
                configId = null;
            }
            
            // Clean up any other test flows with our test code
            await wfflowCollection.deleteMany({ code: CODE });
        } catch (err) {
            console.error('Error cleaning up test data:', err);
        }
    });

    it('should successfully delete a pending flow and its config', async () => {
        // Set the flow status explicitly to PENDING to test deletion
        await wfflowCollection.updateOne(
            { _id: new ObjectId(flowId) }, 
            { $set: { status: constant.STATUS.PENDING } }
        );
        
        // Call the controller method
        await deleteFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the flow was actually deleted from the database
        const flowExists = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(flowExists).to.be.null;
        
        // Verify the config was also deleted
        const configExists = await wfflowConfigCollection.findOne({ flowId: flowId });
        expect(configExists).to.be.null;
    });
    
    it('should mark non-pending flow as deleted instead of physically deleting it', async () => {
        // Set the flow status to something other than PENDING or ACTIVE
        await wfflowCollection.updateOne(
            { _id: new ObjectId(flowId) }, 
            { $set: { status: constant.STATUS.LOCKED } }
        );
        
        // Call the controller method
        await deleteFlow(req, res);
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the flow was not actually deleted from the database
				const flowExists = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
				expect(flowExists).to.exist;
				expect(flowExists.status).to.equal(constant.STATUS.DELETED)
    });
    
    it('should return invalidParams when flowId is missing', async () => {
        // Remove flowId from request
        delete req.body.flowId;
        
        // Call the controller method
        await deleteFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when flow does not exist', async () => {
        // Set a non-existent flowId
        req.body.flowId = new ObjectId().toString();
        
        // Call the controller method
        await deleteFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return error when trying to delete an active flow', async () => {
        // Set the flow to active status
        await wfflowCollection.updateOne(
            { _id: new ObjectId(flowId) }, 
            { $set: { status: constant.STATUS.ACTIVE } }
        );
        
        // Call the controller method
        await deleteFlow(req, res);
        
        // Verify response
        expect(res.error.calledOnce).to.be.true;
        expect(respCode.get.calledOnce).to.be.true;
        expect(respCode.get.firstCall.args[1]).to.equal(respCode.ERR_CAN_NOT_DELETE_WORKFLOW);
        expect(res.ok.called).to.be.false;
    });
    
    it('should handle server errors', async () => {
        // Make WFFlow.findOne throw an error
        sandbox.stub(WFFlow, 'findOne').throws(new Error('Database error'));
        
        // Call the controller method
        await deleteFlow(req, res);
        
        // Verify error handling
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' deleteFlow');
        
        // Verify response
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});