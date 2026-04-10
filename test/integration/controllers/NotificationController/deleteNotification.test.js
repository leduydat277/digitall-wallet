const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

describe('Core/NotificationController.deleteNotification', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let testNotificationId;

    before(async () => {
        // Get the collection to interact directly with the database
        notificationCollection = Notification.getDatastore().manager.collection(Notification.tableName);
    });

    beforeEach(async () => {
        // Create a fresh sandbox before each test
        sandbox = sinon.createSandbox();
        
        // Set up the request and response objects
        req = {
            id: ObjectId().toString(),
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
            badRequest: sandbox.stub().returns({error: 'Bad request'}),
            notFound: sandbox.stub().returns({error: 'Not found'}),
            serverError: sandbox.stub().returns({error: 'Server error'})
        };

        // Stub the eventStream.publishEvent function
        sandbox.stub(eventStream, 'publishEvent').resolves();
        
        // Create a single test notification
        const testNotification = {
            code: 'NTF-TEST',
            name: 'Test Notification',
            title: { en: 'Test Title' },
            body: { en: 'Test Body' },
            fullContent: { en: 'Test Full Content' },
            type: 'auto', // Default type is auto to test task destruction
            channel: ['push'],
            tags: ['test-tag'],
            flag: Firebase.FLAG.SYSTEM_MESSAGE,
            ctg: 'ntf',
            action: 'test',
            status: 'created',
            sentAt: moment().add(1, 'day').toDate(),
            createdAt: new Date(),
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            }
        };
        
        // Insert test notification
        const result = await notificationCollection.insertOne(testNotification);
        
        // Store the ID for cleanup and tests
        testNotificationId = result.insertedId.toString();
    });

    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore();
        
        // Clean up inserted test notification
        if (testNotificationId) {
            await notificationCollection.deleteOne({ _id: ObjectId(testNotificationId) });
            testNotificationId = null;
        }
    });

    it('should delete a notification successfully', async () => {
        // Arrange
        req.body = {
            nId: testNotificationId
        };
        
        // Act
        await NotificationController.deleteNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should delete an auto notification and destroy the scheduled task', async () => {
        // Arrange
        req.body = {
            nId: testNotificationId
        };
        
        // Act
        await NotificationController.deleteNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was actually deleted
        const deletedNotif = await notificationCollection.findOne({
            _id: ObjectId(testNotificationId),
            ctg: 'ntf'
        });
        
        // Should be deleted
        expect(deletedNotif).to.not.exist;
        
        // Verify that destroyTask event was published
        expect(eventStream.publishEvent.calledOnce).to.be.true;
        expect(eventStream.publishEvent.firstCall.args[0]).to.equal(eventStream.EVENT_TYPE.SEQUENCE);
        expect(eventStream.publishEvent.firstCall.args[1].className).to.equal('task');
        expect(eventStream.publishEvent.firstCall.args[1].funcName).to.equal('destroyTask');
        expect(eventStream.publishEvent.firstCall.args[1].metadata.taskType).to.equal(Task.TASK_TYPE.SYSTEM);
        expect(eventStream.publishEvent.firstCall.args[1].metadata.metaId).to.equal(testNotificationId);
    });

    it('should not destroy task if notification has non-created status', async () => {
        // Update the status to 'sent'
        await notificationCollection.updateOne(
            { _id: ObjectId(testNotificationId) },
            { $set: { status: 'sent' } }
        );
        
        // Arrange
        req.body = {
            nId: testNotificationId
        };
        
        // Act
        await NotificationController.deleteNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was actually deleted
        const deletedNotif = await notificationCollection.findOne({
            _id: ObjectId(testNotificationId),
            ctg: 'ntf'
        });
        
        // Should be deleted
        expect(deletedNotif).to.not.exist;
        
        // Verify that destroyTask event was NOT published
        expect(eventStream.publishEvent.called).to.be.false;
    });

    it('should return badRequest if nId is not provided', async () => {
        // Arrange - Empty request body
        req.body = {};
        
        // Act
        await NotificationController.deleteNotification(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return notFound if notification does not exist', async () => {
        // Arrange - Use a non-existent notification ID
        req.body = {
            nId: new ObjectId().toString() // Random ID that doesn't exist
        };
        
        // Act
        await NotificationController.deleteNotification(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle database error gracefully', async () => {
        // Arrange
        req.body = {
            nId: testNotificationId
        };
        
        // Force an error by making Notification.findOne throw
        sandbox.stub(Notification, 'findOne').rejects(new Error('Database error'));
        
        // Act
        await NotificationController.deleteNotification(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle database error during delete operation', async () => {
        // Arrange
        req.body = {
            nId: testNotificationId
        };
        
        // Make the findOne work but delete throw
        sandbox.stub(Notification, 'delete').rejects(new Error('Delete error'));
        
        // Act
        await NotificationController.deleteNotification(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});
