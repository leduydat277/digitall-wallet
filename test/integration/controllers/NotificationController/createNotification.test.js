const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/Core/createNotification.test.js


describe('Core/NotificationController.createNotification', () => {
    let sandbox;
    let req, res;
    let notificationCollection, taskCollection;
    let insertedNotifications = [];
    let insertedTasks = [];

    before(async () => {
        // Get the collection to interact directly with the database
        notificationCollection = Notification.getDatastore().manager.collection(Notification.tableName);
        taskCollection = Task.getDatastore().manager.collection(Task.tableName);
    });

    beforeEach(() => {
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
            invalidParams: sandbox.stub().returns({error: 'Invalid parameters'}),
            serverError: sandbox.stub().returns({error: 'Server error'}),
            error: sandbox.stub().returns({error: 'Error'})
        };

        // Stub the common.convertToNestedFromFlat function
        sandbox.stub(common, 'convertToNestedFromFlat').callsFake(body => body);
        
        // Stub the common.createCode function
        sandbox.stub(common, 'createCode').returns('NTF123456789012345');
        
        // Stub the Language.getDefaultLang function
        sandbox.stub(Language, 'getDefaultLang').resolves({code: 'en'});
        
        // Stub the uploadFile method as requested
        sandbox.stub(common, 'uploadFile').resolves({
            all: {
                Key: 'test-key',
                Bucket: 'test-bucket',
                Location: 'https://example.com/test-key'
            }
        });
        
        // Stub the log.logFile method
        sandbox.stub(log, 'logFile');
        
        // Stub the sails.log
        sandbox.stub(sails, 'log');
        
        // Stub the eventStream.publishEvent method
        sandbox.stub(eventStream, 'publishEvent').resolves();
    });

    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore();
        
        // Clean up by deleting any notifications created during tests
        if (insertedNotifications.length > 0) {
            await notificationCollection.deleteMany({
                _id: { $in: insertedNotifications.map(id => new ObjectId(id)) }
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

    it('should create a manual notification successfully', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test Title' },
            body: { en: 'Test Body' },
            fullContent: { en: 'Test Full Content' },
            name: 'Test Manual Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
            tags: ['test-tag']
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;

        const response = res?.ok?.firstCall?.args[0];
        expect(response).to.exist;
        expect(response.data).to.exist;
        expect(response.data).to.have.property('id');
        

        // Verify that the notification was created in the database
        const createdNotification = await notificationCollection.findOne({
            _id: ObjectId(response.data.id)
        });
        
        expect(createdNotification).to.exist;
        
        // Store the ID for cleanup
        insertedNotifications.push(createdNotification._id.toString());
        
        // Verify notification properties
        expect(createdNotification.title.en).to.equal('Test Title');
        expect(createdNotification.body.en).to.equal('Test Body');
        expect(createdNotification.fullContent.en).to.equal('Test Full Content');
        expect(createdNotification.name).to.equal('Test Manual Notification');
        expect(createdNotification.channel).to.include('email');
        expect(createdNotification.type).to.equal('manual');
        expect(createdNotification.action).to.equal('request');
        expect(createdNotification.tags).to.include('test-tag');
        expect(createdNotification.code).to.equal('NTF123456789012345');
        expect(createdNotification.createdBy.id).to.equal('test-user-id');
        expect(createdNotification.createdBy.name).to.equal('Test User');
    });

    it('should create an auto notification and schedule a task', async () => {
        // Arrange
        const futureDate = moment().add(1, 'hour').toDate();
        
        req.body = {
            title: { en: 'Auto Notification Title' },
            body: { en: 'Auto Notification Body' },
            fullContent: { en: 'Auto Notification Full Content' },
            name: 'Test Auto Notification',
            channel: ['push'],
            type: 'auto',
            action: 'request',
            tags: ['auto-tag'],
            sentAt: futureDate.toISOString()
        };
        
        // Mock the Task.createTask method to capture the task ID
        const originalCreateTask = Task.createTask;
        sandbox.stub(Task, 'createTask').callsFake(async (data) => {
            const result = await originalCreateTask.call(this, data);
            insertedTasks.push(result.id);
            return result;
        });
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        const response = res?.ok?.firstCall?.args[0];
        expect(response).to.exist;
        expect(response.data).to.exist;
        expect(response.data).to.have.property('id');

        // Verify that the notification was created in the database
        const createdNotification = await notificationCollection.findOne({
            _id: ObjectId(response.data.id)
        });
        
        expect(createdNotification).to.exist;
        
        // Store the ID for cleanup
        insertedNotifications.push(createdNotification._id.toString());
        
        // Verify notification properties
        expect(createdNotification.title.en).to.equal('Auto Notification Title');
        expect(createdNotification.body.en).to.equal('Auto Notification Body');
        expect(createdNotification.fullContent.en).to.equal('Auto Notification Full Content');
        expect(createdNotification.name).to.equal('Test Auto Notification');
        expect(createdNotification.channel).to.include('push');
        expect(createdNotification.type).to.equal('auto');
        expect(createdNotification.action).to.equal('request');
        expect(createdNotification.tags).to.include('auto-tag');
        
        // Verify that a task was created
        expect(Task.createTask.calledOnce).to.be.true;
        expect(eventStream.publishEvent.calledOnce).to.be.true;
        
        // Verify the task properties
        const createdTask = await taskCollection.findOne({
            'meta.id': createdNotification._id.toString(),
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
            title: { en: 'File Upload Title' },
            body: { en: 'File Upload Body' },
            fullContent: { en: 'File Upload Full Content' },
            name: 'Test File Upload Notification',
            channel: 'email',
            type: 'manual',
            action: 'request',
            tags: 'file-tag'
        };
        
        req.files = {
            file: {
                name: 'test-file.jpg',
                data: Buffer.from('test file content'),
                size: 1000,
                mimetype: 'image/jpeg'
            }
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(common.uploadFile.calledOnce).to.be.true;
        
        const response = res?.ok?.firstCall?.args[0];
        expect(response).to.exist;
        expect(response.data).to.exist;
        expect(response.data).to.have.property('id');

        // Verify that the notification was created in the database
        const createdNotification = await notificationCollection.findOne({
            _id: ObjectId(response.data.id)
        });

        expect(createdNotification).to.exist;
        
        // Store the ID for cleanup
        insertedNotifications.push(createdNotification._id.toString());
        
        // Verify notification properties
        expect(createdNotification.target.file).to.exist;
        expect(createdNotification.target.file.Key).to.equal('test-key');
        expect(createdNotification.target.file.Bucket).to.equal('test-bucket');
        expect(createdNotification.target.file.name).to.equal('test-file.jpg');
    });

    it('should handle client and user targets', async () => {
        // Arrange
        req.body = {
            title: { en: 'Target Test Title' },
            body: { en: 'Target Test Body' },
            fullContent: { en: 'Target Test Full Content' },
            name: 'Test Target Notification',
            channel: JSON.stringify(['email']),
            type: 'manual',
            action: 'request',
            tags: 'target-tag',
            cliTarget: JSON.stringify(['client1', 'client2']),
            usrTarget: JSON.stringify(['user1', 'user2']),
            userTypeTarget: 'customer'
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;

        const response = res?.ok?.firstCall?.args[0];
        expect(response).to.exist;
        expect(response.data).to.exist;
        expect(response.data).to.have.property('id');
        
        // Verify that the notification was created in the database
        const createdNotification = await notificationCollection.findOne({
            _id: ObjectId(response.data.id)
        });
        
        expect(createdNotification).to.exist;
        
        // Store the ID for cleanup
        insertedNotifications.push(createdNotification._id.toString());
        
        // Verify notification properties
        expect(createdNotification.target).to.exist;
        expect(createdNotification.target.client).to.deep.equal(['client1', 'client2']);
        expect(createdNotification.target.user).to.deep.equal(['user1', 'user2']);
        expect(createdNotification.target.userType).to.equal('customer');
    });

    it('should handle cmd object and set action property', async () => {
        // Arrange
        req.body = {
            title: { en: 'CMD Test Title' },
            body: { en: 'CMD Test Body' },
            fullContent: { en: 'CMD Test Full Content' },
            name: 'Test CMD Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
            tags: ['cmd-tag'],
            cmd: {
                param1: 'value1',
                param2: 'value2'
            }
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res?.ok?.firstCall?.args[0];
        expect(response).to.exist;
        expect(response.data).to.exist;
        expect(response.data).to.have.property('id');

        // Verify that the notification was created in the database
        const createdNotification = await notificationCollection.findOne({
            _id: ObjectId(response.data.id)
        });

        expect(createdNotification).to.exist;
        
        // Store the ID for cleanup
        insertedNotifications.push(createdNotification._id.toString());
        
        // Verify notification properties
        expect(createdNotification.cmd).to.exist;
        expect(createdNotification.cmd.action).to.equal('request');
        expect(createdNotification.cmd.param1).to.equal('value1');
        expect(createdNotification.cmd.param2).to.equal('value2');
    });

    it('should handle image data', async () => {
        // Arrange
        req.body = {
            title: { en: 'Image Test Title' },
            body: { en: 'Image Test Body' },
            fullContent: { en: 'Image Test Full Content' },
            name: 'Test Image Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
            tags: ['image-tag'],
            image: { data: 'base64-image-data' }
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;

        const response = res?.ok?.firstCall?.args[0];
        expect(response).to.exist;
        expect(response.data).to.exist;
        expect(response.data).to.have.property('id');
        
        // Verify that the notification was created in the database
        const createdNotification = await notificationCollection.findOne({
            _id: ObjectId(response.data.id)
        });

        expect(createdNotification).to.exist;
        
        // Store the ID for cleanup
        insertedNotifications.push(createdNotification._id.toString());
        
        // Verify notification properties
        expect(createdNotification.icon).to.equal('base64-image-data');
    });

    it('should use default flag if not provided', async () => {
        // Arrange
        req.body = {
            title: { en: 'Flag Test Title' },
            body: { en: 'Flag Test Body' },
            fullContent: { en: 'Flag Test Full Content' },
            name: 'Test Flag Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
            tags: ['flag-tag']
            // No flag provided, should use default
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res?.ok?.firstCall?.args[0];
        expect(response).to.exist;
        expect(response.data).to.exist;
        expect(response.data).to.have.property('id');

        // Verify that the notification was created in the database
        const createdNotification = await notificationCollection.findOne({
            _id: ObjectId(response.data.id)
        });
        
        expect(createdNotification).to.exist;
        
        // Store the ID for cleanup
        insertedNotifications.push(createdNotification._id.toString());
        
        // Verify notification properties
        expect(createdNotification.flag).to.equal(Firebase.FLAG.SYSTEM_MESSAGE);
    });

        
    it('should return invalidParams if title is missing', async () => {
        // Arrange - missing title
        req.body = {
            // title is missing en
            title: { },
            body: { en: 'Missing Title Body' },
            fullContent: { en: 'Missing Title Full Content' },
            name: 'Missing Title Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams if body is missing', async () => {
        // Arrange - missing body
        req.body = {
            title: { en: 'Missing Body Title' },
            // body is missing en
            body: { },
            fullContent: { en: 'Missing Body Full Content' },
            name: 'Missing Body Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams if name is missing', async () => {
        // Arrange - missing name
        req.body = {
            title: { en: 'Missing Name Title' },
            body: { en: 'Missing Name Body' },
            fullContent: { en: 'Missing Name Full Content' },
            // name is missing
            channel: ['email'],
            type: 'manual',
            action: 'request',
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams if channel is missing', async () => {
        // Arrange - missing channel
        req.body = {
            title: { en: 'Missing Channel Title' },
            body: { en: 'Missing Channel Body' },
            fullContent: { en: 'Missing Channel Full Content' },
            name: 'Missing Channel Notification',
            // channel is missing
            type: 'manual',
            action: 'request',
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams if type is missing', async () => {
        // Arrange - missing type
        req.body = {
            title: { en: 'Missing Type Title' },
            body: { en: 'Missing Type Body' },
            fullContent: { en: 'Missing Type Full Content' },
            name: 'Missing Type Notification',
            channel: ['email'],
            // type is missing
            action: 'request',
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams if action is missing', async () => {
        // Arrange - missing action
        req.body = {
            title: { en: 'Missing Action Title' },
            body: { en: 'Missing Action Body' },
            fullContent: { en: 'Missing Action Full Content' },
            name: 'Missing Action Notification',
            channel: ['email'],
            type: 'manual'
            // action is missing
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams if fullContent is missing', async () => {
        // Arrange - missing fullContent
        req.body = {
            title: { en: 'Missing FullContent Title' },
            body: { en: 'Missing FullContent Body' },
            // fullContent is missing en
            fullContent: { },
            name: 'Missing FullContent Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return invalidParams if sentAt is missing for auto type notification', async () => {
        // Arrange - missing sentAt for auto type
        req.body = {
            title: { en: 'Missing SentAt Title' },
            body: { en: 'Missing SentAt Body' },
            fullContent: { en: 'Missing SentAt Full Content' },
            name: 'Missing SentAt Notification',
            channel: ['email'],
            type: 'auto',
            action: 'request',
            // sentAt is missing and type is auto
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return invalidParams if channel JSON parsing fails', async () => {
        // Arrange - invalid JSON for channel
        req.body = {
            title: { en: 'Invalid Channel JSON Title' },
            body: { en: 'Invalid Channel JSON Body' },
            fullContent: { en: 'Invalid Channel JSON Full Content' },
            name: 'Invalid Channel JSON Notification',
            channel: '{invalid-json}', // Invalid JSON
            type: 'manual',
            action: 'request',
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    // Test for invalid JSON in client target field
    it('should return invalidParams if client target JSON parsing fails', async () => {
        // Arrange - invalid JSON for cliTarget
        req.body = {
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
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    // Test for invalid JSON in user target field 
    it('should return invalidParams if user target JSON parsing fails', async () => {
        // Arrange - invalid JSON for usrTarget
        req.body = {
            title: { en: 'Invalid User Target JSON Title' },
            body: { en: 'Invalid User Target JSON Body' },
            fullContent: { en: 'Invalid User Target JSON Full Content' },
            name: 'Invalid User Target JSON Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
            usrTarget: '{invalid-json}' // Invalid JSON
        };
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

        // Test for incomplete S3 response without 'all' property
    it('should return error if file upload returns incomplete response', async () => {
        // Arrange
        req.body = {
            title: { en: 'Upload Error Title - Incomplete Response' },
            body: { en: 'Upload Error Body' },
            fullContent: { en: 'Upload Error Full Content' },
            name: 'Upload Error Notification - Incomplete Response',
            channel: ['email'],
            type: 'manual',
            action: 'request',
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
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    // Test for S3 response with missing Key property
    it('should return error if file upload returns response without Key', async () => {
        // Arrange
        req.body = {
            title: { en: 'Upload Error Title - Missing Key' },
            body: { en: 'Upload Error Body' },
            fullContent: { en: 'Upload Error Full Content' },
            name: 'Upload Error Notification - Missing Key',
            channel: ['email'],
            type: 'manual',
            action: 'request',
        };
        
        req.files = {
            file: {
                name: 'test-file.jpg',
                data: Buffer.from('test file content'),
                size: 1000,
                mimetype: 'image/jpeg'
            }
        };
        
        // Stub uploadFile to return response with missing Key
        common.uploadFile.restore();
        sandbox.stub(common, 'uploadFile').resolves({
            all: {
                // Missing Key
                Bucket: 'test-bucket',
                Location: 'https://example.com/test-key'
            }
        });
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    // Test for S3 response with missing Bucket property
    it('should return error if file upload returns response without Bucket', async () => {
        // Arrange
        req.body = {
            title: { en: 'Upload Error Title - Missing Bucket' },
            body: { en: 'Upload Error Body' },
            fullContent: { en: 'Upload Error Full Content' },
            name: 'Upload Error Notification - Missing Bucket',
            channel: ['email'],
            type: 'manual',
            action: 'request',
        };
        
        req.files = {
            file: {
                name: 'test-file.jpg',
                data: Buffer.from('test file content'),
                size: 1000,
                mimetype: 'image/jpeg'
            }
        };
        
        // Stub uploadFile to return response with missing Bucket
        common.uploadFile.restore();
        sandbox.stub(common, 'uploadFile').resolves({
            all: {
                Key: 'test-key',
                // Missing Bucket
                Location: 'https://example.com/test-key'
            }
        });
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    // Test for file upload throwing an error
    it('should return serverError if file upload throws an error', async () => {
        // Arrange
        req.body = {
            title: { en: 'Upload Error Title - Exception' },
            body: { en: 'Upload Error Body' },
            fullContent: { en: 'Upload Error Full Content' },
            name: 'Upload Error Notification - Exception',
            channel: ['email'],
            type: 'manual',
            action: 'request',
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
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle database error when creating notification', async () => {
        // Arrange
        req.body = {
            title: { en: 'DB Error Title' },
            body: { en: 'DB Error Body' },
            fullContent: { en: 'DB Error Full Content' },
            name: 'DB Error Notification',
            channel: ['email'],
            type: 'manual',
            action: 'request',
        };
        
        sandbox.stub(Notification, 'create').throws(new Error('Database error'));
        
        // Act
        await NotificationController.createNotification(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    })
});