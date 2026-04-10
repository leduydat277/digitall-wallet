const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/Core/findNtfTemplates.test.js

describe('Core/NotificationController.findNtfTemplates', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let insertedNotifications = [];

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
            serverError: sandbox.stub().returns({})
        };

        // Stub Config.data to provide AMAZONE_S3 static link
        sandbox.stub(Config, 'data').value({
            AMAZONE_S3: {
                subConfigs: {
                    LINK_STATIC: {
                        value: 'https://test-s3-bucket.amazonaws.com/'
                    }
                }
            }
        });
        
        // Stub Language.getDefaultLang
        sandbox.stub(Language, 'getDefaultLang').resolves({code: 'en'});
        
        // Create test notification templates in the database
        const baseTemplate = {
            code: 'NTF-TEMPLATE-',
            title: { en: 'Test Template Title' },
            body: { en: 'Test Template Body' },
            fullContent: { en: 'Test Template Full Content' },
            name: 'Test Notification Template',
            channel: ['email', 'sms'],
            type: 'auto',
            ctg: 'tmp',
            action: 'test-action',
            tags: ['test-tag'],
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            },
            createdAt: new Date()
        };
        
        // Create multiple templates with different properties for testing
        const templates = [
            {
                ...baseTemplate,
                code: 'NTF-TEMPLATE-1',
                name: 'First Template',
                title: { en: 'First Template Title' },
                body: { en: 'First Template Body' }
            },
            {
                ...baseTemplate,
                code: 'NTF-TEMPLATE-2',
                name: 'Second Template',
                title: { en: 'Second Template Title' },
                body: { en: 'Second Template Body' }
            },
            {
                ...baseTemplate,
                code: 'NTF-TEMPLATE-3',
                name: 'Third Template',
                title: { en: 'Third Template Title' },
                body: { en: 'Third Template Body' },
                createdBy: {
                    id: 'other-user-id',
                    name: 'Other User',
                    roles: ['admin']
                }
            }
        ];
        
        // Insert test templates
        for (const template of templates) {
            const result = await notificationCollection.insertOne(template);
            insertedNotifications.push(result.insertedId.toString());
        }
    });

    afterEach(async () => {
        // Restore stubbed methods
        sandbox.restore();
        
        // Clean up by deleting any templates created during tests
        if (insertedNotifications.length > 0) {
            await notificationCollection.deleteMany({
                _id: { $in: insertedNotifications.map(id => new ObjectId(id)) }
            });
            insertedNotifications = [];
        }
    });

    it('should return notification templates with static link', async () => {
        // Arrange
        req.body = {};
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;
        
        // Verify response structure
        const response = res.ok.firstCall.args[0];
        expect(response.count).to.be.at.least(3);
        expect(response).to.have.property('link', 'https://test-s3-bucket.amazonaws.com/');
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.at.least(3);
        
        // Verify the returned templates
        const templates = response.data;
        for (const template of templates) {
            expect(template).to.have.property('id');
            expect(template).to.not.have.property('_id');
        }
    });

    it('should filter templates using search parameter', async () => {
        // Arrange
        req.body = {
            search: 'First Template'
        };
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify filtered results
        const response = res.ok.firstCall.args[0];
        expect(response.count).to.be.at.least(1);
        expect(response.data.length).to.be.at.least(1);
        expect(response.data.some(template => template.name === 'First Template')).to.be.true;
    });

    it('should filter templates using code parameter', async () => {
        // Arrange
        req.body = {
            code: 'TEMPLATE-2'
        };
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify filtered results
        const response = res.ok.firstCall.args[0];
        expect(response.count).to.be.at.least(1);
        expect(response.data.length).to.be.at.least(1);
        expect(response.data.some(template => template.code === 'NTF-TEMPLATE-2')).to.be.true;
    });

    it('should filter templates using createdBy parameter', async () => {
        // Arrange
        req.body = {
            createdBy: 'Other User'
        };
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify filtered results
        const response = res.ok.firstCall.args[0];
        expect(response.count).to.be.at.least(1);
        expect(response.data.length).to.be.at.least(1);
        expect(response.data.some(template => template.createdBy.name === 'Other User')).to.be.true;
    });

    it('should apply pagination with skip and limit', async () => {
        // Arrange
        req.body = {
            skip: 1,
            limit: 1
        };
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify paginated results
        const response = res.ok.firstCall.args[0];
        expect(response.count).to.be.at.least(3); // Total count should be at least 3
        expect(response.data.length).to.equal(1); // Still strictly 1 due to the limit parameter
    });

    it('should return empty results when no matches found', async () => {
        // Arrange
        req.body = {
            search: 'Non-existent Template'
        };
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify empty results
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('count', 0);
        expect(response.data).to.be.an('array').that.is.empty;
    });

    it('should handle error from listNtfTemplate', async () => {
        // Arrange - force an error
        sandbox.stub(NotificationController, 'listNtfTemplate').rejects(new Error('Database error'));
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        // Verify error message is passed
        const errorArg = res.serverError.firstCall.args[0];
        expect(errorArg.message).to.equal('Database error');
    });

    it('should correctly combine multiple filter parameters', async () => {
        // Create an additional template for testing combined filters
        const combinedFilterTemplate = {
            code: 'NTF-TEMPLATE-4',
            title: { en: 'Filter Test Title' },
            body: { en: 'Filter Test Body' },
            fullContent: { en: 'Filter Test Full Content' },
            name: 'Filter Test Template',
            channel: ['email'],
            type: 'auto',
            ctg: 'tmp',
            action: 'test-action',
            tags: ['test-tag'],
            createdBy: {
                id: 'test-user-id',
                name: 'Test User',
                roles: ['admin']
            },
            createdAt: new Date()
        };
        
        const result = await notificationCollection.insertOne(combinedFilterTemplate);
        insertedNotifications.push(result.insertedId.toString());
        
        // Arrange
        req.body = {
            search: 'Template',
            createdBy: 'Test User',
            limit: 2
        };
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify combined filter results
        const response = res.ok.firstCall.args[0];
        expect(response.count).to.be.at.least(3); // At least 3 items match the criteria
        expect(response.data.length).to.equal(2); // But limit is strictly 1
        
        // Check that all returned items match the filter
        for (const template of response.data) {
            expect(template.createdBy.name).to.equal('Test User');
        }
    });

    it('should handle case-insensitive search', async () => {
        // Arrange
        req.body = {
            search: 'first template' // lowercase
        };
        
        // Act
        await NotificationController.findNtfTemplates(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify case-insensitive search results
        const response = res.ok.firstCall.args[0];
        expect(response.count).to.be.at.least(1);
        expect(response.data.length).to.be.at.least(1);
        expect(response.data.some(template => template.name === 'First Template')).to.be.true; // Check for presence instead of exact index
    });
});