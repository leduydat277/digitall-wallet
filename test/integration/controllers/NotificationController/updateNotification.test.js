const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/Core/updateNotification.test.js

describe('Core/NotificationController.updateNotification', () => {
    let sandbox;
    let req, res;
    let notificationCollection, taskCollection;
    let insertedNotifications = [];
    let insertedTasks = [];
    let testNotification; // Will hold the test notification created in beforeEach

    before(async () => {
        // Get the collections to interact directly with the database
        notificationCollection = Notification.getDatastore().manager.collection(Notification.tableName);
        taskCollection = Task.getDatastore().manager.collection(Task.tableName);
    });

    beforeEach(async () => {
        // Create a fresh sandbox before each test
        sandbox = sinon.createSandbox();
        
        // Set up the request and response objects
        req = {
            id: ObjectId().toString(),
            body: {},
            files: {},
            info: {
                user: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                },
                client: {
                    code: 'test-client'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '1000',
                'cloudfront-viewer-country': 'US'
            },
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            ok: sandbox.stub().returns({data: {}}),
            badRequest: sandbox.stub().returns({error: 'Bad request'}),
            serverError: sandbox.stub().returns({error: 'Server error'}),
            error: sandbox.stub().returns({error: 'Error'}),
            notFound: sandbox.stub().returns({error: 'Not found'})
        };

        // Stub common functions
        sandbox.stub(common, 'convertToNestedFromFlat').callsFake(body => body);
        sandbox.stub(Language, 'getDefaultLang').resolves({code: 'en'});
        sandbox.stub(common, 'uploadFile').resolves({
            all: {
                Key: 'test-key',
                Bucket: 'test-bucket',
                Location: 'https://example.com/test-key'
            }
        });
        
        // Stub logging and event handling
        sandbox.stub(log, 'logFile');
        sandbox.stub(eventStream, 'publishEvent').resolves();
        
				// Mock the Task.createTask method to capture the task ID
        const originalCreateTask = Task.createTask;
        sandbox.stub(Task, 'createTask').callsFake(async (data) => {
            const result = await originalCreateTask.call(this, data);
            insertedTasks.push(result.id);
            return result;
        });

        // Create a test notification in the database
        const notificationData = {
            code: 'NTF-TEST-UPDATE',
            name: 'Test Notification for Update',
            title: { en: 'Original Title' },
            body: { en: 'Original Body' },
            fullContent: { en: 'Original Full Content' },
            type: 'manual',
            channel: ['email'],
            tags: ['test-tag'],
            flag: Firebase.FLAG.SYSTEM_MESSAGE,
            ctg: 'ntf',
            action: 'request',
            status: 'created',
            sentAt: new Date(),
            createdAt: new Date(),
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            }
        };
        
        const result = await notificationCollection.insertOne(notificationData);
        testNotification = await notificationCollection.findOne({ _id: result.insertedId });
        testNotification.id = testNotification._id.toString();
        
        insertedNotifications.push(testNotification._id);
    });

    afterEach(async () => {
        // Restore all stubs
        sandbox.restore();
        
        // Clean up by deleting any notifications created during tests
        if (insertedNotifications.length > 0) {
            await notificationCollection.deleteMany({
                _id: { $in: insertedNotifications }
            });
            insertedNotifications = [];
        }
        
        // Clean up any created tasks
        if (insertedTasks.length > 0) {
            await taskCollection.deleteMany({
                _id: { $in: insertedTasks.map(id => new ObjectId(id)) }
            });
            insertedTasks = [];
        }
    });

    it('should update a notification successfully', async () => {
        // Arrange
        req.body = {
            nId: testNotification.id,
            title: { en: 'Updated Title' },
            body: { en: 'Updated Body' },
            fullContent: { en: 'Updated Full Content' },
            name: 'Updated Notification Name',
            channel: ['email', 'push'],
            type: 'manual',
            action: 'request',
            tags: ['updated-tag'],
            flag: 0
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify the notification was updated in the database
        const updatedNotification = await notificationCollection.findOne({ _id: testNotification._id });
        
        expect(updatedNotification).to.exist;
        expect(updatedNotification.title.en).to.equal('Updated Title');
        expect(updatedNotification.body.en).to.equal('Updated Body');
        expect(updatedNotification.fullContent.en).to.equal('Updated Full Content');
        expect(updatedNotification.name).to.equal('Updated Notification Name');
        expect(updatedNotification.channel).to.deep.equal(['email', 'push']);
        expect(updatedNotification.type).to.equal('manual');
        expect(updatedNotification.action).to.equal('request');
        expect(updatedNotification.tags).to.include('updated-tag');
        expect(updatedNotification.flag).to.equal(0);
        
        // Verify updatedBy was set
        expect(updatedNotification.updatedBy).to.exist;
        expect(updatedNotification.updatedBy.id).to.equal('test-user-id');
        expect(updatedNotification.updatedBy.name).to.equal('Test User');
        expect(updatedNotification.updatedBy.roles).to.deep.equal(['admin']);
    });

    it('should update an auto notification and schedule a task', async () => {
        // Arrange
        const futureDate = moment().add(1, 'hour').toDate();
        
        req.body = {
            nId: testNotification.id,
            title: { en: 'Auto Update Title' },
            body: { en: 'Auto Update Body' },
            fullContent: { en: 'Auto Update Full Content' },
            name: 'Auto Update Notification',
            channel: ['push'],
            type: 'auto',
            action: 'request',
            tags: ['auto-tag'],
            sentAt: futureDate.toISOString()
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify the notification was updated in the database
        const updatedNotification = await notificationCollection.findOne({ _id: testNotification._id });
        
        expect(updatedNotification).to.exist;
        expect(updatedNotification.title.en).to.equal('Auto Update Title');
        expect(updatedNotification.type).to.equal('auto');
        
        // Verify that a task was created
        expect(Task.createTask.calledOnce).to.be.true;
        expect(eventStream.publishEvent.calledOnce).to.be.true;
        
        // Verify the task properties
        const createdTask = await taskCollection.findOne({
            'meta.id': updatedNotification._id.toString()
        });
        
        expect(createdTask).to.exist;
        expect(createdTask.model).to.equal('Notification');
        expect(createdTask.action).to.equal('pushNotification');
        expect(createdTask.cronType).to.equal(Task.CRON_TYPE.DATE);
        expect(createdTask.taskType).to.equal(Task.TASK_TYPE.SYSTEM);
    });

    it('should handle file uploads', async () => {
        // Arrange
        req.body = {
            nId: testNotification.id,
            title: { en: 'File Upload Update Title' },
            body: { en: 'File Upload Update Body' },
            fullContent: { en: 'File Upload Update Full Content' },
            name: 'File Upload Update Notification',
            channel: 'email',
            type: 'manual',
            action: 'request',
            tags: 'file-tag'
        };
        
        req.files = {
            file: {
                name: 'update-test-file.jpg',
                data: Buffer.from('test file content'),
                size: 1000,
                mimetype: 'image/jpeg'
            }
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(common.uploadFile.calledOnce).to.be.true;
        
        // Verify the notification was updated in the database
        const updatedNotification = await notificationCollection.findOne({ _id: testNotification._id });
        
        expect(updatedNotification).to.exist;
        expect(updatedNotification.target).to.exist;
        expect(updatedNotification.target.file).to.exist;
        expect(updatedNotification.target.file.Key).to.equal('test-key');
        expect(updatedNotification.target.file.Bucket).to.equal('test-bucket');
        expect(updatedNotification.target.file.name).to.equal('update-test-file.jpg');
    });

    it('should handle client and user targets', async () => {
        // Arrange
        req.body = {
            nId: testNotification.id,
            title: { en: 'Target Update Title' },
            body: { en: 'Target Update Body' },
            fullContent: { en: 'Target Update Full Content' },
            name: 'Target Update Notification',
            channel: JSON.stringify(['sms']),
            type: 'manual',
            action: 'request',
            tags: 'target-tag',
            cliTarget: JSON.stringify(['client3', 'client4']),
            usrTarget: JSON.stringify(['user3', 'user4']),
            userTypeTarget: 'manager'
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated in the database
        const updatedNotification = await notificationCollection.findOne({ _id: testNotification._id });
        
        expect(updatedNotification).to.exist;
        expect(updatedNotification.target).to.exist;
        expect(updatedNotification.target.client).to.deep.equal(['client3', 'client4']);
        expect(updatedNotification.target.user).to.deep.equal(['user3', 'user4']);
        expect(updatedNotification.target.userType).to.equal('manager');
    });

    it('should update image data', async () => {
        // Arrange
        req.body = {
            nId: testNotification.id,
            title: { en: 'Image Update Title' },
            body: { en: 'Image Update Body' },
            fullContent: { en: 'Image Update Full Content' },
            name: 'Image Update Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
            tags: ['image-tag'],
            image: { data: 'updated-base64-image-data' }
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated in the database
        const updatedNotification = await notificationCollection.findOne({ _id: testNotification._id });
        
        expect(updatedNotification).to.exist;
        expect(updatedNotification.icon).to.equal('updated-base64-image-data');
    });
    
    it('should return notFound if notification does not exist', async () => {
        // Arrange
        req.body = {
            nId: ObjectId().toString(), // Use a random ID that doesn't exist
            title: { en: 'Not Found Title' },
            body: { en: 'Not Found Body' },
            fullContent: { en: 'Not Found Full Content' },
            name: 'Not Found Notification',
            channel: ['email'],
            type: 'manual',
            action: 'requestn'
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return badRequest if nId is missing', async () => {
        // Arrange - missing nId
        req.body = {
            // nId is missing
            title: { en: 'Missing ID Title' },
            body: { en: 'Missing ID Body' },
            fullContent: { en: 'Missing ID Full Content' },
            name: 'Missing ID Notification',
            channel: ['email'],
            type: 'manual',
            action: 'requestn'
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if title is missing', async () => {
        // Arrange - missing title
        req.body = {
            nId: testNotification.id,
            title: {}, // Missing en
            body: { en: 'Missing Title Body' },
            fullContent: { en: 'Missing Title Full Content' },
            name: 'Missing Title Notification',
            channel: ['email'],
            type: 'manual',
            action: 'requestn'
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if body is missing', async () => {
        // Arrange - missing body
        req.body = {
            nId: testNotification.id,
            title: { en: 'Missing Body Title' },
            body: {}, // Missing en
            fullContent: { en: 'Missing Body Full Content' },
            name: 'Missing Body Notification',
            channel: ['email'],
            type: 'manual',
            action: 'requestn'
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if channel JSON parsing fails', async () => {
        // Arrange - invalid JSON for channel
        req.body = {
            nId: testNotification.id,
            title: { en: 'Invalid Channel JSON Title' },
            body: { en: 'Invalid Channel JSON Body' },
            fullContent: { en: 'Invalid Channel JSON Full Content' },
            name: 'Invalid Channel JSON Notification',
            channel: '{invalid-json}', // Invalid JSON
            type: 'manual',
            action: 'requestn'
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if client target JSON parsing fails', async () => {
        // Arrange - invalid JSON for cliTarget
        req.body = {
            nId: testNotification.id,
            title: { en: 'Invalid Client Target JSON Title' },
            body: { en: 'Invalid Client Target JSON Body' },
            fullContent: { en: 'Invalid Client Target JSON Full Content' },
            name: 'Invalid Client Target JSON Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
            cliTarget: '{invalid-json}' // Invalid JSON
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return error if file upload returns incomplete response', async () => {
        // Arrange
        req.body = {
            nId: testNotification.id,
            title: { en: 'Upload Error Title' },
            body: { en: 'Upload Error Body' },
            fullContent: { en: 'Upload Error Full Content' },
            name: 'Upload Error Notification',
            channel: ['email'],
            type: 'manual',
            action: 'requestn'
        };
        
        req.files = {
            file: {
                name: 'test-file.jpg',
                data: Buffer.from('test file content'),
                size: 1000,
                mimetype: 'image/jpeg'
            }
        };
        
        // Stub uploadFile to return incomplete response
        common.uploadFile.restore();
        sandbox.stub(common, 'uploadFile').resolves({
            // Missing the 'all' property
        });
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return serverError if file upload throws an error', async () => {
        // Arrange
        req.body = {
            nId: testNotification.id,
            title: { en: 'Upload Exception Title' },
            body: { en: 'Upload Exception Body' },
            fullContent: { en: 'Upload Exception Full Content' },
            name: 'Upload Exception Notification',
            channel: ['email'],
            type: 'manual',
            action: 'requestn'
        };
        
        req.files = {
            file: {
                name: 'test-file.jpg',
                data: Buffer.from('test file content'),
                size: 1000,
                mimetype: 'image/jpeg'
            }
        };
        
        // Stub uploadFile to throw an error
        common.uploadFile.restore();
        sandbox.stub(common, 'uploadFile').rejects(new Error('Upload failed'));
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should handle when changing from manual to auto type', async () => {
        // Arrange - Create a manual notification first
        const manualNotification = {
            code: 'NTF-TEST-MANUAL',
            name: 'Test Manual Notification',
            title: { en: 'Manual Title' },
            body: { en: 'Manual Body' },
            fullContent: { en: 'Manual Full Content' },
            type: 'manual',
            channel: ['email'],
            tags: ['manual-tag'],
            flag: Firebase.FLAG.SYSTEM_MESSAGE,
            ctg: 'ntf',
            action: 'request',
            status: 'created',
            createdAt: new Date(),
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            }
        };
        
        const manualResult = await notificationCollection.insertOne(manualNotification);
        const manualId = manualResult.insertedId;
        insertedNotifications.push(manualId);
        
        // Now update it to auto type
        const futureDate = moment().add(1, 'hour').toDate();
        
        req.body = {
            nId: manualId.toString(),
            title: { en: 'Updated to Auto Title' },
            body: { en: 'Updated to Auto Body' },
            fullContent: { en: 'Updated to Auto Full Content' },
            name: 'Updated to Auto Notification',
            channel: ['push'],
            type: 'auto', // Changed from manual to auto
            action: 'request',
            tags: ['auto-updated-tag'],
            sentAt: futureDate.toISOString()
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify that a task was created
        expect(Task.createTask.calledOnce).to.be.true;
        expect(eventStream.publishEvent.calledOnce).to.be.true;
        
        // Verify the notification was updated to auto type
        const updatedNotification = await notificationCollection.findOne({ _id: manualId });
        
        expect(updatedNotification).to.exist;
        expect(updatedNotification.type).to.equal('auto');
    });
    
    it('should handle when changing from auto to manual type', async () => {
        // Arrange - Create an auto notification first
        const futureDate = moment().add(1, 'hour').toDate();
        const autoNotification = {
            code: 'NTF-TEST-AUTO',
            name: 'Test Auto Notification',
            title: { en: 'Auto Title' },
            body: { en: 'Auto Body' },
            fullContent: { en: 'Auto Full Content' },
            type: 'auto',
            channel: ['push'],
            tags: ['auto-tag'],
            flag: Firebase.FLAG.SYSTEM_MESSAGE,
            ctg: 'ntf',
            action: 'request',
            status: 'created',
            sentAt: futureDate,
            createdAt: new Date(),
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            }
        };
        
        const autoResult = await notificationCollection.insertOne(autoNotification);
        const autoId = autoResult.insertedId;
        insertedNotifications.push(autoId);
        
        // Now update it to manual type
        req.body = {
            nId: autoId.toString(),
            title: { en: 'Updated to Manual Title' },
            body: { en: 'Updated to Manual Body' },
            fullContent: { en: 'Updated to Manual Full Content' },
            name: 'Updated to Manual Notification',
            channel: ['email'],
            type: 'manual', // Changed from auto to manual
            action: 'request',
            tags: ['manual-updated-tag'],
            sentAt: futureDate.toISOString()
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated to manual type
        const updatedNotification = await notificationCollection.findOne({ _id: autoId });
        
        expect(updatedNotification).to.exist;
        expect(updatedNotification.type).to.equal('manual');
        // No new task should be created since it's now manual
        expect(Task.createTask.called).to.be.false;
    });

    it('should handle when update notification with type auto', async () => {
        // Arrange - Create an auto notification first
        const futureDate = moment().add(1, 'hour').toDate();
        const autoNotification = {
            code: 'NTF-TEST-AUTO',
            name: 'Test Auto Notification',
            title: { en: 'Auto Title' },
            body: { en: 'Auto Body' },
            fullContent: { en: 'Auto Full Content' },
            type: 'auto',
            channel: ['push'],
            tags: ['auto-tag'],
            flag: Firebase.FLAG.SYSTEM_MESSAGE,
            ctg: 'ntf',
            action: 'request',
            status: 'created',
            sentAt: futureDate,
            createdAt: new Date(),
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            }
        };
        
        const autoResult = await notificationCollection.insertOne(autoNotification);
        const autoId = autoResult.insertedId;
        insertedNotifications.push(autoId);
        
        // Now update it to manual type
        req.body = {
            nId: autoId.toString(),
            title: { en: 'Updated to Auto Title' },
            body: { en: 'Updated to Auto Body' },
            fullContent: { en: 'Updated to Auto Full Content' },
            name: 'Updated to Auto Notification',
            channel: ['push'],
            type: 'auto',
            action: 'request',
            tags: ['auto-updated-tag'],
            sentAt: futureDate.toISOString()
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify that a task was created
        expect(Task.createTask.calledOnce).to.be.true;
        
        // Verify the notification was updated to auto type
        const updatedNotification = await notificationCollection.findOne({ _id: autoId });
        
        expect(updatedNotification).to.exist;
        expect(updatedNotification.type).to.equal('auto');
    })
    
    it('should return badRequest if sentAt is missing for auto type notification', async () => {
        // Arrange - missing sentAt for auto type
        req.body = {
            nId: testNotification.id,
            title: { en: 'Missing SentAt Title' },
            body: { en: 'Missing SentAt Body' },
            fullContent: { en: 'Missing SentAt Full Content' },
            name: 'Missing SentAt Notification',
            channel: ['email'],
            type: 'auto', // Auto type requires sentAt
            action: 'requestn'
            // sentAt is missing
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should handle undefined or null values by removing them from valueToSet', async () => {
        // Arrange - some fields are undefined/null
        req.body = {
            nId: testNotification.id,
            title: { en: 'Undefined Values Title' },
            body: { en: 'Undefined Values Body' },
            fullContent: { en: 'Undefined Values Full Content' },
            name: 'Undefined Values Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
            tags: undefined,
            flag: null,
            desc: undefined
        };
        
        // Act
        await NotificationController.updateNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated in the database
        const updatedNotification = await notificationCollection.findOne({ _id: testNotification._id });
        
        expect(updatedNotification).to.exist;
        // These fields should be updated
        expect(updatedNotification.title.en).to.equal('Undefined Values Title');
        expect(updatedNotification.body.en).to.equal('Undefined Values Body');
        expect(updatedNotification.name).to.equal('Undefined Values Notification');
        
        // These fields should remain unchanged or be set to the new values if they exist
        expect(updatedNotification.tags).to.exist; // Still has the original value
        expect(updatedNotification.flag).to.exist; // Still has the original value
    });

    it('should handle error when createTask fails', async () => {
        // Arrange
        req.body = {
            nId: testNotification.id,
            title: { en: 'Task Creation Error Title' },
            body: { en: 'Task Creation Error Body' },
            fullContent: { en: 'Task Creation Error Full Content' },
            name: 'Task Creation Error Notification',
            channel: ['email'],
            type: 'auto',
            action: 'request',
            tags: ['task-error-tag'],
            sentAt: moment().add(1, 'hour').toISOString()
        };
        
        // Stub createTask to throw an error
        Task.createTask.restore();
        sandbox.stub(Task, 'createTask').throws(new Error('Task creation failed'));
        
        // Act
        await NotificationController.updateNotification(req, res);
    });
});