const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { closedMerchant } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.closedMerchant', () => {
    // Collection references for direct DB operations
    let merchantCollection, authCollection, pocketCollection;
    let shopCollection, locationCollection, userDocumentCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId, insertedAuthId, insertedPocketId;
    let insertedShopId, insertedLocationId, insertedUserDocId;
    
    // Test data setup
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';
    const officerRoles = ['admin', 'officer'];
    
    const mockMerchantData = {
        code: 'TEST-MERCH-456',
        name: 'Test Merchant For Close',
        phone: '9876543211',
        email: 'test-close@merchant.com',
        status: 'active',
        state: 'active'
    };

    before(async () => {
        // Initialize collections for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        authCollection = await Auth.getDatastore().manager.collection(Auth.tableName);
        pocketCollection = await Pocket.getDatastore().manager.collection(Pocket.tableName);
        shopCollection = await Shop.getDatastore().manager.collection(Shop.tableName);
        locationCollection = await Location.getDatastore().manager.collection(Location.tableName);
        userDocumentCollection = await UserDocument.getDatastore().manager.collection(UserDocument.tableName);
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
            status: 'active',
            checksum: 'checksumBeforeUpdate'
        });
        insertedAuthId = authResult.insertedId.toString();
        
        // Insert associated pocket with zero balance
        const pocketResult = await pocketCollection.insertOne({
            user: insertedMerchantId,
            client: 'merchant',
            status: 'active',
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
            status: 'active',
            terminals: [
                { id: 'terminal-1', status: 'active' },
                { id: 'terminal-2', status: 'active' }
            ]
        });
        insertedShopId = shopResult.insertedId.toString();
        
        // Insert location
        const locationResult = await locationCollection.insertOne({
            user: insertedShopId,
            status: 'active',
            type: 'merchant'
        });
        insertedLocationId = locationResult.insertedId.toString();
        
        // Insert user document
        const userDocResult = await userDocumentCollection.insertOne({
            user: insertedMerchantId,
            status: 'approved',
            workingState: 'Approved'
        });
        insertedUserDocId = userDocResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                id: insertedMerchantId,
                remark: 'Test closing remark'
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
            invalidParams: sandbox.spy(),
            badRequest: sandbox.spy(),
            error: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock crypto.GenerateSignature to return a predictable value
        sandbox.stub(crypto, 'GenerateSignature').returns('newChecksumValue');
        
        // Mock Merchant.recordMerchantHistory
        sandbox.stub(Merchant, 'recordMerchantHistory').resolves();
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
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

    it('should return invalidParams when id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await closedMerchant(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return badRequest when merchant is not found', async () => {
        // Arrange
        req.body.id = new ObjectId().toString();
        
        // Act
        await closedMerchant(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return badRequest when shop is not found', async () => {
        // Arrange
        // Delete the shop to simulate not finding it
        await shopCollection.deleteOne({ _id: ObjectId(insertedShopId) });
        insertedShopId = null;
        
        // Act
        await closedMerchant(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return badRequest when location is not found', async () => {
        // Arrange
        // Delete the location to simulate not finding it
        await locationCollection.deleteOne({ _id: ObjectId(insertedLocationId) });
        insertedLocationId = null;
        
        // Act
        await closedMerchant(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return error when pocket balance is greater than zero', async () => {
        // Arrange - Set non-zero balance in the pocket
        await pocketCollection.updateOne(
            { _id: ObjectId(insertedPocketId) },
            { $set: { balance: 100 } }
        );
        
        // Act
        await closedMerchant(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should successfully close a merchant', async () => {
        // Act
        await closedMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify that merchant status was updated
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.status).to.equal(constant.STATUS.CLOSED);
        expect(updatedMerchant.updatedBy).to.have.property('id', officerId);
        expect(updatedMerchant.updatedBy).to.have.property('name', officerName);
        expect(updatedMerchant).to.have.property('statusChangedAt');
        expect(updatedMerchant).to.have.property('globalStatus', constant.STATUS.CLOSED + insertedMerchantId);
        
        // Verify that auth was updated
        const updatedAuth = await authCollection.findOne({ user: insertedMerchantId });
        expect(updatedAuth.status).to.equal(constant.STATUS.CLOSED);
        expect(updatedAuth.checksum).to.equal('newChecksumValue');
        
        // Verify that pocket was updated
        const updatedPocket = await pocketCollection.findOne({ _id: ObjectId(insertedPocketId) });
        expect(updatedPocket.status).to.equal(constant.STATUS.CLOSED);
        
        // Verify that shop was updated
        const updatedShop = await shopCollection.findOne({ _id: ObjectId(insertedShopId) });
        expect(updatedShop.status).to.equal(constant.STATUS.CLOSED);
        
        // Verify that location was updated
        const updatedLocation = await locationCollection.findOne({ _id: ObjectId(insertedLocationId) });
        expect(updatedLocation.status).to.equal(constant.STATUS.CLOSED);
        
        // Verify that user document was updated
        const updatedUserDoc = await userDocumentCollection.findOne({ _id: ObjectId(insertedUserDocId) });
        expect(updatedUserDoc.status).to.equal('closed');
        
        // Verify merchant history was recorded
        expect(Merchant.recordMerchantHistory.calledOnce).to.be.true;
        expect(Merchant.recordMerchantHistory.firstCall.args[0]).to.have.property('id', insertedMerchantId);
        expect(Merchant.recordMerchantHistory.firstCall.args[1]).to.have.property('id', officerId);
        expect(Merchant.recordMerchantHistory.firstCall.args[2]).to.equal(MerchantHistory.ACTION.CHANGE_STATUS);
        expect(Merchant.recordMerchantHistory.firstCall.args[3]).to.equal('Test closing remark');
    });

    it('should handle server errors properly', async () => {
        // Arrange
        sandbox.restore(); // Remove existing stubs
        sandbox.stub(Auth, 'updateOne').throws(new Error('Database error'));
        
        // Act
        await closedMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
    });
});