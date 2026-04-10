const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { activateMerchant } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.activateMerchant', () => {
    // Collection references for direct DB operations
    let merchantCollection, authCollection, pocketCollection;
    let shopCollection, userDocumentCollection, locationCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId, insertedAuthId, insertedPocketId;
    let insertedShopId, insertedUserDocId, insertedLocationId;
    
    // Test data setup
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';
    const officerRoles = ['admin', 'officer'];
    
    const mockMerchantData = {
        code: 'TEST-MERCH-123',
        name: 'Test Merchant',
        phone: '9876543210',
        email: 'test@merchant.com',
        status: 'pending',
        state: 'pending'
    };

    before(async () => {
        // Initialize collections for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        authCollection = await Auth.getDatastore().manager.collection(Auth.tableName);
        pocketCollection = await Pocket.getDatastore().manager.collection(Pocket.tableName);
        shopCollection = await Shop.getDatastore().manager.collection(Shop.tableName);
        userDocumentCollection = await UserDocument.getDatastore().manager.collection(UserDocument.tableName);
        locationCollection = await Location.getDatastore().manager.collection(Location.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test merchant
        const merchantResult = await merchantCollection.insertOne({
            ...mockMerchantData
        });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Insert associated auth record
        const authResult = await authCollection.insertOne({
            user: insertedMerchantId,
            client: 'merchant',
            status: 'locked',
            checksum: 'checksumBeforeUpdate'
        });
        insertedAuthId = authResult.insertedId.toString();
        
        // Insert associated pocket
        const pocketResult = await pocketCollection.insertOne({
            user: insertedMerchantId,
            client: 'merchant',
            status: 'pending',
            name: 'Test Pocket',
            balance: 0
        });
        insertedPocketId = pocketResult.insertedId.toString();
        
        // Insert associated shop
        const shopResult = await shopCollection.insertOne({
            name: 'Test Shop',
            owner: {
                id: insertedMerchantId,
                name: mockMerchantData.name
            },
            isDefault: true,
            status: 'pending'
        });
        insertedShopId = shopResult.insertedId.toString();
        
        // Insert location
        const locationResult = await locationCollection.insertOne({
            user: insertedShopId,
            status: 'pending',
            type: 'merchant'
        });
        insertedLocationId = locationResult.insertedId.toString();
        
        // Insert user document
        const userDocResult = await userDocumentCollection.insertOne({
            user: insertedMerchantId,
            status: 'pending',
            workingState: 'Pending'
        });
        insertedUserDocId = userDocResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                aid: insertedMerchantId,
                note: 'Test activation note'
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
            error: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock pubsub publish
        sandbox.stub(pubsub, 'publish').resolves();
        
        // Mock Merchant.recordMerchantHistory
        sandbox.stub(Merchant, 'recordMerchantHistory').resolves();
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Mock crypto.GenerateSignature to return a predictable value
        sandbox.stub(crypto, 'GenerateSignature').returns('newChecksumValue');
    });

    afterEach(async () => {
        // Clean up all test data
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        if (insertedAuthId) {
            await authCollection.deleteOne({ _id: ObjectId(insertedAuthId) });
        }
        if (insertedPocketId) {
            await pocketCollection.deleteOne({ _id: ObjectId(insertedPocketId) });
        }
        if (insertedShopId) {
            await shopCollection.deleteOne({ _id: ObjectId(insertedShopId) });
        }
        if (insertedLocationId) {
            await locationCollection.deleteOne({ _id: ObjectId(insertedLocationId) });
        }
        if (insertedUserDocId) {
            await userDocumentCollection.deleteOne({ _id: ObjectId(insertedUserDocId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return bad request when aid is not provided', async () => {
        // Arrange
        req.body.aid = undefined;
        
        // Act
        await activateMerchant(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return error when merchant is not found or already active', async () => {
        // Arrange
        req.body.aid = new ObjectId().toString();
        
        // Act
        await activateMerchant(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should successfully activate a merchant', async () => {
        // Act
        await activateMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify that merchant status was updated
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.status).to.equal(Merchant.STATUS.ACTIVE);
        expect(updatedMerchant.activatedBy).to.have.property('id', officerId);
        expect(updatedMerchant.activatedBy).to.have.property('name', officerName);
        expect(updatedMerchant.note).to.equal('Test activation note');
        expect(updatedMerchant).to.have.property('statusChangedAt');
        
        // Verify that auth was updated
        const updatedAuth = await authCollection.findOne({ user: insertedMerchantId });
        expect(updatedAuth.status).to.equal(constant.STATUS.ACTIVE);
        expect(updatedAuth).to.have.property('unLockedAt');
        expect(updatedAuth.checksum).to.equal('newChecksumValue');
        
        // Verify that pocket was updated
        const updatedPocket = await pocketCollection.findOne({ _id: ObjectId(insertedPocketId) });
        expect(updatedPocket.status).to.equal(Merchant.STATUS.ACTIVE);
        
        // Verify that shop was updated
        const updatedShop = await shopCollection.findOne({ _id: ObjectId(insertedShopId) });
        expect(updatedShop.status).to.equal(Merchant.STATUS.ACTIVE);
        
        // Verify that location was updated
        const updatedLocation = await locationCollection.findOne({ _id: ObjectId(insertedLocationId) });
        expect(updatedLocation.status).to.equal(constant.STATUS.ACTIVE);
        
        // Verify that user document was updated
        const updatedUserDoc = await userDocumentCollection.findOne({ _id: ObjectId(insertedUserDocId) });
        expect(updatedUserDoc.status).to.equal('approved');
        
        // Verify pubsub was called
        expect(pubsub.publish.calledOnce).to.be.true;
        expect(pubsub.publish.firstCall.args[0]).to.equal('MERCHANT_ACTIVATED');
        
        // Verify merchant history was recorded
        expect(Merchant.recordMerchantHistory.calledOnce).to.be.true;
        expect(Merchant.recordMerchantHistory.firstCall.args[2]).to.equal(MerchantHistory.ACTION.CHANGE_STATUS);
    });

    it('should handle scenario when merchant status is locked', async () => {
        // Arrange - updating the merchant status to locked for this test
        await merchantCollection.updateOne(
            { _id: ObjectId(insertedMerchantId) },
            { $set: { status: Merchant.STATUS.LOCKED } }
        );
        
        // Act
        await activateMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify merchant status was updated from locked to active
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.status).to.equal(Merchant.STATUS.ACTIVE);
    });

    it('should handle scenario when merchant status is suspended', async () => {
        // Arrange - updating the merchant status to suspended for this test
        await merchantCollection.updateOne(
            { _id: ObjectId(insertedMerchantId) },
            { $set: { status: Merchant.STATUS.SUSPEND } }
        );
        
        // Act
        await activateMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify merchant status was updated from suspended to active
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.status).to.equal(Merchant.STATUS.ACTIVE);
    });

    it('should handle server errors properly', async () => {
        // Arrange
        sandbox.restore(); // Remove existing stubs
        sandbox.stub(Auth, 'update').throws(new Error('Database error'));
        
        // Act
        await activateMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
    });
});