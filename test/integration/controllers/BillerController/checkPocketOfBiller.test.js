const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { checkPocketOfBiller } = require('../../../../api/controllers/BillerController');

// filepath: test/integration/controllers/BillerController/checkPocketOfBiller.test.js

describe('BillerController.checkPocketOfBiller', () => {
    let req, res, sandbox;
    let billerCollection, pocketCollection;
    let createdBillerIds = [], createdPocketIds = [];
    let billerId, pocketId;

    // Set up global test environment
    before(async () => {
        // Get reference to collections for direct DB operations
        billerCollection = Biller.getDatastore().manager.collection(Biller.tableName);
        pocketCollection = Pocket.getDatastore().manager.collection(Pocket.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Mock response methods
        res = {
            ok: sandbox.stub().returns({}),
            badRequest: sandbox.stub().returns({}),
            notFound: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Create a test biller
        const mockBiller = {
            billerCode: 'TEST_BILLER_POCKET',
            name: 'Test Biller for Pocket',
            phone: '555123456',
            type: 'utility',
            endPointUrl: 'https://api.testbiller.com',
            requestParams: '{}',
            status: constant.STATUS.ACTIVE,
            settlement: 'prepaid'
        };
        
        const billerResult = await billerCollection.insertOne(mockBiller);
        billerId = billerResult.insertedId.toString();
        createdBillerIds.push(billerId);
        
        // Create a pocket for the biller
        const mockPocket = {
            user: billerId,
            client: 'biller',
            type: Pocket.TYPE.PRIMARY,
            isDefault: true,
            balance: 5000,
            currency: 'USD'
        };
        
        const pocketResult = await pocketCollection.insertOne(mockPocket);
        pocketId = pocketResult.insertedId.toString();
        createdPocketIds.push(pocketId);
        
        // Default request with billerId
        req = {
            body: {
                billerId: billerId
            }
        };
    });

    afterEach(async () => {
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

    it('should find pocket and return with balance as a Number', async () => {
        // Call the controller method
        await checkPocketOfBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the response data
        const responseData = res.ok.firstCall.args[0];
        
        // Verify the structure
        expect(responseData).to.have.property('data').that.is.an('object');
        
        // Verify pocket data
        const pocket = responseData.data;
        expect(pocket).to.have.property('user', billerId);
        expect(pocket).to.have.property('client', 'biller');
        expect(pocket).to.have.property('type', Pocket.TYPE.PRIMARY);
        expect(pocket).to.have.property('isDefault', true);
        
        // Verify balance is converted to Number
        expect(pocket).to.have.property('balance').that.is.a('number');
        expect(pocket.balance).to.equal(5000);
    });
    
    it('should return badRequest when billerId is not provided', async () => {
        // Remove billerId from request
        delete req.body.billerId;
        
        // Call the controller method
        await checkPocketOfBiller(req, res);
        
        // Verify badRequest was called
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return notFound when biller does not exist', async () => {
        // Set non-existent billerId
        req.body.billerId = new ObjectID().toString();
        
        // Call the controller method
        await checkPocketOfBiller(req, res);
        
        // Verify notFound was called
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return notFound when pocket does not exist for the biller', async () => {
        // Create a biller without a pocket
        const mockBiller = {
            billerCode: 'TEST_BILLER_NO_POCKET',
            name: 'Test Biller Without Pocket',
            phone: '999888777',
            type: 'utility',
            endPointUrl: 'https://api.testbiller.com',
            requestParams: '{}',
            status: constant.STATUS.ACTIVE,
            settlement: 'prepaid'
        };
        
        const billerResult = await billerCollection.insertOne(mockBiller);
        const noPocketBillerId = billerResult.insertedId.toString();
        createdBillerIds.push(noPocketBillerId);
        
        // Update request with this biller's ID
        req.body.billerId = noPocketBillerId;
        
        // Call the controller method
        await checkPocketOfBiller(req, res);
        
        // Verify notFound was called
        expect(res.notFound.called).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle server error from Biller.findOne', async () => {
        // Make Biller.findOne throw an error
        sandbox.stub(Biller, 'findOne').throws(new Error('Database error'));
        
        // Call the controller method
        await checkPocketOfBiller(req, res);
        
        // Verify serverError was called with error message
        expect(res.serverError.calledOnce).to.be.true;
    });
});