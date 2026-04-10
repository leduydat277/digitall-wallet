const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { fnUpdateAdvanceConfig } = require('../../../../api/controllers/BillerController');

// filepath: test/integration/controllers/BillerController/fnUpdateAdvanceConfig.test.js

describe('BillerController.fnUpdateAdvanceConfig', () => {
    let req, res, sandbox;
    let billerCollection;
    let createdBillerIds = [];
    let existingBillerId;

    // Set up global test environment
    before(async () => {
        // Get reference to collections for direct DB operations
        billerCollection = Biller.getDatastore().manager.collection(Biller.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Mock utility functions but preserve DB operations
        sandbox.stub(log, 'logFile').returns();
        sandbox.stub(common, 'getInfoUserLog').returns({});
        
        // Create a test biller to update
        const mockBiller = {
            billerCode: 'TEST_BILLER_CONFIG',
            name: 'Test Biller Config',
            phone: '123456789',
            type: 'utility',
            endPointUrl: 'https://api.testbiller.com',
            requestParams: '{}',
            status: constant.STATUS.ACTIVE,
            settlement: 'prepaid'
        };
        
        const result = await billerCollection.insertOne(mockBiller);
        existingBillerId = result.insertedId.toString();
        createdBillerIds.push(existingBillerId);
        
        // Set up response object with mocked methods
        res = {
            ok: sandbox.stub().returns({}),
            invalidParams: sandbox.stub().returns({}),
            notFound: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Set up default request with all necessary data
        req = {
            body: {
                id: existingBillerId,
                type: 'internal',
                n: 5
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
            },
            headers: {
                clientip: '127.0.0.1',
                'ipSource': '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '500',
                'x-forwarded-for': '127.0.0.1'
            },
            ip: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' },
            id: 'req123',
            ipSource: '127.0.0.1'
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

    it('should find info from Biller.findOne and use it for validation', async () => {
        // Call the controller method
        await fnUpdateAdvanceConfig(req, res);
        
        // Verify that info was used for validation (indirectly by checking the success call)
        expect(res.notFound.called).to.be.false;
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify that the biller was updated
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        expect(updatedBiller).to.have.property('accountType');
        expect(updatedBiller.accountType).to.deep.equal({ type: 'internal', n: 5 });
    });
    
    it('should return notFound when info is null (biller does not exist)', async () => {
        // Set ID to non-existent ID
        req.body.id = new ObjectID().toString();
        
        // Call the controller method
        await fnUpdateAdvanceConfig(req, res);
        
        // Verify notFound was called
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams when type is internal but n is not provided', async () => {
        // Set type to internal but n to null
				req.body.type = 'internal';
				req.body.n = null;
        
        // Call the controller method
        await fnUpdateAdvanceConfig(req, res);
        
        // Verify invalidParams was called
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
    });
    
    it('should gracefully handle errors', async () => {
        // Make Biller.findOne throw an error
        sandbox.stub(Biller, 'findOne').throws(new Error('Database error'));
        
        // Call the controller method
        await fnUpdateAdvanceConfig(req, res);
        
        // Verify serverError was called
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});