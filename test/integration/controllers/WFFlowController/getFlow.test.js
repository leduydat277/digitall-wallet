const sinon = require('sinon');
const { expect } = require('chai');
const ObjectId = require('mongodb').ObjectID;
const { getFlow } = require('../../../../api/controllers/WFFlowController');

describe('WFFlowController.getFlow', () => {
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
                code: 'FLOW_TEST_1', 
                name: 'Test Flow 1', 
                desc: 'Description for test flow 1', 
                type: 'TYPE1', 
                icon: 'icon1', 
                status: 1,
                extraField: 'should not be returned'
            },
            { 
                code: 'FLOW_TEST_2', 
                name: 'Test Flow 2', 
                desc: 'Description for test flow 2', 
                type: 'TYPE2', 
                icon: 'icon2', 
                status: 1,
                extraField: 'should not be returned'
            },
            { 
                code: 'SEARCHABLE_FLOW', 
                name: 'Search This Flow', 
                desc: 'This flow should be found by search', 
                type: 'TYPE3', 
                icon: 'icon3', 
                status: 1,
                extraField: 'should not be returned'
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
    
    it('should return all flows with only the selected fields', async () => {
        // Call the controller method
        await getFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that we received all test flows
        expect(responseData.length).to.be.at.least(3); // At least our 3 test flows
        
        // Check that the returned flows have the correct fields
        const expectedFields = ['id', 'code', 'name', 'desc', 'type', 'icon', 'status'];
        
        // Find one of our test flows in the response
        const testFlow = responseData.find(flow => flow.code === 'FLOW_TEST_1');
        expect(testFlow).to.exist;
        
        // Verify it has all the expected fields
        expectedFields.forEach(field => {
            expect(testFlow).to.have.property(field);
        });
        
        // Verify it does not have fields that weren't selected
        expect(testFlow).not.to.have.property('extraField');
        expect(testFlow).not.to.have.property('_id');
    });
    
    it('should filter flows based on search parameter for name', async () => {
        // Set search parameter in request
        req.body.search = 'Search This';
        
        // Call the controller method
        await getFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that we only received the matching flow
        expect(responseData.length).to.be.greaterThan(0);
        expect(responseData[0].code).to.equal('SEARCHABLE_FLOW');
        expect(responseData[0].name).to.equal('Search This Flow');
    });
    
    it('should filter flows based on search parameter for code', async () => {
        // Set search parameter in request
        req.body.search = 'SEARCHABLE';
        
        // Call the controller method
        await getFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that we only received the matching flow
        expect(responseData.length).to.be.greaterThan(0);
        expect(responseData[0].code).to.equal('SEARCHABLE_FLOW');
    });
    
    it('should return empty array when no flows match search criteria', async () => {
        // Set search parameter in request to something that won't match
        req.body.search = 'NO_MATCH_WILL_BE_FOUND';
        
        // Call the controller method
        await getFlow(req, res);
        
        // Verify res.ok was called
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the data returned
        const responseData = res.ok.firstCall.args[0].data;
        
        // Check that we received an empty array
        expect(responseData).to.be.an('array').that.is.empty;
    });
    
    it('should handle errors and call serverError', async () => {
        // Create a stub for collection.find that throws an error
        const findStub = sandbox.stub(WFFlow, 'getDatastore');
        findStub.throws(new Error('Test database error'));
        
        // Call the controller method
        await getFlow(req, res);
        
        // Verify error was logged
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' getFlow');
        
        // Verify serverError was called
        expect(res.serverError.calledOnce).to.be.true;
    });
});