const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/NotificationController/reSendNotification.test.js

describe('Core/NotificationController.reSendNotification', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let insertedNotifications = [];
    let manualNotification;

    before(async () => {
        // Get direct access to the notification collection
        notificationCollection = Notification.getDatastore().manager.collection(Notification.tableName);
    });

    beforeEach(async () => {
        // Create a fresh sandbox before each test
        sandbox = sinon.createSandbox();
        
        // Set up the request and response objects
        req = {
            body: {},
            info: {
                user: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                },
                client: {
                    code: 'test-client'
                }
            }
        };
        
        res = {
            ok: sandbox.stub().returns({}),
            badRequest: sandbox.stub().returns({}),
            notFound: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Stub log.logFile to prevent actual logging during tests
        sandbox.stub(log, 'logFile');
        
        // Stub Notification.pushNotificationImpl to avoid actual push notifications
        sandbox.stub(Notification, 'pushNotificationImpl').resolves();
        
        // Insert a manual sent notification for testing resend
        const sentManualNotification = {
            code: 'NTF-MANUAL-' + Date.now(),
            title: { en: 'Manual Notification Title' },
            body: { en: 'Manual Notification Body' },
            fullContent: { en: 'Manual Notification Full Content' },
            name: 'Manual Notification',
            channel: ['email'],
            tags: ['test'],
            type: 'manual',
            ctg: 'ntf',
            status: 'sent',
            sentAt: new Date(moment().subtract(1, 'day').toISOString()),
            createdAt: new Date(moment().subtract(2, 'days').toISOString()),
            sentBy: {
                id: 'original-sender-id',
                name: 'Original Sender',
                roles: ['admin'],
                client: 'original-client'
            }
        };
        
        // Insert notification for auto type (should not be resendable)
        const sentAutoNotification = {
            code: 'NTF-AUTO-' + Date.now(),
            title: { en: 'Auto Notification Title' },
            body: { en: 'Auto Notification Body' },
            fullContent: { en: 'Auto Notification Full Content' },
            name: 'Auto Notification',
            channel: ['email'],
            tags: ['test'],
            type: 'auto', // Auto type
            ctg: 'ntf',
            status: 'sent',
            sentAt: new Date(moment().subtract(1, 'day').toISOString()),
            createdAt: new Date(moment().subtract(2, 'days').toISOString())
        };
        
        // Insert notification with 'created' status (should not be resendable)
        const createdNotification = {
            code: 'NTF-CREATED-' + Date.now(),
            title: { en: 'Created Notification Title' },
            body: { en: 'Created Notification Body' },
            fullContent: { en: 'Created Notification Full Content' },
            name: 'Created Notification',
            channel: ['email'],
            tags: ['test'],
            type: 'manual',
            ctg: 'ntf',
            status: 'created', // Not 'sent'
            createdAt: new Date(moment().subtract(1, 'days').toISOString())
        };
        
        // Insert the notifications and keep track of IDs for cleanup
        const results = await Promise.all([
            notificationCollection.insertOne(sentManualNotification),
            notificationCollection.insertOne(sentAutoNotification),
            notificationCollection.insertOne(createdNotification)
        ]);
        
        // Store all insertion IDs for cleanup
        results.forEach(result => {
            insertedNotifications.push(result.insertedId);
        });
        
        // Get the inserted manual notification for testing
        manualNotification = await notificationCollection.findOne({ _id: results[0].insertedId });
        manualNotification.id = manualNotification._id.toString();
    });

    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore();
        
        // Clean up by deleting any notifications created during tests
        if (insertedNotifications.length > 0) {
            await notificationCollection.deleteMany({
                _id: { $in: insertedNotifications }
            });
            insertedNotifications = [];
        }
    });

    it('should resend a manual notification successfully', async () => {
        // Arrange
        req.body = {
            nId: manualNotification.id
        };
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify Notification.pushNotificationImpl was called
        expect(Notification.pushNotificationImpl.calledOnce).to.be.true;
        const pushArgs = Notification.pushNotificationImpl.firstCall.args[0];
        expect(pushArgs.id).to.equal(manualNotification.id);
        expect(pushArgs.ntf).to.exist;
        
        // Verify the notification was updated with resend info
        const updatedNotification = await notificationCollection.findOne({ _id: manualNotification._id });
        expect(updatedNotification).to.exist;
        expect(updatedNotification.reSendInfo).to.be.an('array');
        expect(updatedNotification.reSendInfo.length).to.equal(1);
        
        const reSendInfo = updatedNotification.reSendInfo[0];
        expect(reSendInfo.sentBy.id).to.equal('test-user-id');
        expect(reSendInfo.sentBy.name).to.equal('Test User');
        expect(reSendInfo.sentBy.roles).to.deep.equal(['admin']);
        expect(reSendInfo.sentBy.client).to.equal('test-client');
    });

    it('should append to existing reSendInfo if notification was resent before', async () => {
        // First, add some initial resend info to the notification
        await notificationCollection.updateOne(
            { _id: manualNotification._id },
            { 
                $set: { 
                    reSendInfo: [{
                        sentAt: new Date(moment().subtract(12, 'hours').toISOString()),
                        sentBy: {
                            id: 'previous-resender-id',
                            name: 'Previous Resender',
                            roles: ['admin'],
                            client: 'previous-client'
                        }
                    }]
                }
            }
        );
        
        // Arrange
        req.body = {
            nId: manualNotification.id
        };
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated with additional resend info
        const updatedNotification = await notificationCollection.findOne({ _id: manualNotification._id });
        expect(updatedNotification.reSendInfo).to.be.an('array');
        expect(updatedNotification.reSendInfo.length).to.equal(2);
        
        // Verify both entries are present
        const firstReSend = updatedNotification.reSendInfo[0];
        const secondReSend = updatedNotification.reSendInfo[1];
        
        expect(firstReSend.sentBy.id).to.equal('previous-resender-id');
        expect(secondReSend.sentBy.id).to.equal('test-user-id');
    });

    it('should return badRequest if notification ID is not provided', async () => {
        // Arrange - empty request body
        req.body = {};
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(Notification.pushNotificationImpl.called).to.be.false;
    });

    it('should return notFound if notification does not exist', async () => {
        // Arrange - non-existent notification ID
        req.body = {
            nId: ObjectId().toString()
        };
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(Notification.pushNotificationImpl.called).to.be.false;
    });

    it('should return notFound if notification is not in sent status', async () => {
        // Find the created status notification
        const createdStatusNotification = await notificationCollection.findOne({ status: 'created', type: 'manual' });
        
        // Arrange
        req.body = {
            nId: createdStatusNotification._id.toString()
        };
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(Notification.pushNotificationImpl.called).to.be.false;
    });

    it('should return notFound if notification is not manual type', async () => {
        // Find the auto type notification
        const autoTypeNotification = await notificationCollection.findOne({ type: 'auto', status: 'sent' });
        
        // Arrange
        req.body = {
            nId: autoTypeNotification._id.toString()
        };
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(Notification.pushNotificationImpl.called).to.be.false;
    });

    it('should handle pushNotificationImpl errors gracefully', async () => {
        // Arrange
        req.body = {
            nId: manualNotification.id
        };
        
        // Restore original stub and create one that rejects
        Notification.pushNotificationImpl.restore();
        sandbox.stub(Notification, 'pushNotificationImpl').rejects(new Error('Push implementation error'));
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify error logging
        expect(log.logFile.calledOnce).to.be.true;
        const logArgs = log.logFile.firstCall.args;
        expect(logArgs[0]).to.equal('NotificationController');
        expect(logArgs[1]).to.equal('reSendNotification');
        expect(logArgs[2]).to.equal('Push notification FAIL !!!');
        expect(logArgs[3].message).to.equal('Push implementation error');
        
        // Verify no update was made to the notification
        const notificationAfterError = await notificationCollection.findOne({ _id: manualNotification._id });
        expect(notificationAfterError.reSendInfo).to.be.undefined;
    });

    it('should work with undefined client in req.info', async () => {
        // Arrange
        req.body = {
            nId: manualNotification.id
        };
        
        // Remove client from req.info
        delete req.info.client;
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;
        
        // Verify the notification was updated correctly despite missing client
        const updatedNotification = await notificationCollection.findOne({ _id: manualNotification._id });
        expect(updatedNotification.reSendInfo).to.be.an('array');
        expect(updatedNotification.reSendInfo.length).to.equal(1);
        expect(updatedNotification.reSendInfo[0].sentBy.client).to.be.undefined;
    });

    it('should include all user details in the resend info', async () => {
        // Arrange
        req.body = {
            nId: manualNotification.id
        };
        
        // Modify user info to test all fields
        req.info.user = {
            id: 'complex-user-id',
            name: 'Complex User Name',
            roles: ['admin', 'manager', 'viewer'],
            extraField: 'should not be included'
        };
        
        // Act
        await NotificationController.reSendNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated with correct user details
        const updatedNotification = await notificationCollection.findOne({ _id: manualNotification._id });
        const reSendInfo = updatedNotification.reSendInfo[0];
        
        expect(reSendInfo.sentBy.id).to.equal('complex-user-id');
        expect(reSendInfo.sentBy.name).to.equal('Complex User Name');
        expect(reSendInfo.sentBy.roles).to.deep.equal(['admin', 'manager', 'viewer']);
        expect(reSendInfo.sentBy.extraField).to.be.undefined; // Only explicitly mapped fields should be included
    });
});