const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { deleteBiller } = require('../../../../api/controllers/BillerController');

// filepath: test/integration/controllers/BillerController/deleteBiller.test.js

describe('BillerController.deleteBiller', () => {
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
        sandbox.stub(pubsub, 'publish').returns();
        
        // Create a test biller to delete
        const mockBiller = {
            billerCode: 'TEST_BILLER_DELETE',
            name: 'Test Biller for Deletion',
            phone: '555123456',
            type: 'utility',
            endPointUrl: 'https://api.deletebiller.com',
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

    it('should successfully delete a biller and publish event', async () => {
        // Call the controller method
        deleteBiller(req, res);
        
        // Allow time for promise to resolve
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify that the biller was deleted
        const deletedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        expect(deletedBiller).to.be.null;
        
        // Verify that pubsub.publish was called with correct arguments
        expect(pubsub.publish.calledOnce).to.be.true;
        expect(pubsub.publish.firstCall.args[0]).to.equal('BILLER_DELETED');
        expect(pubsub.publish.firstCall.args[1]).to.have.property('deletedBy');
    });
    
    it('should return badRequest when id is not provided', async () => {
        // Remove id from request
        delete req.body.id;
        
        // Call the controller method
        deleteBiller(req, res);
        
        // Verify badRequest was called
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle server errors gracefully', async () => {
        // Make Biller.delete throw an error
        sandbox.stub(Biller, 'delete').callsFake(() => {
            return Promise.reject(new Error('Database error'));
        });
        
        // Call the controller method
        deleteBiller(req, res);
        
        // Allow time for promise rejection to be handled
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Verify serverError was called with error message
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.equal({ message: 'Database error' });
        expect(res.ok.called).to.be.false;
    });
});