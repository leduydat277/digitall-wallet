const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { getListBiller } = require('../../../../api/controllers/BillerController');

// filepath: test/integration/controllers/BillerController/getListBiller.test.js

describe('BillerController.getListBiller', function() {
    let req, res, sandbox;
    let billerCollection, pocketCollection;
    let createdBillerIds = [], createdPocketIds = [];
    let testBillers = [];

    // Set up global test environment
    before(async function() {
        // Get reference to collections for direct DB operations
        billerCollection = Biller.getDatastore().manager.collection(Biller.tableName);
        pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName);
    });

    beforeEach(async function() {
        sandbox = sinon.createSandbox();
        
        // Set up response object with mocked methods
        res = {
            ok: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Set up empty request as function doesn't use request parameters
        req = {};
        
        // Create test billers
        testBillers = [
            {
                billerCode: 'TEST_BILLER_1',
                name: 'Test Biller 1',
                phone: '123456789',
                type: 'utility',
                status: constant.STATUS.ACTIVE
            },
            {
                billerCode: 'TEST_BILLER_2',
                name: 'Test Biller 2',
                phone: '987654321',
                type: 'telecom',
                status: constant.STATUS.ACTIVE
            }
        ];
        
        // Insert test billers and create pockets for them
        for (const biller of testBillers) {
            const billerResult = await billerCollection.insertOne(biller);
            const billerId = billerResult.insertedId.toString();
            createdBillerIds.push(billerId);
            
            // Create a pocket for each biller with different balance
            const pocket = {
                user: billerId,
                client: 'biller',
                type: Pocket.TYPE.PRIMARY,
                isDefault: true,
                balance: testBillers.indexOf(biller) === 0 ? 5000 : 10000,
                currency: 'USD'
            };
            
            const pocketResult = await pocketCollection.insertOne(pocket);
            createdPocketIds.push(pocketResult.insertedId.toString());
        }
    });

    afterEach(async function() {
        // Clean up test data
        if (createdBillerIds.length > 0) {
            await billerCollection.deleteMany({ 
                _id: { $in: createdBillerIds.map(id => new ObjectID(id)) }
            });
            createdBillerIds = [];
        }
        
        if (createdPocketIds.length > 0) {
            await pocketCollection.deleteMany({ 
                _id: { $in: createdPocketIds.map(id => new ObjectID(id)) }
            });
            createdPocketIds = [];
        }
        
        sandbox.restore();
    });

    it('should retrieve billers with their pocket balances correctly converted to Number type', async function() {
        // Call the controller method
        await getListBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the response data
        const responseData = res.ok.firstCall.args[0];
        
        // Verify the structure
        expect(responseData).to.have.property('data').that.is.an('array');
        
        // Get the data array from the response
        const billers = responseData.data;

        // Verify that each biller has a balance property that is a Number
        billers.forEach(biller => {
            expect(biller).to.have.property('balance').that.is.a('number');
        });
    });

    it('should handle errors gracefully', async function() {
        // Make Biller.find throw an error
        sandbox.stub(Biller, 'find').throws(new Error('Database error'));
        
        // Call the controller method
        await getListBiller(req, res);
        
        // Verify serverError was called
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});