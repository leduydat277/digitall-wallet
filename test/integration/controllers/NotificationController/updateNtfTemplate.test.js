const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/Core/updateNtfTemplate.test.js

describe('Core/NotificationController.updateNtfTemplate', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let insertedNotifications = [];
    let templateNotification; // Will hold the template created for testing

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
            badRequest: sandbox.stub().returns({}),
            notFound: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };

        // Stub the Language.getDefaultLang function
        sandbox.stub(Language, 'getDefaultLang').resolves({code: 'en'});
        
        // Stub the lodash includes function
        sandbox.stub(_, 'includes').callsFake((arr, val) => {
            if (Array.isArray(arr)) {
                return arr.includes(val);
            }
            return false;
        });
        
        // Create a test notification template in the database
        const templateData = {
            code: 'NTF-TEMP-' + Date.now(),
            title: { en: 'Original Template Title' },
            body: { en: 'Original Template Body' },
            fullContent: { en: 'Original Template Full Content' },
            name: 'Original Template Name',
            channel: ['email'],
            tags: ['original-tag'],
            type: 'auto',
            ctg: 'tmp',
            action: 'request',
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            },
            createdAt: new Date()
        };
        
        const result = await notificationCollection.insertOne(templateData);
        templateNotification = await notificationCollection.findOne({ _id: result.insertedId });
        templateNotification.id = templateNotification._id.toString();
        
        insertedNotifications.push(templateNotification._id);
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

    it('should update a notification template successfully', async () => {
        // Arrange
        req.body = {
            id: templateNotification.id,
            title: { en: 'Updated Template Title' },
            content: { en: 'Updated Template Body' },
            fullContent: { en: 'Updated Template Full Content' },
            name: 'Original Template Name', // Same name to skip name check
            channel: [{ id: 'email' }, { id: 'sms' }],
            tags: ['updated-tag'],
            action: 'request',
            desc: 'Updated description',
            priority: 'high'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify the notification was updated in the database
        const updatedTemplate = await notificationCollection.findOne({ _id: templateNotification._id });
        
        expect(updatedTemplate).to.exist;
        expect(updatedTemplate.title.en).to.equal('Updated Template Title');
        expect(updatedTemplate.body.en).to.equal('Updated Template Body');
        expect(updatedTemplate.fullContent.en).to.equal('Updated Template Full Content');
        expect(updatedTemplate.name).to.equal('Original Template Name');
        expect(updatedTemplate.channel).to.deep.equal(['email', 'sms']);
        expect(updatedTemplate.tags).to.deep.equal(['updated-tag']);
        expect(updatedTemplate.action).to.equal('request');
        expect(updatedTemplate.desc).to.equal('Updated description');
        expect(updatedTemplate.priority).to.equal('high');
        
        // Verify updatedBy was set
        expect(updatedTemplate.updatedBy).to.exist;
        expect(updatedTemplate.updatedBy.id).to.equal('test-user-id');
        expect(updatedTemplate.updatedBy.name).to.equal('Test User');
        expect(updatedTemplate.updatedBy.roles).to.deep.equal(['admin']);
    });

    it('should handle icon and image data', async () => {
        // Arrange
        req.body = {
            id: templateNotification.id,
            title: { en: 'Icon Test Title' },
            content: { en: 'Icon Test Body' },
            fullContent: { en: 'Icon Test Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request',
            icon: 'updated-icon-data',
            image: 'updated-image-data'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated in the database
        const updatedTemplate = await notificationCollection.findOne({ _id: templateNotification._id });
        
        expect(updatedTemplate).to.exist;
        expect(updatedTemplate.icon).to.equal('updated-icon-data');
        expect(updatedTemplate.image).to.equal('updated-image-data');
    });

    it('should handle change to template name that does not already exist', async () => {
        // Arrange
        req.body = {
            id: templateNotification.id,
            title: { en: 'Name Change Title' },
            content: { en: 'Name Change Body' },
            fullContent: { en: 'Name Change Full Content' },
            name: 'New Template Name', // Changed name
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated in the database
        const updatedTemplate = await notificationCollection.findOne({ _id: templateNotification._id });
        
        expect(updatedTemplate).to.exist;
        expect(updatedTemplate.name).to.equal('New Template Name');
    });

    it('should return serverError if new name already exists', async () => {
        // Arrange - create a second template with a different name
        const secondTemplate = {
            code: 'NTF-TEMP2-' + Date.now(),
            title: { en: 'Second Template Title' },
            body: { en: 'Second Template Body' },
            fullContent: { en: 'Second Template Full Content' },
            name: 'Second Template Name',
            channel: ['email'],
            tags: ['second-tag'],
            type: 'auto',
            ctg: 'tmp',
            action: 'request',
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            },
            createdAt: new Date()
        };
        
        const result = await notificationCollection.insertOne(secondTemplate);
        insertedNotifications.push(result.insertedId);
        
        // Now try to update first template with the second one's name
        req.body = {
            id: templateNotification.id,
            title: { en: 'Duplicate Name Title' },
            content: { en: 'Duplicate Name Body' },
            fullContent: { en: 'Duplicate Name Full Content' },
            name: 'Second Template Name', // Name that already exists
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify the error message
        const errorMessage = res.serverError.firstCall.args[0];
        expect(errorMessage.message).to.equal('Duplicate Data');
    });

    it('should return badRequest when push channel is used without flag', async () => {
        // Arrange
        req.body = {
            id: templateNotification.id,
            title: { en: 'Push Channel Title' },
            content: { en: 'Push Channel Body' },
            fullContent: { en: 'Push Channel Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'push' }], // Push channel without flag
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return badRequest if id is missing', async () => {
        // Arrange - missing id
        req.body = {
            // id is missing
            title: { en: 'Missing ID Title' },
            content: { en: 'Missing ID Body' },
            fullContent: { en: 'Missing ID Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if channel is missing', async () => {
        // Arrange - missing channel
        req.body = {
            id: templateNotification.id,
            title: { en: 'Missing Channel Title' },
            content: { en: 'Missing Channel Body' },
            fullContent: { en: 'Missing Channel Full Content' },
            name: 'Original Template Name',
            // channel is missing
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if action is missing', async () => {
        // Arrange - missing action
        req.body = {
            id: templateNotification.id,
            title: { en: 'Missing Action Title' },
            content: { en: 'Missing Action Body' },
            fullContent: { en: 'Missing Action Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }]
            // action is missing
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if name is missing', async () => {
        // Arrange - missing name
        req.body = {
            id: templateNotification.id,
            title: { en: 'Missing Name Title' },
            content: { en: 'Missing Name Body' },
            fullContent: { en: 'Missing Name Full Content' },
            // name is missing
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if title is empty for default language', async () => {
        // Arrange - empty title for default language
        req.body = {
            id: templateNotification.id,
            title: { fr: 'Titre de test' }, // Missing 'en'
            content: { en: 'Empty Title Lang Body' },
            fullContent: { en: 'Empty Title Lang Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if content is empty for default language', async () => {
        // Arrange - empty content for default language
        req.body = {
            id: templateNotification.id,
            title: { en: 'Empty Content Lang Title' },
            content: { fr: 'Corps de test' }, // Missing 'en'
            fullContent: { en: 'Empty Content Lang Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
    
    it('should return badRequest if fullContent is empty for default language', async () => {
        // Arrange - empty fullContent for default language
        req.body = {
            id: templateNotification.id,
            title: { en: 'Empty FullContent Lang Title' },
            content: { en: 'Empty FullContent Lang Body' },
            fullContent: { fr: 'Contenu complet de test' }, // Missing 'en'
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return notFound if template id does not exist', async () => {
        // Arrange
        req.body = {
            id: new ObjectId().toString(), // Non-existent ID
            title: { en: 'Not Found Title' },
            content: { en: 'Not Found Body' },
            fullContent: { en: 'Not Found Full Content' },
            name: 'Not Found Template',
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return badRequest if tags JSON parsing fails', async () => {
        // Arrange - invalid JSON for tags
        req.body = {
            id: templateNotification.id,
            title: { en: 'Invalid Tags JSON Title' },
            content: { en: 'Invalid Tags JSON Body' },
            fullContent: { en: 'Invalid Tags JSON Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request',
            tags: '{invalid-json}'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return badRequest if channel JSON parsing fails', async () => {
        // Arrange - invalid JSON for channel
        req.body = {
            id: templateNotification.id,
            title: { en: 'Invalid Channel JSON Title' },
            content: { en: 'Invalid Channel JSON Body' },
            fullContent: { en: 'Invalid Channel JSON Full Content' },
            name: 'Original Template Name',
            channel: '{invalid-json}',
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle additional properties like voiceContent and needSecured', async () => {
        // Arrange
        req.body = {
            id: templateNotification.id,
            title: { en: 'Additional Props Title' },
            content: { en: 'Additional Props Body' },
            fullContent: { en: 'Additional Props Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request',
            voiceContent: 'This is voice content',
            needSecured: true,
            needHidden: false
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated with the additional properties
        const updatedTemplate = await notificationCollection.findOne({ _id: templateNotification._id });
        
        expect(updatedTemplate).to.exist;
        expect(updatedTemplate.voiceContent).to.equal('This is voice content');
        expect(updatedTemplate.needSecured).to.be.true;
        expect(updatedTemplate.needHidden).to.be.false;
    });

    it('should handle cmd object and set action property', async () => {
        // Arrange
        req.body = {
            id: templateNotification.id,
            title: { en: 'CMD Object Title' },
            content: { en: 'CMD Object Body' },
            fullContent: { en: 'CMD Object Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request',
            cmd: {
                param1: 'value1',
                param2: 'value2'
            }
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated in the database
        const updatedTemplate = await notificationCollection.findOne({ _id: templateNotification._id });
        
        expect(updatedTemplate).to.exist;
        expect(updatedTemplate.cmd).to.exist;
        expect(updatedTemplate.cmd.param1).to.equal('value1');
        expect(updatedTemplate.cmd.param2).to.equal('value2');
        expect(updatedTemplate.action).to.equal('request');
    });

    it('should handle string channel conversion', async () => {
        // Arrange
        req.body = {
            id: templateNotification.id,
            title: { en: 'String Channel Title' },
            content: { en: 'String Channel Body' },
            fullContent: { en: 'String Channel Full Content' },
            name: 'Original Template Name',
            channel: JSON.stringify([{ id: 'email' }, { id: 'sms' }]),
            action: 'request'
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated in the database
        const updatedTemplate = await notificationCollection.findOne({ _id: templateNotification._id });
        
        expect(updatedTemplate).to.exist;
        expect(updatedTemplate.channel).to.deep.equal(['email', 'sms']);
    });

    it('should handle database error when updating template', async () => {
        // Arrange
        req.body = {
            id: templateNotification.id,
            title: { en: 'DB Error Title' },
            content: { en: 'DB Error Body' },
            fullContent: { en: 'DB Error Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request'
        };
        
        // Stub Notification.updateOne to throw an error
        sandbox.stub(Notification, 'updateOne').rejects(new Error('Database update error'));
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify error message
        const errorMessage = res.serverError.firstCall.args[0];
        expect(errorMessage.message).to.equal('Database update error');
    });

    it('should ignore null or undefined values in valueToSet', async () => {
        // Arrange - some fields are explicitly set to null or undefined
        req.body = {
            id: templateNotification.id,
            title: { en: 'Null Values Title' },
            content: { en: 'Null Values Body' },
            fullContent: { en: 'Null Values Full Content' },
            name: 'Original Template Name',
            channel: [{ id: 'email' }],
            action: 'request',
            desc: null,
            priority: undefined,
            icon: null
        };
        
        // Act
        await NotificationController.updateNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the notification was updated without the null/undefined values
        const updatedTemplate = await notificationCollection.findOne({ _id: templateNotification._id });
        
        expect(updatedTemplate).to.exist;
        // These fields should be updated
        expect(updatedTemplate.title.en).to.equal('Null Values Title');
        expect(updatedTemplate.body.en).to.equal('Null Values Body');
        
        // These fields should not exist or not be null (if they had previous values)
        expect(updatedTemplate.desc).to.not.equal(null);
        expect(updatedTemplate).to.not.have.property('priority');
    });
});