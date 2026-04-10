const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { releasedState } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/releasedState.test.js

describe('MerchantController.releasedState', () => {
    // Collection references for direct DB operations
    let merchantCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId;
    
    // Test data setup
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';
    const officerRoles = ['admin', 'officer'];
    
    const mockMerchantData = {
        code: 'TEST-MERCH-555',
        name: 'Test Merchant for Release',
        phone: '9876543215',
        email: 'release-test@merchant.com',
        status: 'active',
        state: 'pending' // Initial state before release
    };

    before(async () => {
        // Initialize collection for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test merchant
        const merchantResult = await merchantCollection.insertOne({
            ...mockMerchantData
        });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                id: insertedMerchantId
            },
            info: {
                user: {
                    id: officerId,
                    name: officerName,
                    roles: officerRoles
                },
                client: 'admin'
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'cloudfront-viewer-country': 'US',
                'x-forwarded-for': '127.0.0.1'
            },
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            badRequest: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Mock common.getInfoUserLog
        sandbox.stub(common, 'getInfoUserLog').returns({
            id: officerId,
            name: officerName,
            roles: officerRoles
        });
    });

    afterEach(async () => {
        // Clean up test data
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return badRequest when id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await releasedState(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should successfully update merchant state to released', async () => {
        // Act
        await releasedState(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify that merchant state was updated to released
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.state).to.equal('released');
        expect(updatedMerchant.activatedBy).to.have.property('id', officerId);
        expect(updatedMerchant.activatedBy).to.have.property('name', officerName);
        expect(updatedMerchant).to.have.property('statusChangedAt');
        
        // Verify response contains the updated merchant data
        const responseData = res.ok.firstCall.args[0];
        expect(responseData).to.have.property('data');
        expect(responseData.data).to.have.property('id', insertedMerchantId);
        expect(responseData.data.state).to.equal('released');
        
        // Verify logging was performed
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('officer');
        expect(log.logFile.firstCall.args[1]).to.equal('releasedState');
    });

    it('should handle errors properly when merchant update fails', async () => {
        // Arrange - Setup Merchant.update to throw an error
        sandbox.restore(); // Remove existing stubs
        sandbox.stub(Merchant, 'update').rejects(new Error('Database error'));
        sandbox.stub(log, 'logFile').returns();
        
        // Act
        await releasedState(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
    });
});