const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/NotificationController/deleteNtfTemplate.test.js

describe('Core/NotificationController.deleteNtfTemplate', () => {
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
        
        // Create a test notification template in the database
        const templateData = {
            code: 'NTF-TEMP-' + Date.now(),
            title: { en: 'Test Template Title' },
            body: { en: 'Test Template Body' },
            fullContent: { en: 'Test Template Full Content' },
            name: 'Test Template Name',
            channel: ['email'],
            tags: ['test-tag'],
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
        
        // Stub log.logFile to prevent actual logging during tests
        sandbox.stub(log, 'logFile').returns();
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

    it('should delete a notification template successfully', async () => {
        // Arrange
        req.body = {
            nId: templateNotification.id
        };
        
        // Act
        await NotificationController.deleteNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify the notification was actually deleted from the database
        const deletedNotification = await notificationCollection.findOne({ 
            _id: templateNotification._id 
        });
        expect(deletedNotification).to.be.null;
    });

    it('should return badRequest if nId is not provided', async () => {
        // Arrange
        req.body = {}; // No nId
        
        // Act
        await NotificationController.deleteNtfTemplate(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return serverError if deletion fails', async () => {
        // Arrange
        req.body = {
            nId: templateNotification.id
        };
        
        // Stub Notification.delete to reject with an error
        const error = new Error('Database deletion error');
        sandbox.stub(Notification, 'delete').rejects(error);
        
        // Act
        await NotificationController.deleteNtfTemplate(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify the error message
        const errorArg = res.serverError.firstCall.args[0];
        expect(errorArg.message).to.equal('Database deletion error');
        
        // Verify log.logFile was called with the error
        expect(log.logFile.calledOnce).to.be.true;
        const logArgs = log.logFile.firstCall.args;
        expect(logArgs[0]).to.equal('NotificationController');
        expect(logArgs[1]).to.equal('deleteNtfTemplate');
        expect(logArgs[2]).to.equal('Delete notification template FAIL !!!');
        expect(logArgs[3].message).to.equal('Database deletion error');
    });

    it('should not return error if template does not exist', async () => {
        // Arrange
        req.body = {
            nId: new ObjectId().toString() // A non-existent ID
        };
        
        // Act
        await NotificationController.deleteNtfTemplate(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
});