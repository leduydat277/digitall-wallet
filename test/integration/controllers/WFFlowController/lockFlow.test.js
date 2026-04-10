const { expect } = require('chai');
const sinon = require('sinon');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');
const { lockFlow } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.lockFlow', () => {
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
        
        // Create a test flow for locking
        const testFlow = {
            code: CODE,
            name: 'Test Flow to Lock',
            desc: 'Test flow description for locking',
            type: constant.WORKFLOW.SINGLE_TYPE,
            fields: [{
                fieldName: 'testField',
                fieldFormat: 'STRING',
                status: 1
            }],
            action: {
                type: 'API_CALL'
            },
            status: constant.STATUS.PENDING
        };
        
        // Insert the flow into the database
        const result = await wfflowCollection.insertOne(testFlow);
        flowId = result.insertedId.toString();
        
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
            serverError: sandbox.stub().returns({ error: 'Server error' })
        };
        
        // Stub log methods to prevent console output during tests
        sandbox.stub(log, 'logFile');
    });
    
    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore();
        
        // Clean up the test flow from the database
        try {
            if (flowId) {
                await wfflowCollection.deleteOne({ _id: new ObjectId(flowId) });
                flowId = null;
            }
        } catch (err) {
            console.error('Error cleaning up test flow:', err);
        }
    });

    it('should successfully lock a flow when valid flowId is provided', async () => {
        // Call the controller method
        await lockFlow(req, res);
        
        // Verify the response
        expect(res.ok.calledOnce).to.be.true;
        
        // Check that the flow was actually updated in the database
        const updatedFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(updatedFlow).to.exist;
        expect(updatedFlow.status).to.equal(constant.STATUS.LOCKED);
    });

    it('should return invalidParams when flowId is missing', async () => {
        // Remove flowId from request
        delete req.body.flowId;
        
        // Call the controller method
        await lockFlow(req, res);
        
        // Verify response
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Check that the flow was not updated in the database
        const unchangedFlow = await wfflowCollection.findOne({ _id: new ObjectId(flowId) });
        expect(unchangedFlow.status).to.equal(constant.STATUS.PENDING);
    });

    it('should handle database errors gracefully', async () => {
        // Force a database error
        sandbox.stub(WFFlow, 'updateOne').throws(new Error('Database error'));
        
        // Call the controller method
        await lockFlow(req, res);
        
        // Verify error handling
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' lockFlow');
        
        // Verify response
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});