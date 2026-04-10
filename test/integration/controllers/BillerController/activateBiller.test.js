const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { activateBiller } = require('../../../../api/controllers/BillerController');

// filepath: test/integration/controllers/BillerController/activateBiller.test.js

describe('BillerController.activateBiller', () => {
    let req, res, sandbox, billerCollection, createdBillerIds = [];
    let existingBillerId = null;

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
            billerCode: 'TEST_BILLER',
            name: 'Test Biller',
            phone: '123456789',
            type: 'utility',
            endPointUrl: 'https://api.testbiller.com',
            requestParams: '{}',
            status: constant.STATUS.LOCKED, // Initial status before activation
            settlement: 'prepaid'
        };
        
        const result = await billerCollection.insertOne(mockBiller);
        existingBillerId = result.insertedId.toString();
        createdBillerIds.push(existingBillerId);
        
        // Set up response object with mocked methods
        res = {
            ok: sandbox.stub().returns({}),
            badRequest: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Set up default request with all necessary data
        req = {
            body: {
                id: existingBillerId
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
            existingBillerId = null;
        }
        
        sandbox.restore();
    });

    it('should successfully activate a biller and set valueToSet properties correctly', async () => {
        // Call the controller method
				activateBiller(req, res);
        
        // Allow time for promise to resolve
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the updated biller from the database to verify changes
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        
        // Verify status was changed to ACTIVE
        expect(updatedBiller.status).to.equal(constant.STATUS.ACTIVE);
        
        // Verify statusChangedAt was set to a date
        expect(updatedBiller.statusChangedAt).to.be.instanceof(Date);
        
        // Verify statusChangedBy contains correct user info
        expect(updatedBiller.activatedBy.id).to.equal('user123');
				expect(updatedBiller.activatedBy.name).to.equal('Test User');
        expect(updatedBiller.activatedBy.roles).to.deep.equal(['admin']);
        expect(updatedBiller.activatedBy.client).to.equal('officer');
    });
    
    it('should return badRequest when id is not provided', async () => {
        // Remove id from request
        delete req.body.id;
        
        // Call the controller method
        await activateBiller(req, res);
        
        // Verify badRequest was called
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle server errors gracefully', async () => {
        // Make Biller.update throw an error
        sandbox.stub(Biller, 'update').callsFake(() => {
            return Promise.reject(new Error('Database error'));
        });
        
        // Call the controller method
        await activateBiller(req, res);
        
        // Allow time for promise rejection to be handled
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Verify serverError was called with error message
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.equal({ message: 'Database error' });
        expect(res.ok.called).to.be.false;
    });
});