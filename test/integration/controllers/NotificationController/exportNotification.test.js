const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/NotificationController/exportNotification.test.js

describe('Core/NotificationController.exportNotification', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let insertedNotifications = [];

    before(async () => {
        // Get the collection to interact directly with the database
        notificationCollection = Notification.getDatastore().manager.collection(Notification.tableName);
        
        // Insert some template notifications for testing export
        const templates = [
            {
                code: 'NTF-TEMP-' + Date.now() + '-1',
                title: { en: 'Template 1 Title' },
                body: { en: 'Template 1 Body' },
                fullContent: { en: 'Template 1 Full Content' },
                name: 'Template 1',
                channel: ['email'],
                tags: ['template', 'test'],
                type: 'auto',
                ctg: 'tmp',
                action: 'workflow',
                createdBy: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                },
                createdAt: new Date(moment().subtract(2, 'days').toISOString())
            },
            {
                code: 'NTF-TEMP-' + Date.now() + '-2',
                title: { en: 'Template 2 Title' },
                body: { en: 'Template 2 Body' },
                fullContent: { en: 'Template 2 Full Content' },
                name: 'Template 2',
                channel: ['push'],
                tags: ['template', 'important'],
                type: 'auto',
                ctg: 'tmp',
                action: 'notification',
                flag: 'high_importance',
                createdBy: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                },
                createdAt: new Date(moment().subtract(1, 'days').toISOString())
            }
        ];
        
        // Insert templates and save IDs for cleanup
        const results = await notificationCollection.insertMany(templates);
        
        // Store inserted IDs for cleanup
        Object.values(results.insertedIds).forEach(id => {
            insertedNotifications.push(id);
        });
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
            serverError: sandbox.stub().returns({})
        };
        
        // Stub common functions that might be used in listNtfTemplate
        sandbox.stub(Language, 'getDefaultLang').resolves({ code: 'en' });
        
        // Stub exportFile.genFile
        sandbox.stub(exportFile, 'genFile').callsFake(async (options) => {
            return {
                filePath: '/tmp/notification-export.xlsx',
                fileName: 'notification-export.xlsx',
                url: 'https://example.com/notification-export.xlsx'
            };
        });
        
        // Stub log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile');
    });

    afterEach(() => {
        // Restore all stubbed methods
        sandbox.restore();
    });

    after(async () => {
        // Clean up by deleting any notifications created during testing
        if (insertedNotifications.length > 0) {
            await notificationCollection.deleteMany({
                _id: { $in: insertedNotifications }
            });
            insertedNotifications = [];
        }
    });

    it('should export notification templates successfully', async () => {
        // Act
        await NotificationController.exportNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;
        
        // Verify that the exported data has the expected format
        const exportData = res.ok.firstCall.args[0];
        expect(exportData).to.exist;
        expect(exportData).to.have.property('filePath');
        expect(exportData).to.have.property('fileName');
        expect(exportData).to.have.property('url');
        
        // Verify that exportFile.genFile was called with correct parameters
        expect(exportFile.genFile.calledOnce).to.be.true;
        
        const genFileOptions = exportFile.genFile.firstCall.args[0];
        expect(genFileOptions).to.exist;
        expect(genFileOptions.data).to.be.an('array');
    });

    it('should handle errors from listNtfTemplate', async () => {
        // Stub listNtfTemplate to throw an error
        sandbox.stub(NotificationController, 'listNtfTemplate').rejects(new Error('Template listing error'));
        
        // Act
        await NotificationController.exportNotification(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify error logging
        expect(log.logFile.calledOnce).to.be.true;
        
        const logArgs = log.logFile.firstCall.args;
        expect(logArgs[0]).to.equal('NotificationController');
        expect(logArgs[1]).to.equal('exportNotification');
        expect(logArgs[2]).to.equal('Export notification FAIL !!!');
        expect(logArgs[3].message).to.equal('Template listing error');
        
        // Verify the error message in response
        const errorResponse = res.serverError.firstCall.args[0];
        expect(errorResponse).to.exist;
        expect(errorResponse.message).to.equal('Template listing error');
    });

    it('should handle errors from genFile', async () => {
        // Restore and re-stub exportFile.genFile to throw an error
        exportFile.genFile.restore();
        sandbox.stub(exportFile, 'genFile').rejects(new Error('File generation error'));
        
        // Act
        await NotificationController.exportNotification(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify error logging
        expect(log.logFile.calledOnce).to.be.true;
        
        const logArgs = log.logFile.firstCall.args;
        expect(logArgs[0]).to.equal('NotificationController');
        expect(logArgs[1]).to.equal('exportNotification');
        expect(logArgs[2]).to.equal('Export notification FAIL !!!');
        expect(logArgs[3].message).to.equal('File generation error');
        
        // Verify the error message in response
        const errorResponse = res.serverError.firstCall.args[0];
        expect(errorResponse).to.exist;
        expect(errorResponse.message).to.equal('File generation error');
    });

    it('should export empty template list when no templates exist', async () => {
				// Arrange
				// Stub listNtfTemplate to return no templates
				sandbox.stub(NotificationController, 'listNtfTemplate').resolves({
						ntfs: [],
						count: 0
				});
        
        // Act
        await NotificationController.exportNotification(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;
        
        // Verify exportFile.genFile was called with empty data
        expect(exportFile.genFile.calledOnce).to.be.true;
        
        const genFileOptions = exportFile.genFile.firstCall.args[0];
        expect(genFileOptions).to.exist;
        expect(genFileOptions.data).to.be.an('array');
        expect(genFileOptions.data.length).to.equal(0);
    });
});