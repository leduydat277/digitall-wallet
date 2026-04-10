const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/Core/pushNotification.test.js

describe('Core/NotificationController.pushNotification', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let insertedNotifications = [];
		let testNotificationId, autoNotificationId;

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

        // Stub the eventStream.publishEvent
        sandbox.stub(eventStream, 'publishEvent').resolves();
        
        // Stub the Notification.pushNotificationImpl method
        sandbox.stub(Notification, 'pushNotificationImpl').resolves();
        
        // Create a test notification for use in tests
        const testNotification = {
            code: 'NTF-TEST-' + Date.now(),
            title: { en: 'Test Title' },
            body: { en: 'Test Body' },
            fullContent: { en: 'Test Full Content' },
            name: 'Test Push Notification',
            channel: ['push'],
            type: 'manual', // Default to manual
            action: 'test',
            ctg: 'ntf',
            status: 'created',
            createdAt: new Date(),
            tags: ['test-tag'],
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            }
        };
        
        // Create an auto notification for testing AUTO type
        const autoNotification = {
            ...testNotification,
            code: 'NTF-AUTO-' + Date.now(),
            name: 'Test Auto Push Notification',
            type: Notification.TYPE.AUTO
        };
        
        // Insert the test notifications into the database
        const result = await notificationCollection.insertOne(testNotification);
        const autoResult = await notificationCollection.insertOne(autoNotification);
        
        // Store IDs for later use and cleanup
        insertedNotifications.push(result.insertedId.toString());
        insertedNotifications.push(autoResult.insertedId.toString());
        
        // Store IDs for use in test cases
        testNotificationId = result.insertedId.toString();
        autoNotificationId = autoResult.insertedId.toString();
    });

    afterEach(async () => {
        // Restore stubbed methods
        sandbox.restore();
        
        // Clean up test data
        if (insertedNotifications.length > 0) {
            for (const id of insertedNotifications) {
                await notificationCollection.deleteOne({ _id: new ObjectId(id) });
            }
            insertedNotifications = [];
        }
    });

    it('should push notification successfully', async () => {
			// Arrange
			req.body.nId = testNotificationId;
			
			// Act
			await NotificationController.pushNotification(req, res);
			
			// Assert
			expect(res.ok.calledOnce).to.be.true;
			expect(res.badRequest.called).to.be.false;
			expect(res.notFound.called).to.be.false;
			expect(res.serverError.called).to.be.false;
			
			// Verify Notification.pushNotificationImpl was called
			expect(Notification.pushNotificationImpl.calledOnce).to.be.true;
			
			// Verify the notification was updated in the database
			const updatedNotification = await notificationCollection.findOne({ 
					_id: new ObjectId(testNotificationId) 
			});
			
			expect(updatedNotification).to.exist;
			expect(updatedNotification.status).to.equal('sent');
			expect(updatedNotification.sentBy).to.exist;
			expect(updatedNotification.sentBy.id).to.equal('test-user-id');
			expect(updatedNotification.sentBy.name).to.equal('Test User');
			expect(updatedNotification.sentAt).to.exist;
	});
	
	it('should destroy task when pushing an AUTO notification', async () => {
			// Arrange
			req.body.nId = autoNotificationId;
			
			// Act
			await NotificationController.pushNotification(req, res);
			
			// Assert
			expect(res.ok.calledOnce).to.be.true;
			expect(eventStream.publishEvent.calledOnce).to.be.true;
			
			// Verify eventStream.publishEvent was called with correct args
			const eventArgs = eventStream.publishEvent.firstCall.args;
			expect(eventArgs[0]).to.equal(eventStream.EVENT_TYPE.SEQUENCE);
			expect(eventArgs[1].className).to.equal('task');
			expect(eventArgs[1].funcName).to.equal('destroyTask');
			expect(eventArgs[1].metadata.taskType).to.equal(Task.TASK_TYPE.SYSTEM);
			expect(eventArgs[1].metadata.metaId).to.equal(autoNotificationId);
	});
	
	it('should return badRequest if nId is not provided', async () => {
			// Arrange - missing nId
			req.body = {};
			
			// Act
			await NotificationController.pushNotification(req, res);
			
			// Assert
			expect(res.badRequest.calledOnce).to.be.true;
			expect(res.ok.called).to.be.false;
			
	});
	
	it('should return notFound if notification does not exist', async () => {
			// Arrange - non-existent notification ID
			req.body.nId = new ObjectId().toString();
			
			// Act
			await NotificationController.pushNotification(req, res);
			
			// Assert
			expect(res.notFound.calledOnce).to.be.true;
			expect(res.ok.called).to.be.false;
	});
	
	it('should return notFound if notification status is not "created"', async () => {
			// Arrange - update notification status
			await notificationCollection.updateOne(
					{ _id: new ObjectId(testNotificationId) },
					{ $set: { status: 'sent' } }
			);
			
			req.body.nId = testNotificationId;
			
			// Act
			await NotificationController.pushNotification(req, res);
			
			// Assert
			expect(res.notFound.calledOnce).to.be.true;
			expect(res.ok.called).to.be.false;
	});
	
	it('should return serverError if pushNotificationImpl fails', async () => {
			// Arrange
			req.body.nId = testNotificationId;
			
			// Make pushNotificationImpl fail
			Notification.pushNotificationImpl.rejects(new Error('Implementation error'));
			
			// Act
			await NotificationController.pushNotification(req, res);
			
			// Assert
			expect(res.serverError.calledOnce).to.be.true;
			expect(res.ok.called).to.be.false;
			
			// Verify error message was passed
			const errorArg = res.serverError.firstCall.args[0];
			expect(errorArg.message).to.equal('Implementation error');
	});
});