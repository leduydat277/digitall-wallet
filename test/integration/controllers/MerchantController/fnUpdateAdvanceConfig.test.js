const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { fnUpdateAdvanceConfig } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/fnUpdateAdvanceConfig.test.js

describe('MerchantController.fnUpdateAdvanceConfig', () => {
    // Collection references for direct DB operations
    let merchantCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId;
    
    // Mock data
    const mockMerchant = {
        code: 'TEST-MERCH-123',
        name: 'Test Merchant',
        phone: '9876543210',
        email: 'test@merchant.com',
        status: 'active',
        accountType: {
            type: 'external',
            n: ''
        }
    };
    
    const mockOfficer = {
        id: 'test-officer-id',
        name: 'Test Officer',
        phone: '1122334455',
        roles: ['admin']
    };

    before(async () => {
        // Initialize collection for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test merchant
        const merchantResult = await merchantCollection.insertOne({
            ...mockMerchant
        });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                id: insertedMerchantId,
                type: 'internal',
                n: 3
            },
            info: {
                user: mockOfficer,
                client: {
                    code: 'admin'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '1000',
                'cloudfront-viewer-country': 'US'
            },
            ipSource: '127.0.0.1',
            ip: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            invalidParams: sandbox.spy(),
            notFound: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Mock common.getInfoUserLog
        sandbox.stub(common, 'getInfoUserLog').returns({
            id: mockOfficer.id,
            name: mockOfficer.name,
            roles: mockOfficer.roles
        });
    });

    afterEach(async () => {
        // Clean up test data
        await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should update merchant account type to internal with n value', async () => {
        // Act
        await fnUpdateAdvanceConfig(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify that the merchant was updated correctly
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant).to.exist;
        expect(updatedMerchant.accountType).to.deep.equal({
            type: 'internal',
            n: 3
        });
        
    });

    it('should update merchant account type to external without n value', async () => {
        // Arrange
        req.body.type = 'external';
        req.body.n = null;
        
        // Act
        await fnUpdateAdvanceConfig(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify that the merchant was updated correctly
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant).to.exist;
        expect(updatedMerchant.accountType).to.deep.equal({
            type: 'external',
            n: ''
        });
        
    });

    it('should return invalidParams if id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await fnUpdateAdvanceConfig(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams if type is not provided', async () => {
        // Arrange
        req.body.type = undefined;
        
        // Act
        await fnUpdateAdvanceConfig(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams if type is invalid', async () => {
        // Arrange
        req.body.type = 'invalid-type';
        
        // Act
        await fnUpdateAdvanceConfig(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams if type is internal but n is not provided', async () => {
        // Arrange
        req.body.type = 'internal';
        req.body.n = undefined;
        
        // Act
        await fnUpdateAdvanceConfig(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return notFound if merchant does not exist', async () => {
        // Arrange
        req.body.id = new ObjectId().toString(); // Non-existent ID
        
        // Act
        await fnUpdateAdvanceConfig(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return serverError if database operation fails', async () => {
        // Arrange - Create a stub that throws an error
        sandbox.stub(Merchant, 'findOne').throws(new Error('Database error'));
        
        // Act
        await fnUpdateAdvanceConfig(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.notFound.called).to.be.false;
    });
});