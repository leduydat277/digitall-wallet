const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { closedSubMerchant } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.closedSubMerchant', () => {
    // Collection references for direct DB operations
    let merchantCollection, authCollection;
    let sandbox;
    let req, res;
    let insertedSubMerchantId, insertedAuthId;
    
    // Test data setup
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';
    const officerRoles = ['admin', 'officer'];
    
    const mockSubMerchantData = {
        code: 'TEST-SUB-MERCH-123',
        name: 'Test Sub-Merchant',
        phone: '1234567890',
        email: 'test-sub@merchant.com',
        status: 'active',
        state: 'active',
        isSubMerchant: true
    };

    before(async () => {
        // Initialize collections for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        authCollection = await Auth.getDatastore().manager.collection(Auth.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test sub-merchant
        const subMerchantResult = await merchantCollection.insertOne({
            ...mockSubMerchantData
        });
        insertedSubMerchantId = subMerchantResult.insertedId.toString();
        
        // Insert associated auth record
        const authResult = await authCollection.insertOne({
            user: insertedSubMerchantId,
            client: 'merchant',
            status: 'active',
            checksum: 'checksumBeforeUpdate'
        });
        insertedAuthId = authResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                id: insertedSubMerchantId,
                remark: 'Test closing remark for sub-merchant'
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
        
        // Mock Merchant.recordMerchantHistory
        sandbox.stub(Merchant, 'recordMerchantHistory').resolves();
        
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
        // Clean up all test data
        if (insertedSubMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedSubMerchantId) });
        }
        if (insertedAuthId) {
            await authCollection.deleteOne({ _id: ObjectId(insertedAuthId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return invalidParams when id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await closedSubMerchant(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return error when merchant is not found or is not a sub merchant', async () => {
        // Arrange
        // Change the isSubMerchant flag to false to simulate a regular merchant, not a sub-merchant
        await merchantCollection.updateOne(
            { _id: ObjectId(insertedSubMerchantId) },
            { $set: { isSubMerchant: false } }
        );
        
        // Act
        await closedSubMerchant(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should successfully close a sub merchant', async () => {
        // Act
        await closedSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify that merchant status was updated
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedSubMerchantId) });
        expect(updatedMerchant.status).to.equal(constant.STATUS.CLOSED);
        expect(updatedMerchant.updatedBy).to.have.property('id', officerId);
        expect(updatedMerchant.updatedBy).to.have.property('name', officerName);
        expect(updatedMerchant).to.have.property('statusChangedAt');
        expect(updatedMerchant).to.have.property('globalStatus', constant.STATUS.CLOSED + insertedSubMerchantId);
        
        // Verify that auth was updated
        const updatedAuth = await authCollection.findOne({ user: insertedSubMerchantId });
        expect(updatedAuth.status).to.equal(constant.STATUS.CLOSED);
        
        // Verify merchant history was recorded
        expect(Merchant.recordMerchantHistory.calledOnce).to.be.true;
        expect(Merchant.recordMerchantHistory.firstCall.args[0]).to.have.property('id', insertedSubMerchantId);
        expect(Merchant.recordMerchantHistory.firstCall.args[1]).to.have.property('id', officerId);
        expect(Merchant.recordMerchantHistory.firstCall.args[2]).to.equal(MerchantHistory.ACTION.CHANGE_STATUS);
        expect(Merchant.recordMerchantHistory.firstCall.args[3]).to.equal('Test closing remark for sub-merchant');
        
        // Verify logging occurred
        expect(log.logFile.calledWith('officer', 'closedSubMerchant', 'SUCCESS')).to.be.true;
    });

    it('should handle server errors properly', async () => {
        // Arrange
        sandbox.restore(); // Remove existing stubs
        sandbox.stub(Merchant, 'updateOne').throws(new Error('Database error'));
        sandbox.stub(log, 'logFile').returns();
        
        // Act
        await closedSubMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
    });
});