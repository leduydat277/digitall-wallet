const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { removeDevice } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/removeDevice.test.js

describe('MerchantController.removeDevice', () => {
    // Collection references for direct DB operations
    let deviceCollection, authCollection, tokenCollection, refreshTokenCollection, deviceHistoryCollection;
    let sandbox;
    let req, res;
    let insertedDeviceId, insertedAuthId, insertedUserId;
    
    // Test data setup
    const mockOfficer = {
        id: 'test-officer-id',
        name: 'Test Officer',
        phone: '1122334455',
        roles: ['admin']
    };
    
    const mockMerchantUser = {
        id: 'merchant-user-id',
        name: 'Test Merchant',
        phone: '9876543210',
        email: 'merchant@test.com'
    };
    
    const mockDeviceId = 'test-device-id-123';
    
    const mockDeviceData = {
        deviceId: mockDeviceId,
        type: 'ANDROID',
        model: 'Test Model',
        os: 'Android 10',
        osVersion: '10.0',
        appVersion: '1.0.0',
        user: {
            id: 'merchant-user-id',
            name: 'Test Merchant',
            phone: '9876543210'
        },
        status: 'active',
        firebaseToken: 'test-firebase-token',
        lockedEvents: { 
            login: { count: 0, timestamp: new Date() }
        }
    };
    
    const mockAuthData = {
        user: 'merchant-user-id',
        client: 'merchant',
        status: 'active',
        lockedDevices: {}
    };

    before(async () => {
        // Initialize collections for direct database access
        deviceCollection = await Device.getDatastore().manager.collection(Device.tableName);
        authCollection = await Auth.getDatastore().manager.collection(Auth.tableName);
        tokenCollection = await Token.getDatastore().manager.collection(Token.tableName);
        refreshTokenCollection = await RefreshToken.getDatastore().manager.collection(RefreshToken.tableName);
        deviceHistoryCollection = await DeviceHistory.getDatastore().manager.collection(DeviceHistory.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test device
        const deviceResult = await deviceCollection.insertOne({
            ...mockDeviceData
        });
        insertedDeviceId = deviceResult.insertedId.toString();
        
        // Insert test auth record
        const authResult = await authCollection.insertOne({
            ...mockAuthData
        });
        insertedAuthId = authResult.insertedId.toString();
        insertedUserId = mockMerchantUser.id;
        
        // Insert test tokens
        await tokenCollection.insertOne({
            user: mockMerchantUser.id,
            client: 'merchant',
            deviceId: mockDeviceId,
            token: 'test-token'
        });
        
        await refreshTokenCollection.insertOne({
            user: mockMerchantUser.id,
            client: 'merchant',
            deviceId: mockDeviceId,
            token: 'test-refresh-token'
        });
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                id: insertedDeviceId,
                userId: insertedUserId,
                note: 'Test removal note'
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
            error: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Mock pubsub.publish
        sandbox.stub(pubsub, 'publish').returns();
    });

    afterEach(async () => {
        // Clean up test data
        await deviceCollection.deleteOne({ _id: ObjectId(insertedDeviceId) });
        await authCollection.deleteOne({ _id: ObjectId(insertedAuthId) });
        await tokenCollection.deleteMany({ user: insertedUserId });
        await refreshTokenCollection.deleteMany({ user: insertedUserId });
        await deviceHistoryCollection.deleteMany({ refId: insertedDeviceId });
        
        // Clear all stubs
        sandbox.restore();
    });
    
    it('should successfully remove a device', async () => {
        // Act
        await removeDevice(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify device was updated correctly
        const updatedDevice = await deviceCollection.findOne({ _id: ObjectId(insertedDeviceId) });
        expect(updatedDevice.user).to.deep.equal({});
        expect(updatedDevice.firebaseToken).to.equal('');
        expect(updatedDevice.status).to.equal(constant.STATUS.PENDING);
        expect(updatedDevice.lockedEvents).to.deep.equal({});
        
        // Verify auth record was updated
        const updatedAuth = await authCollection.findOne({ _id: ObjectId(insertedAuthId) });
        expect(updatedAuth.lockedDevices).to.have.property(mockDeviceId);
        
        // Verify tokens were removed
        const remainingTokens = await tokenCollection.find({ 
            user: insertedUserId,
            client: 'merchant',
            deviceId: mockDeviceId
        }).toArray();
        expect(remainingTokens.length).to.equal(0);
        
        const remainingRefreshTokens = await refreshTokenCollection.find({ 
            user: insertedUserId,
            client: 'merchant',
            deviceId: mockDeviceId
        }).toArray();
        expect(remainingRefreshTokens.length).to.equal(0);
        
        // Verify device history was created
        const deviceHistory = await deviceHistoryCollection.findOne({ refId: insertedDeviceId });
        expect(deviceHistory).to.exist;
        expect(deviceHistory.action).to.equal('removed');
        expect(deviceHistory.note).to.equal('Test removal note');
        expect(deviceHistory.createdBy.id).to.equal(mockOfficer.id);
        
        // Verify pubsub was called
        expect(pubsub.publish.calledOnce).to.be.true;
        expect(pubsub.publish.firstCall.args[0]).to.equal('DEL_FINGER_PRINT_ON_DEVICE');
        expect(pubsub.publish.firstCall.args[1].user.id).to.equal(insertedUserId);
        expect(pubsub.publish.firstCall.args[1].user.deviceId).to.equal(mockDeviceId);
        
        // Verify audit log was created
        expect(log.logFile.calledWith('officer', 'removeDevice', 'SUCCESS')).to.be.true;
    });

    it('should return invalidParams if id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await removeDevice(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
    
    it('should return invalidParams if userId is not provided', async () => {
        // Arrange
        req.body.userId = undefined;
        
        // Act
        await removeDevice(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
    
    it('should return invalidParams if note is not provided', async () => {
        // Arrange
        req.body.note = undefined;
        
        // Act
        await removeDevice(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
    
    it('should return error when device not found for the user', async () => {
        // Arrange
        req.body.userId = 'non-existent-user-id';
        
        // Act
        await removeDevice(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        const errorResponse = res.error.firstCall.args[0];
        expect(errorResponse.err).to.equal(400);
        expect(errorResponse.message).to.include('Device not found');
    });
    
    it('should handle case when auth record cannot be found', async () => {
        // Arrange - Delete the auth record to simulate not finding it
        await authCollection.deleteOne({ _id: ObjectId(insertedAuthId) });
        
        // Act
        await removeDevice(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify console log was called for the Auth error
        // We can't easily test console.log, but the function should complete successfully
    });
    
    it('should return serverError when database error occurs', async () => {
        // Arrange
        sandbox.stub(Device, 'findOne').throws(new Error('Database error'));
        
        // Act
        await removeDevice(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.error.called).to.be.false;
        
        // Verify error is logged
        expect(log.logFile.calledWith('MerchantController', 'removeDevice')).to.be.true;
    });
});