const sinon = require('sinon');
const { expect } = require('chai');
const ObjectId = require('mongodb').ObjectID;
const { detailFlow } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.detailFlow', () => {
    let wfflowCollection;
    let req;
    let res;
    let flowIds = [];
    let sandbox;
    
    before(async function() {
        // Get reference to the WFFlow collection
        wfflowCollection = WFFlow.getDatastore().manager.collection(WFFlow.tableName);
        
        // Insert test flows
        const testFlows = [
            { 
                code: 'FLOW_DETAIL_1', 
                name: 'Detail Flow Test 1', 
                desc: 'Description for detail flow test 1', 
                type: 'TYPE1', 
                icon: 'icon1', 
                status: 1,
                fields: [{ fieldName: 'testField1', fieldFormat: 'string' }],
                validations: [{ validateFunc: 'isRequired', validateFields: ['testField1'] }]
            },
            { 
                code: 'FLOW_DETAIL_2', 
                name: 'Detail Flow Test 2', 
                desc: 'Description for detail flow test 2', 
                type: 'TYPE2', 
                icon: 'icon2', 
                status: 1,
                fields: [{ fieldName: 'testField2', fieldFormat: 'number' }],
                validations: [{ validateFunc: 'isNumeric', validateFields: ['testField2'] }]
            }
        ];
        
        // Insert the test flows and capture their IDs
        const insertResult = await wfflowCollection.insertMany(testFlows);
        flowIds = Object.values(insertResult.insertedIds).map(id => id.toString());
    });
    
    after(async function() {
        // Clean up inserted test data
        if (flowIds.length > 0) {
            const objectIds = flowIds.map(id => new ObjectId(id));
            await wfflowCollection.deleteMany({ _id: { $in: objectIds } });
        }
    });
    
    beforeEach(() => {
        // Create a sandbox for sinon stubs
        sandbox = sinon.createSandbox();
        
        // Create mock request and response objects for each test
        req = {
            body: {}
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
    
    it('should return a flow when valid ID is provided', async () => {
        // Setup the request with a valid flow ID
        req.body = { id: flowIds[0] };
        
        // Call the controller method
        await detailFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Verify the response contains the correct flow data
        expect(responseData).to.exist;
        expect(responseData.code).to.equal('FLOW_DETAIL_1');
        expect(responseData.name).to.equal('Detail Flow Test 1');
        expect(responseData.desc).to.equal('Description for detail flow test 1');
    });
    
    it('should return invalidParams when ID is not provided', async () => {
        // Setup request with missing ID
        req.body = {};
        
        // Call the controller method
        await detailFlow(req, res);
        
        // Verify invalidParams was called
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return null data when flow with ID does not exist', async () => {
        // Setup request with non-existent ID
        req.body = { id: new ObjectId().toString() };
        
        // Call the controller method
        await detailFlow(req, res);
        
        // Verify res.ok was called with null data
        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.firstCall.args[0].data;
        expect(responseData).to.not.exist;
    });
    
    it('should handle database errors and call serverError', async () => {
        // Setup request with valid ID
        req.body = { id: flowIds[0] };
        
        // Create a stub for WFFlow.findOne that throws an error
        const findOneStub = sandbox.stub(WFFlow, 'findOne');
        findOneStub.throws(new Error('Test database error'));
        
        // Call the controller method
        await detailFlow(req, res);
        
        // Verify error was logged
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal('detailFlow');
        
        // Verify serverError was called
        expect(res.serverError.calledOnce).to.be.true;
    });
});