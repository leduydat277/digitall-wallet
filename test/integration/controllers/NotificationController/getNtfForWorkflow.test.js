const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/NotificationController/getNtfForWorkflow.test.js

describe('Core/NotificationController.getNtfForWorkflow', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let insertedNotifications = [];

    before(async () => {
        // Get direct access to the notification collection
        notificationCollection = Notification.getDatastore().manager.collection(Notification.tableName);
    });

    beforeEach(async () => {
        // Create a fresh sandbox before each test
        sandbox = sinon.createSandbox();
        
        // Set up the request and response objects
        req = {
            body: {}
        };
        
        res = {
            ok: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };
        
        // Stub log.logFile to prevent actual logging during tests
        sandbox.stub(log, 'logFile');
        
        // Insert test notifications for the workflow feature
        const notifications = [
            {
                code: 'NTF-WF-' + Date.now() + '-1',
                title: { en: 'Workflow 1 Title' },
                body: { en: 'Workflow 1 Body' },
                fullContent: { en: 'Workflow 1 Full Content' },
                name: 'Workflow 1 Notification',
                action: 'workflow',
                channel: ['email'],
                tags: ['workflow', 'test'],
                type: 'auto',
                ctg: 'ntf',
                status: 'created',
                createdAt: new Date(moment().subtract(2, 'days').toISOString())
            },
            {
                code: 'NTF-WF-' + Date.now() + '-2',
                title: { en: 'Workflow 2 Title' },
                body: { en: 'Workflow 2 Body' },
                fullContent: { en: 'Workflow 2 Full Content' },
                name: 'Workflow 2 Notification',
                action: 'workflow',
                channel: ['push'],
                tags: ['workflow', 'important'],
                type: 'auto',
                ctg: 'ntf',
                status: 'sent',
                createdAt: new Date(moment().subtract(1, 'days').toISOString())
            },
            {
                code: 'NTF-OTHER-' + Date.now(),
                title: { en: 'Non-Workflow Title' },
                body: { en: 'Non-Workflow Body' },
                fullContent: { en: 'Non-Workflow Full Content' },
                name: 'Non-Workflow Notification',
                action: 'notification', // Not 'workflow'
                channel: ['email'],
                tags: ['not-workflow'],
                type: 'auto',
                ctg: 'ntf',
                status: 'created',
                createdAt: new Date(moment().subtract(1, 'days').toISOString())
            }
        ];
        
        // Insert the notifications and keep track of IDs for cleanup
        const results = await Promise.all(
            notifications.map(notification => notificationCollection.insertOne(notification))
        );
        
        results.forEach(result => {
            insertedNotifications.push(result.insertedId);
        });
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

    it('should retrieve all workflow notifications', async () => {
        // Act
        await NotificationController.getNtfForWorkflow(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;
        
        // Check the response data
        const responseData = res.ok.firstCall.args[0];
        expect(responseData).to.exist;
        expect(responseData.data).to.be.an('array');
        
        // Should contain only workflow notifications
        expect(responseData.data.length).to.at.least(2);
        expect(responseData.data.every(n => n.action === 'workflow')).to.be.true;
        
        // Should include both workflow notifications we inserted
        const workflowNotifications = responseData.data.filter(n => n.name.includes('Workflow'));
        expect(workflowNotifications.length).to.equal(2);
        
        // Verify specific notification details
        const workflow1 = responseData.data.find(n => n.name === 'Workflow 1 Notification');
        const workflow2 = responseData.data.find(n => n.name === 'Workflow 2 Notification');
        
        expect(workflow1).to.exist;
        expect(workflow2).to.exist;
        
        expect(workflow1.title.en).to.equal('Workflow 1 Title');
        expect(workflow2.title.en).to.equal('Workflow 2 Title');
        
        expect(workflow1.status).to.equal('created');
        expect(workflow2.status).to.equal('sent');
    });

    it('should not include non-workflow notifications', async () => {
        // Act
        await NotificationController.getNtfForWorkflow(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Check the response data
        const responseData = res.ok.firstCall.args[0];
        expect(responseData).to.exist;
        expect(responseData.data).to.be.an('array');
        
        // Should not contain non-workflow notifications
        const nonWorkflowNotifications = responseData.data.filter(n => n.action !== 'workflow');
        expect(nonWorkflowNotifications.length).to.equal(0);
        
        // Specifically check for our non-workflow test notification
        const nonWorkflowNotification = responseData.data.find(n => n.name === 'Non-Workflow Notification');
        expect(nonWorkflowNotification).to.be.undefined;
    });

    it('should handle database errors gracefully', async () => {
        // Force an error by stubbing Notification.find to throw
        sandbox.stub(Notification, 'find').throws(new Error('Database connection error'));
        
        // Act
        await NotificationController.getNtfForWorkflow(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify error logging
        expect(log.logFile.calledOnce).to.be.true;
        const logArgs = log.logFile.firstCall.args;
        expect(logArgs[0]).to.equal('NotificationController');
        expect(logArgs[1]).to.equal('getNtfForWorkflow');
        expect(logArgs[2]).to.equal('ERROR');
        expect(logArgs[3]).to.include('Database connection error');
    });

    it('should include notification IDs in the response', async () => {
        // Act
        await NotificationController.getNtfForWorkflow(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Check the response data
        const responseData = res.ok.firstCall.args[0];
        expect(responseData).to.exist;
        expect(responseData.data).to.be.an('array');
        
        // Each notification should have an ID
        responseData.data.forEach(notification => {
            expect(notification).to.have.property('id');
            expect(notification.id).to.be.a('string');
        });
    });

    it('should correctly format the response structure', async () => {
        // Act
        await NotificationController.getNtfForWorkflow(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify response structure
        const responseData = res.ok.firstCall.args[0];
        expect(responseData).to.have.property('data');
        expect(responseData.data).to.be.an('array');
        
        // Should not have other properties
        expect(Object.keys(responseData).length).to.equal(1);
    });
});