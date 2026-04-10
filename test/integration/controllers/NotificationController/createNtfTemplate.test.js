const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/Core/createNtfTemplate.test.js

describe('Core/NotificationController.createNtfTemplate', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let insertedNotifications = [];

    before(async () => {
        // Get the collection to interact directly with the database
        notificationCollection = Notification.getDatastore().manager.collection(Notification.tableName);
    });

    beforeEach(() => {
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
            invalidParams: sandbox.stub().returns({}),
            badRequest: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };

        // Stub the common.createCode function
        sandbox.stub(common, 'createCode').returns('NTF123456789012345');
        
        // Stub the Language.getDefaultLang function
        sandbox.stub(Language, 'getDefaultLang').resolves({code: 'en'});
    });

    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore();
        
        // Clean up by deleting any notifications created during tests
        if (insertedNotifications.length > 0) {
            for (const id of insertedNotifications) {
                await notificationCollection.deleteOne({ _id: new ObjectId(id) });
            }
            insertedNotifications = [];
        }
    });

    it('should create a notification template successfully', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test Template Title' },
            body: { en: 'Test Template Body' },
            fullContent: { en: 'Test Template Full Content' },
            name: 'Test Notification Template',
            channel: [{ id: 'email' }, { id: 'sms' }],
            action: 'request',
            tags: ['test-tag']
        };
        
        // Act
        await NotificationController.createNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Get the created notification from response
        const responseData = res.ok.firstCall.args[0].data;
        expect(responseData).to.exist;
        expect(responseData.id).to.exist;
        
        // Save ID for cleanup
        insertedNotifications.push(responseData.id);
        
        // Verify that the notification was created in the database
        const createdNotification = await notificationCollection.findOne({
            _id: new ObjectId(responseData.id)
        });
        
        expect(createdNotification).to.exist;
        expect(createdNotification.title.en).to.equal('Test Template Title');
        expect(createdNotification.body.en).to.equal('Test Template Body');
        expect(createdNotification.fullContent.en).to.equal('Test Template Full Content');
        expect(createdNotification.name).to.equal('Test Notification Template');
        expect(createdNotification.channel).to.include.members(['email', 'sms']);
        expect(createdNotification.type).to.equal('auto');
        expect(createdNotification.ctg).to.equal('tmp');
        expect(createdNotification.action).to.equal('request');
        expect(createdNotification.createdBy.id).to.equal('test-user-id');
        expect(createdNotification.createdBy.name).to.equal('Test User');
    });

    		// Test each required field separately
		it('should return invalidParams if title is missing', async () => {
				// Arrange - missing title
				req.body = {
						body: { en: 'Test Body' },
						title: { fr: 'Titre de test' }, // Missing 'en'
						fullContent: { en: 'Test Full Content' },
						name: 'Test Template',
						channel: [{ id: 'email' }],
						action: 'requestn'
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});
		
		it('should return invalidParams if body is missing', async () => {
				// Arrange - missing body
				req.body = {
						title: { en: 'Test Title' },
						body: { fr: 'Corps de test' }, // Missing 'en'
						fullContent: { en: 'Test Full Content' },
						name: 'Test Template',
						channel: [{ id: 'email' }],
						action: 'requestn'
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});
		
		it('should return invalidParams if name is missing', async () => {
				// Arrange - missing name
				req.body = {
						title: { en: 'Test Title' },
						body: { en: 'Test Body' },
						fullContent: { en: 'Test Full Content' },
						channel: [{ id: 'email' }],
						action: 'requestn'
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});
		
		it('should return invalidParams if channel is missing', async () => {
				// Arrange - missing channel
				req.body = {
						title: { en: 'Test Title' },
						body: { en: 'Test Body' },
						fullContent: { en: 'Test Full Content' },
						name: 'Test Template',
						action: 'requestn'
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});
		
		it('should return invalidParams if action is missing', async () => {
				// Arrange - missing action
				req.body = {
						title: { en: 'Test Title' },
						body: { en: 'Test Body' },
						fullContent: { en: 'Test Full Content' },
						name: 'Test Template',
						channel: [{ id: 'email' }]
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});
		
		it('should return invalidParams if fullContent is missing', async () => {
				// Arrange - missing fullContent
				req.body = {
						title: { en: 'Test Title' },
						body: { en: 'Test Body' },
						fullContent: { fr: 'Contenu complet de test' }, // Missing 'en'
						name: 'Test Template',
						channel: [{ id: 'email' }],
						action: 'requestn'
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});
		
		it('should return invalidParams if title is empty for default language', async () => {
				// Arrange - empty title for default language
				req.body = {
						title: { fr: 'Titre de test' }, // Missing 'en'
						body: { en: 'Test Body' },
						fullContent: { en: 'Test Full Content' },
						name: 'Test Template',
						channel: [{ id: 'email' }],
						action: 'requestn'
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});
		
		it('should return invalidParams if body is empty for default language', async () => {
				// Arrange - empty body for default language
				req.body = {
						title: { en: 'Test Title' },
						body: { fr: 'Corps de test' }, // Missing 'en'
						fullContent: { en: 'Test Full Content' },
						name: 'Test Template',
						channel: [{ id: 'email' }],
						action: 'requestn'
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});
		
		it('should return invalidParams if fullContent is empty for default language', async () => {
				// Arrange - empty fullContent for default language
				req.body = {
						title: { en: 'Test Title' },
						body: { en: 'Test Body' },
						fullContent: { fr: 'Contenu complet de test' }, // Missing 'en'
						name: 'Test Template',
						channel: [{ id: 'email' }],
						action: 'requestn'
				};
				
				// Act
				await NotificationController.createNtfTemplate(req, res);
				
				// Assert
				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});

    it('should return bad request when push channel is used without flag', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test Title' },
            body: { en: 'Test Body' },
            fullContent: { en: 'Test Full Content' },
            name: 'Test Template',
            channel: [{ id: 'push' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.createNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
    });

    it('should correctly process string tags', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test Tags Title' },
            body: { en: 'Test Tags Body' },
            fullContent: { en: 'Test Tags Full Content' },
            name: 'Test Tags Template',
            channel: [{ id: 'email' }],
            action: 'request',
            tags: JSON.stringify(['tag1', 'tag2'])
        };
        
        // Act
        await NotificationController.createNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the created notification
        const responseData = res.ok.firstCall.args[0].data;
        insertedNotifications.push(responseData.id);
        
        // Verify tags in database
        const createdNotification = await notificationCollection.findOne({
            _id: new ObjectId(responseData.id)
        });
        
        expect(createdNotification.tags).to.deep.equal(['tag1', 'tag2']);
    });

    it('should handle icon and image data', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test Media Title' },
            body: { en: 'Test Media Body' },
            fullContent: { en: 'Test Media Full Content' },
            name: 'Test Media Template',
            channel: [{ id: 'email' }],
            action: 'request',
            icon: { data: 'test-icon-data' },
            image: { data: 'test-image-data' }
        };
        
        // Act
        await NotificationController.createNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the created notification
        const responseData = res.ok.firstCall.args[0].data;
        insertedNotifications.push(responseData.id);
        
        // Verify icon and image in database
        const createdNotification = await notificationCollection.findOne({
            _id: new ObjectId(responseData.id)
        });
        
        expect(createdNotification.icon).to.equal('test-icon-data');
        expect(createdNotification.image).to.equal('test-image-data');
    });

    it('should handle additional properties', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test Properties Title' },
            body: { en: 'Test Properties Body' },
            fullContent: { en: 'Test Properties Full Content' },
            name: 'Test Properties Template',
            channel: [{ id: 'email' }],
            action: 'request',
            needSecured: true,
            needHidden: false,
            priority: 'high',
            voiceContent: 'Voice content for this notification',
            cmd: { param1: 'value1' }
        };
        
        // Act
        await NotificationController.createNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the created notification
        const responseData = res.ok.firstCall.args[0].data;
        insertedNotifications.push(responseData.id);
        
        // Verify properties in database
        const createdNotification = await notificationCollection.findOne({
            _id: new ObjectId(responseData.id)
        });
        
        expect(createdNotification.needSecured).to.be.true;
        expect(createdNotification.needHidden).to.be.false;
        expect(createdNotification.priority).to.equal('high');
        expect(createdNotification.voiceContent).to.equal('Voice content for this notification');
        expect(createdNotification.cmd).to.have.property('action', 'request');
        expect(createdNotification.cmd).to.have.property('param1', 'value1');
    });

    it('should set cmd.action property when cmd is provided', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test CMD Title' },
            body: { en: 'Test CMD Body' },
            fullContent: { en: 'Test CMD Full Content' },
            name: 'Test CMD Template',
            channel: [{ id: 'email' }],
            action: 'request',
            cmd: { param1: 'value1' }
        };
        
        // Act
        await NotificationController.createNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the created notification
        const responseData = res.ok.firstCall.args[0].data;
        insertedNotifications.push(responseData.id);
        
        // Verify cmd in database
        const createdNotification = await notificationCollection.findOne({
            _id: new ObjectId(responseData.id)
        });
        
        expect(createdNotification.cmd).to.have.property('action', 'request');
        expect(createdNotification.cmd).to.have.property('param1', 'value1');
    });

    it('should handle JSON parsing error for tags', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test Invalid Tags Title' },
            body: { en: 'Test Invalid Tags Body' },
            fullContent: { en: 'Test Invalid Tags Full Content' },
            name: 'Test Invalid Tags Template',
            channel: [{ id: 'email' }],
            action: 'request',
            tags: '{invalid-json}'
        };
        
        // Act
        await NotificationController.createNtfTemplate(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle database error when creating template', async () => {
        // Arrange
        req.body = {
            title: { en: 'Test Error Title' },
            body: { en: 'Test Error Body' },
            fullContent: { en: 'Test Error Full Content' },
            name: 'Test Error Template',
            channel: [{ id: 'email' }],
            action: 'requestn'
        };
        
        // Mock Notification.create to throw an error
				sandbox.stub(Notification, 'create').rejects(new Error('Database error'));
        
        // Act
        await NotificationController.createNtfTemplate(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify error message
        const errorArgs = res.serverError.firstCall.args[0];
        expect(errorArgs.message).to.equal('Database error');
    });
});