const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { listAllBiller } = require('../../../../api/controllers/BillerController');

// filepath: test/integration/controllers/BillerController/listAllBiller.test.js

describe('BillerController.listAllBiller', function() {
    let req, res, sandbox;
    let billerCollection, createdBillerIds = [];

    // Set up global test environment
    before(async function() {
        // Get reference to collections for direct DB operations
        billerCollection = Biller.getDatastore().manager.collection(Biller.tableName);
    });

    beforeEach(async function() {
        sandbox = sinon.createSandbox();
        
        // Set up response object with mocked methods
        res = {
            ok: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Empty request as function doesn't use any request parameters
        req = {};
        
        // Insert test billers for testing
        const testBillers = [
            {
                billerCode: 'TEST_BILLER_1',
                name: 'Test Biller 1',
                phone: '123456789',
                type: 'utility',
                endPointUrl: 'https://api.testbiller1.com',
                requestParams: '{}',
                status: constant.STATUS.ACTIVE,
                settlement: 'prepaid'
            },
            {
                billerCode: 'TEST_BILLER_2',
                name: 'Test Biller 2',
                phone: '987654321',
                type: 'telecom',
                endPointUrl: 'https://api.testbiller2.com',
                requestParams: '{}',
                status: constant.STATUS.ACTIVE,
                settlement: 'postpaid'
            }
        ];
        
        // Insert test data
        for (const biller of testBillers) {
            const result = await billerCollection.insertOne(biller);
            createdBillerIds.push(result.insertedId.toString());
        }
    });

    afterEach(async function() {
        // Clean up any test data created during the test
        if (createdBillerIds.length > 0) {
            await billerCollection.deleteMany({ 
                _id: { $in: createdBillerIds.map(id => new ObjectID(id)) }
            });
            createdBillerIds = [];
        }
        
        sandbox.restore();
    });

    it('should return all billers as lsBilles via res.ok', async function() {
        // Call the controller method
        await listAllBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the response data
        const responseData = res.ok.firstCall.args[0];
        
        // Verify the structure
        expect(responseData).to.have.property('data').that.is.an('array');
    });

    it('should handle server errors gracefully', async function() {
        // Make Biller.find throw an error
        sandbox.stub(Biller, 'find').callsFake(() => {
            return Promise.reject(new Error('Database error'));
        });
        
        // Call the controller method
        await listAllBiller(req, res);
        
        // Verify serverError was called with error message
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.equal({ message: 'Database error' });
        expect(res.ok.called).to.be.false;
    });
});