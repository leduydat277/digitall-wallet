const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/Core/listNtfTemplate.test.js

describe('Core/NotificationController.listNtfTemplate', () => {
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

        // Stub the Language.getDefaultLang function
        sandbox.stub(Language, 'getDefaultLang').resolves({code: 'en'});
        
        // Insert test template notifications into the database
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
        
        // Create multiple templates with different properties for testing filters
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
        
        // Insert the templates and store their IDs
        for (const template of templates) {
            const result = await notificationCollection.insertOne(template);
            insertedNotifications.push(result.insertedId.toString());
        }
    });

    afterEach(async () => {
        // Restore all stubbed methods
        sandbox.restore();
        
        // Clean up by deleting any templates created during tests
        if (insertedNotifications.length > 0) {
            await notificationCollection.deleteMany({
                _id: { $in: insertedNotifications.map(id => new ObjectId(id)) }
            });
            insertedNotifications = [];
        }
    });

    it('should list notification templates with default pagination', async () => {
        // Arrange
        req.body = {};
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.count).to.at.least(3); // At least 3 items total
        expect(result.ntfs.length).to.at.least(3); // Should return all items by default
        
        // Verify each template has id instead of _id
        for (const ntf of result.ntfs) {
            expect(ntf).to.have.property('id');
            expect(ntf).to.not.have.property('_id');
        }
    });

    it('should apply pagination with skip and limit', async () => {
        // Arrange
        req.body = {
            skip: 1,
            limit: 1
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.count).to.be.at.least(3); // At least 3 items total
        expect(result.ntfs.length).to.equal(1); // But only returning 1 item due to limit
    });

    it('should filter by code', async () => {
        // Arrange
        req.body = {
            code: 'TEMPLATE-1'
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.ntfs.length).to.equal(1);
        expect(result.ntfs[0].code).to.equal('NTF-TEMPLATE-1');
    });

    it('should filter by search term in title', async () => {
        // Arrange
        req.body = {
            search: 'First Template Title'
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.ntfs.length).to.equal(1);
        expect(result.ntfs[0].title.en).to.equal('First Template Title');
    });

    it('should filter by search term in body', async () => {
        // Arrange
        req.body = {
            search: 'Second Template Body'
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.ntfs.length).to.equal(1);
        expect(result.ntfs[0].body.en).to.equal('Second Template Body');
    });

    it('should filter by search term in name', async () => {
        // Arrange
        req.body = {
            search: 'Third Template'
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.ntfs.length).to.equal(1);
        expect(result.ntfs[0].name).to.equal('Third Template');
    });

    it('should filter by createdBy name', async () => {
        // Arrange
        req.body = {
            createdBy: 'Other User'
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.ntfs.length).to.equal(1);
        expect(result.ntfs[0].createdBy.name).to.equal('Other User');
    });

    it('should handle combination of filters', async () => {
        // Arrange
        req.body = {
            search: 'Template',
            createdBy: 'Test User',
            limit: 1
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.count).to.equal(2); // 2 items match the criteria
        expect(result.ntfs.length).to.equal(1); // But limit is 1
        expect(result.ntfs[0].createdBy.name).to.equal('Test User');
    });

    it('should handle case-insensitive search', async () => {
        // Arrange
        req.body = {
            search: 'first template' // lowercase
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.ntfs.length).to.equal(1);
        expect(result.ntfs[0].name).to.equal('First Template');
    });

    it('should handle empty search results', async () => {
        // Arrange
        req.body = {
            search: 'Non-existent Template'
        };
        
        // Act
        const result = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(result).to.exist;
        expect(result.ntfs).to.be.an('array');
        expect(result.ntfs.length).to.equal(0);
        expect(result.count).to.equal(0);
    });

    it('should handle error and return serverError', async () => {
        // Arrange
        req.body = {};
        
        // Force an error by stubbing collection methods
        sandbox.stub(Notification, 'getDatastore').throws(new Error('Database error'));
        
        // Act
        await NotificationController.listNtfTemplate(req, res);

        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0].message).to.equal('Database error');
    });

    it('should handle different language codes', async () => {
        // Arrange - add a template with fr language content
        const frTemplate = {
            code: 'NTF-TEMPLATE-FR',
            title: { en: 'French Title EN', fr: 'French Title FR' },
            body: { en: 'French Body EN', fr: 'French Body FR' },
            fullContent: { en: 'French Full Content EN' },
            name: 'French Template',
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
        
        const result = await notificationCollection.insertOne(frTemplate);
        insertedNotifications.push(result.insertedId.toString());
        
        // Change language to French
        Language.getDefaultLang.restore();
        sandbox.stub(Language, 'getDefaultLang').resolves({code: 'fr'});
        
        req.body = {
            search: 'French Title FR'
        };
        
        // Act
        const listResult = await NotificationController.listNtfTemplate(req, res);
        
        // Assert
        expect(listResult).to.exist;
        expect(listResult.ntfs).to.be.an('array');
        expect(listResult.ntfs.length).to.equal(1);
        expect(listResult.ntfs[0].title.fr).to.equal('French Title FR');
    });
});