const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { findBillerByType } = require('../../../../api/controllers/BillerController');

// filepath: test/integration/controllers/BillerController/findBillerByType.test.js

describe('BillerController.findBillerByType', () => {
    let req, res, sandbox, billerCollection, createdBillerIds = [];
    let utilityBillerId, telecomBillerId;

    // Set up global test environment
    before(async () => {
        // Get reference to collections for direct DB operations
        billerCollection = Biller.getDatastore().manager.collection(Biller.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Mock utility functions but preserve DB operations
        sandbox.stub(log, 'logFile').returns();
        
        // Insert test billers with different types
        const utilityBiller = {
            billerCode: 'TEST_UTILITY',
            name: 'Test Utility Biller',
            phone: '123456789',
            type: 'utility',
            endPointUrl: 'https://api.testbiller.com',
            requestParams: '{}',
            status: constant.STATUS.ACTIVE,
            settlement: 'prepaid'
        };
        
        const telecomBiller = {
            billerCode: 'TEST_TELECOM',
            name: 'Test Telecom Biller',
            phone: '987654321',
            type: 'telecom',
            endPointUrl: 'https://api.telecombiller.com',
            requestParams: '{}',
            status: constant.STATUS.ACTIVE,
            settlement: 'prepaid'
        };
        
        // Insert test data
        const result1 = await billerCollection.insertOne(utilityBiller);
        const result2 = await billerCollection.insertOne(telecomBiller);
        
        utilityBillerId = result1.insertedId.toString();
        telecomBillerId = result2.insertedId.toString();
        
        createdBillerIds.push(utilityBillerId);
        createdBillerIds.push(telecomBillerId);
        
        // Set up response object with mocked methods
        res = {
            ok: sandbox.stub().returns({}),
            badRequest: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Default request with billerType
        req = {
            body: {
                billerType: 'utility'
            }
        };
    });

    afterEach(async () => {
        // Clean up any test data created during the test
        if (createdBillerIds.length > 0) {
            await billerCollection.deleteMany({ 
                _id: { $in: createdBillerIds.map(id => new ObjectID(id)) }
            });
            createdBillerIds = [];
        }
        
        sandbox.restore();
    });

    it('should correctly build options and return matching billers', async () => {
        // Call the controller method
        findBillerByType(req, res);
        
        // Allow time for promise to resolve
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.firstCall.args[0];
        expect(responseData).to.have.property('data').that.is.an('array');
        
        // Verify that results contain only utility billers
        const results = responseData.data;
        results.forEach(biller => {
            expect(biller.type).to.include('utility');
        });
    });

    it('should return badRequest when billerType is not provided', async () => {
        // Remove billerType from request
        req.body = {};
        
        // Call the controller method
        findBillerByType(req, res);
        
        // Verify badRequest was called
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle server errors gracefully', async () => {
        // Make Biller.find throw an error
        sandbox.stub(Biller, 'find').callsFake(() => {
            return Promise.reject(new Error('Database error'));
        });
        
        // Call the controller method
        findBillerByType(req, res);
        
        // Allow time for promise rejection to be handled
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Verify serverError was called with error message
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.equal({ message: 'Database error' });
        expect(res.ok.called).to.be.false;
        
        // Verify log was called
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('BillerContrlller');
        expect(log.logFile.firstCall.args[1]).to.equal('findBillerByType');
    });
});