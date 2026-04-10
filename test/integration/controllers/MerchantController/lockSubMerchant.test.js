const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { lockSubMerchant } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/lockSubMerchant.test.js

describe('MerchantController.lockSubMerchant', () => {
    // Collection references for direct DB operations
    let merchantCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId, insertedSubMerchantId;
    
    // Test data setup
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';
    const officerRoles = ['admin', 'officer'];
    
    const mockMerchantData = {
        code: 'TEST-MERCH-999',
        name: 'Test Merchant For SubMerchant',
        phone: '9876543219',
        email: 'test-submerchant@merchant.com',
        status: 'active',
        state: 'active'
    };
    
    const mockSubMerchantData = {
        code: 'SUB-MERCH-001',
        name: 'Test Sub Merchant',
        phone: '1122334455',
        email: 'sub@example.com',
        status: 'active', // We want to lock an active sub-merchant
        isSubMerchant: true,
        owner: {
            id: 'will-be-set-in-before-hook',
            name: 'Test Merchant For SubMerchant'
        }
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
        
        // Update the sub merchant data with the parent merchant ID
        mockSubMerchantData.owner.id = insertedMerchantId;
        
        // Insert test sub-merchant
        const subMerchantResult = await merchantCollection.insertOne({
            ...mockSubMerchantData
        });
        insertedSubMerchantId = subMerchantResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                aid: insertedSubMerchantId,
                note: 'Test locking note'
            },
            info: {
                user: {
                    id: officerId,
                    name: officerName,
                    roles: officerRoles,
                    merchant: {
                        id: insertedMerchantId
                    }
                },
                client: 'admin'
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'cloudfront-viewer-country': 'US'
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
        
        // Mock pubsub.publish to prevent actual event publishing
        sandbox.stub(pubsub, 'publish').resolves();
        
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
        if (insertedSubMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedSubMerchantId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return badRequest when aid is not provided', async () => {
        // Arrange
        req.body.aid = undefined;
        
        // Act
        await lockSubMerchant(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should successfully lock a sub-merchant', async () => {
        // Act
        await lockSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify that sub-merchant status was updated
        const updatedSubMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedSubMerchantId) });
        expect(updatedSubMerchant.status).to.equal('locked');
        expect(updatedSubMerchant.activatedBy).to.have.property('id', officerId);
        expect(updatedSubMerchant.activatedBy).to.have.property('name', officerName);
        expect(updatedSubMerchant).to.have.property('statusChangedAt');
        expect(updatedSubMerchant).to.have.property('note', 'Test locking note');
        
        // Verify that pubsub event was published
        expect(pubsub.publish.calledOnce).to.be.true;
        expect(pubsub.publish.firstCall.args[0]).to.equal('SUBMerchant_LOCKED');
        
        // Verify logging was performed
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('officer');
        expect(log.logFile.firstCall.args[1]).to.equal('lockSubMerchant');
    });

    it('should not include note in update when not provided', async () => {
        // Arrange
        req.body.note = undefined;
        
        // Act
        await lockSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify that sub-merchant note was not set
        const updatedSubMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedSubMerchantId) });
        expect(updatedSubMerchant).to.not.have.property('note');
    });

    it('should update only sub-merchants belonging to the merchant', async () => {
        // Arrange
        // Create another merchant
        const anotherMerchantResult = await merchantCollection.insertOne({
            code: 'TEST-MERCH-OTHER',
            name: 'Another Merchant',
            status: 'active'
        });
        const anotherMerchantId = anotherMerchantResult.insertedId.toString();
        
        // Create a sub-merchant for another merchant
        const anotherSubMerchantResult = await merchantCollection.insertOne({
            code: 'SUB-MERCH-OTHER',
            name: 'Another Sub Merchant',
            status: 'active',
            isSubMerchant: true,
            owner: {
                id: anotherMerchantId,
                name: 'Another Merchant'
            }
        });
        const anotherSubMerchantId = anotherSubMerchantResult.insertedId.toString();
        
        // Try to lock the sub-merchant from another merchant
        req.body.aid = anotherSubMerchantId;
        
        // Act
        await lockSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify that the other sub-merchant was not updated
        const notUpdatedSubMerchant = await merchantCollection.findOne({ _id: ObjectId(anotherSubMerchantId) });
        expect(notUpdatedSubMerchant.status).to.equal('active');
        
        // Clean up additional test data
        await merchantCollection.deleteOne({ _id: ObjectId(anotherMerchantId) });
        await merchantCollection.deleteOne({ _id: ObjectId(anotherSubMerchantId) });
    });

    it('should handle error from database update', async () => {
        // Arrange
        sandbox.restore(); // Clear previous stubs
        sandbox.stub(Merchant, 'update').returns({
					meta: sandbox.stub().rejects(new Error('Database error'))
				})
        sandbox.stub(log, 'logFile').returns();
        
        // Act
        await lockSubMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        const errorResponse = res.serverError.firstCall.args[0];
        expect(errorResponse).to.have.property('message', 'Database error');
    });
});