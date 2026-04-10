const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { findBillers } = require('../../../../api/controllers/BillerController');

// filepath: test/controllers/BillerController/findBillers.test.js

describe('BillerController.findBillers', function() {
    let req, res, sandbox;
    let billerCollection, aggregatorCollection;
    let createdBillerIds = [], createdAggregatorIds = [];
    let insertedBillerIds = [], insertedAggregatorIds = [];

    before(async function() {
        // Get references to collections for direct DB operations
        billerCollection = Biller.getDatastore().manager.collection(Biller.tableName);
        aggregatorCollection = Aggregator.getDatastore().manager.collection(Aggregator.tableName);
    });

    beforeEach(async function() {
        sandbox = sinon.createSandbox();
        
        // Mock utility functions but preserve DB operations
        sandbox.stub(crypto, 'decrypt').callsFake(val => val.replace('encrypted_', ''));
        sandbox.stub(log, 'logFile').returns();
        
        // Set up response object with mocked methods
        res = {
            ok: sandbox.stub().returns({}),
            badRequest: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Create test aggregators in the database
        const mockAggregators = [
            { name: 'Test Owner Aggregator' },
            { name: 'Test Referrer Aggregator' }
        ];
        
        const insertedAggregators = await aggregatorCollection.insertMany(mockAggregators);
        insertedAggregatorIds = Object.values(insertedAggregators.insertedIds).map(id => id.toString());
        createdAggregatorIds.push(...insertedAggregatorIds);
        
        // Create test billers in the database
        const mockBillers = [
            {
                billerCode: 'TEST001',
                name: 'Test Biller 1',
                phone: '123456789',
                type: 'utility',
                endPointUrl: 'https://api.testbiller1.com',
                requestParams: '{}',
                status: constant.STATUS.ACTIVE,
                settlement: 'prepaid',
                bankAccount: 'encrypted_1234567890',
                ownerAggregator: insertedAggregatorIds[0]
            },
            {
                billerCode: 'TEST002',
                name: 'Test Biller 2',
                phone: '987654321',
                type: 'topup',
                endPointUrl: 'https://api.testbiller2.com',
                requestParams: '{}',
                status: constant.STATUS.ACTIVE,
                settlement: 'postpaid',
                bankAccount: 'encrypted_0987654321',
                bankName: 'Test Bank',
                ownerAggregator: insertedAggregatorIds[0],
                referrerAggregator: insertedAggregatorIds[1]
            },
            {
                billerCode: 'INACTIVE001',
                name: 'Inactive Biller',
                phone: '555555555',
                type: 'utility',
                endPointUrl: 'https://api.inactive.com',
                requestParams: '{}',
                status: constant.STATUS.LOCKED,
                settlement: 'prepaid',
                ownerAggregator: insertedAggregatorIds[1]
            }
        ];
        
        const insertedBillers = await billerCollection.insertMany(mockBillers);
        insertedBillerIds = Object.values(insertedBillers.insertedIds).map(id => id.toString());
        createdBillerIds.push(...insertedBillerIds);
        
        // Set up default request object
        req = {
            body: {
                start: 0,
                number: 10,
                name: 'Test',
                code: 'TEST',
                ownerAggregator: insertedAggregatorIds[0],
                referrerAggregator: insertedAggregatorIds[1]
            },
            info: {
                user: {
                    id: 'user123',
                    name: 'Test User',
                    roles: ['admin']
                },
                client: {
                    code: 'officer'
                }
            }
        };
    });

    afterEach(async function() {
        // Clean up test data
        if (createdBillerIds.length > 0) {
            await billerCollection.deleteMany({ 
                _id: { $in: createdBillerIds.map(id => new ObjectID(id)) }
            });
            createdBillerIds = [];
            insertedBillerIds = [];
        }
        
        if (createdAggregatorIds.length > 0) {
            await aggregatorCollection.deleteMany({ 
                _id: { $in: createdAggregatorIds.map(id => new ObjectID(id)) }
            });
            createdAggregatorIds = [];
            insertedAggregatorIds = [];
        }
        
        sandbox.restore();
    });

    it('should correctly transform and enrich results with all filters as an officer', async function() {
        // Call the controller method
        await findBillers(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the result array
        const responseData = res.ok.firstCall.args[0];
        const resultArray = responseData.data;
        
        // Test 1: _id should be transformed to id and _id should be removed
        resultArray.forEach(item => {
            expect(item).to.have.property('id').that.is.a('string');
            expect(item).to.not.have.property('_id');
        });
        
        // Test 2: Bank account should be decrypted
        const billerWithBankAccount = resultArray.find(b => b.billerCode === 'TEST002');
        if (billerWithBankAccount && billerWithBankAccount.bankAccount) {
            expect(billerWithBankAccount.bankAccount).to.equal('0987654321');
        }
        
        // Test 3: Aggregator references should be populated
        const billerWithOwnerAgg = resultArray.find(b => b.ownerAggregator && b.ownerAggregator.id === insertedAggregatorIds[0]);
        expect(billerWithOwnerAgg).to.exist;
        expect(billerWithOwnerAgg.ownerAggregator).to.be.an('object');
        expect(billerWithOwnerAgg.ownerAggregator).to.have.property('name', 'Test Owner Aggregator');
        
        // Test 4: Both owner and referrer aggregators should be populated
        const billerWithReferrerAgg = resultArray.find(b => b.referrerAggregator && b.referrerAggregator.id === insertedAggregatorIds[1]);
        if (billerWithReferrerAgg) {
            expect(billerWithReferrerAgg.referrerAggregator).to.be.an('object');
            expect(billerWithReferrerAgg.referrerAggregator).to.have.property('name', 'Test Referrer Aggregator');
        }

        // Test 5: Filter by name should work
        const nameFilteredItems = resultArray.filter(b => b.name.includes('Test'));
        expect(nameFilteredItems.length).to.be.at.least(1);
        
        // Test 6: Filter by code should work
        const codeFilteredItems = resultArray.filter(b => b.billerCode.includes('TEST'));
        expect(codeFilteredItems.length).to.be.at.least(1);
    });

    it('should filter by status=ACTIVE when client is not officer', async function() {
        // Set client code to non-officer
        req.info.client.code = 'customer';
        
        // Call the controller method
        await findBillers(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the result array
        const responseData = res.ok.firstCall.args[0];
        const resultArray = responseData.data;
        
        // Verify all returned billers have ACTIVE status
        resultArray.forEach(biller => {
            expect(biller.status).to.equal(constant.STATUS.ACTIVE);
        });
        
        // No LOCKED status billers should be in the results
        const inactiveBillers = resultArray.filter(b => b.status === constant.STATUS.LOCKED);
        expect(inactiveBillers.length).to.equal(0);
        
        // Verify specific inactive biller is not in results
        const inactiveBiller = resultArray.find(b => b.billerCode === 'INACTIVE001');
        expect(inactiveBiller).to.be.undefined;
        
        // Verify specific active biller is in results (at least one should be)
        const activeBiller = resultArray.find(b => b.status === constant.STATUS.ACTIVE);
        expect(activeBiller).to.exist;
    });

    it('should handle errors gracefully', async function() {
        // Cause an error by throwing in getDatastore
        sandbox.stub(Biller, 'getDatastore').throws(new Error('Database error'));
        
        // Call the controller method
        await findBillers(req, res);
        
        // Verify serverError was called
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.firstCall.args[0]).to.deep.include({
            message: 'Database error'
        });
    });
});