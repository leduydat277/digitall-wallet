const sinon = require('sinon');
const { expect } = require('chai');
const NotificationController = require('../../../../api/controllers/Core/NotificationController');
const ObjectId = require('mongodb').ObjectID;
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/Core/findNotifications.test.js

describe('Core/NotificationController.findNotifications', () => {
    let sandbox;
    let req, res;
    let notificationCollection;
    let insertedNotifications = [];

    before(async () => {
        // Get the collection to interact directly with the database
        notificationCollection = Notification.getDatastore().manager.collection(Notification.tableName);
        
        // Create test data for all tests
        const testData = [
            {
                code: 'NTF-TEST-001',
                name: 'Test Notification 1',
                title: { en: 'Test Title 1' },
                body: { en: 'Test Body 1' },
                fullContent: { en: 'Test Full Content 1' },
                type: 'manual',
                channel: ['email'],
                tags: ['transaction'],
                flag: Firebase.FLAG.SYSTEM_MESSAGE,
                ctg: 'ntf',
                action: 'test',
                status: 'created',
                sentAt: moment().subtract(5, 'days').toDate(),
                createdAt: moment().subtract(5, 'days').toDate(),
                createdBy: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                }
            },
            {
                code: 'NTF-TEST-002',
                name: 'Test Notification 2',
                title: { en: 'Test Title 2' },
                body: { en: 'Test Body 2' },
                fullContent: { en: 'Test Full Content 2' },
                type: 'auto',
                channel: ['push'],
                tags: ['transaction', 'special-tag'],
                flag: Firebase.FLAG.SYSTEM_MESSAGE,
                ctg: 'ntf',
                action: 'test',
                status: 'sent',
                sentAt: moment().subtract(3, 'days').toDate(),
                createdAt: moment().subtract(3, 'days').toDate(),
                createdBy: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                },
                target: {
                    client: ['client1', 'client2']
                }
            },
            {
                code: 'NTF-TEST-003',
                name: 'Test Notification 3',
                title: { en: 'Test Title 3' },
                body: { en: 'Test Body 3' },
                fullContent: { en: 'Test Full Content 3' },
                type: 'manual',
                channel: ['email'],
                tags: ['special-tag'],
                flag: Firebase.FLAG.SYSTEM_MESSAGE,
                ctg: 'ntf',
                action: 'test',
                status: 'created',
                sentAt: moment().subtract(1, 'day').toDate(),
                createdAt: moment().subtract(1, 'day').toDate(),
                createdBy: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                }
            },
            {
                code: 'NTF-TEST-004',
                name: 'Unique Search Term',
                title: { en: 'Regular Title 4' },
                body: { en: 'Regular Body 4' },
                fullContent: { en: 'Regular Full Content 4' },
                type: 'manual',
                channel: ['push'],
                tags: ['transaction'],
                flag: Firebase.FLAG.SYSTEM_MESSAGE,
                ctg: 'ntf',
                action: 'test',
                status: 'sent',
                sentAt: new Date(),
                createdAt: new Date(),
                createdBy: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                },
                target: {
                    client: ['client3']
                }
            },
            {
                code: 'NTF-TEST-005',
                name: 'Regular Name 5',
                title: { en: 'Unique Search Title' },
                body: { en: 'Regular Body 5' },
                fullContent: { en: 'Regular Full Content 5' },
                type: 'auto',
                channel: ['email'],
                tags: ['transaction'],
                flag: Firebase.FLAG.SYSTEM_MESSAGE,
                ctg: 'ntf',
                action: 'test',
                status: 'created',
                sentAt: new Date(),
                createdAt: new Date(),
                createdBy: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                }
            },
            {
                code: 'NTF-TEST-006',
                name: 'Regular Name 6',
                title: { en: 'Regular Title 6' },
                body: { en: 'Unique Search Body' },
                fullContent: { en: 'Regular Full Content 6' },
                type: 'manual',
                channel: ['email'],
                tags: ['transaction'],
                flag: Firebase.FLAG.SYSTEM_MESSAGE,
                ctg: 'ntf',
                action: 'test',
                status: 'sent',
                sentAt: new Date(),
                createdAt: new Date(),
                createdBy: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin']
                }
            }
        ];
        
        // Insert test data
        for (const notification of testData) {
            const result = await notificationCollection.insertOne(notification);
            insertedNotifications.push(result.insertedId);
        }
    });

    after(async () => {
        // Clean up all test data
        if (insertedNotifications.length > 0) {
            await notificationCollection.deleteMany({
                _id: { $in: insertedNotifications }
            });
            insertedNotifications = [];
        }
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
            ok: sandbox.stub().returns({data: [], count: 0}),
            serverError: sandbox.stub().returns({error: 'Server error'})
        };




    });

    afterEach(() => {
        // Restore all stubbed methods
        sandbox.restore();
    });

    it('should retrieve notifications with default parameters', async () => {
        // Arrange
        req.body = {};
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.exist;
        expect(response.data).to.be.an('array');
        expect(response.count).to.be.a('number');
        expect(response.count).to.be.at.least(6); // We created 6 test notifications
        
        // Verify that all returned notifications have the transaction tag by default
        response.data.forEach(notification => {
            expect(notification.tags).to.include('transaction');
        });
    });

    it('should filter by code', async () => {
        // Arrange
        req.body = {
            code: 'NTF-TEST-002'
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.equal(1);
        expect(response.data[0].code).to.equal('NTF-TEST-002');
    });

    it('should filter by type', async () => {
        // Arrange
        req.body = {
            type: 'auto'
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.at.least(2); // We have at least 2 auto notifications
        
        // Verify all returned notifications have type auto
        response.data.forEach(notification => {
            expect(notification.type).to.equal('auto');
        });
    });

    it('should filter by client target', async () => {
        // Arrange
        req.body = {
            cliTarget: ['client1']
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.at.least(1);
        
        // Verify all returned notifications have client1 in their target.client array
        response.data.forEach(notification => {
            expect(notification.target.client).to.include('client1');
        });
    });

    it('should filter by date range', async () => {
        // Arrange - filter for notifications from 2 to 4 days ago
        const fourDaysAgo = moment().subtract(4, 'days').format('YYYY-MM-DD');
        const twoDaysAgo = moment().subtract(2, 'days').format('YYYY-MM-DD');
        
        req.body = {
            sendFromDate: fourDaysAgo,
            sendToDate: twoDaysAgo
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        
        // Should include notification 2 (3 days ago) but not 1 (5 days ago) or 3 (1 day ago)
        const codes = response.data.map(n => n.code);
        expect(codes).to.include('NTF-TEST-002');
        expect(codes).to.not.include('NTF-TEST-001'); // Too old
        expect(codes).to.not.include('NTF-TEST-003'); // Too recent
    });

    it('should filter by status', async () => {
        // Arrange
        req.body = {
            status: 'sent'
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        
        // Verify all returned notifications have status 'sent'
        response.data.forEach(notification => {
            expect(notification.status).to.equal('sent');
        });
    });

    it('should filter by tags', async () => {
        // Arrange
        req.body = {
            tags: ['special-tag']
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.at.least(2); // We have at least 2 notifications with special-tag
        
        // Verify all returned notifications have the special-tag
        response.data.forEach(notification => {
            expect(notification.tags).to.include('special-tag');
        });
    });

    it('should search by name', async () => {
        // Arrange
        req.body = {
            search: 'Unique Search Term'
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.at.least(1);
        
        // Verify the returned notification has the search term in its name
        expect(response.data[0].name).to.equal('Unique Search Term');
    });

    it('should search by title', async () => {
        // Arrange
        req.body = {
            search: 'Unique Search Title'
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.at.least(1);
        
        // Verify the returned notification has the search term in its title
        expect(response.data[0].title.en).to.equal('Unique Search Title');
    });

    it('should search by body', async () => {
        // Arrange
        req.body = {
            search: 'Unique Search Body'
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.at.least(1);
        
        // Verify the returned notification has the search term in its body
        expect(response.data[0].body.en).to.equal('Unique Search Body');
    });

    it('should handle pagination with skip and limit', async () => {
        // Arrange
        req.body = {
            skip: 2,
            limit: 2
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.equal(2); // Should return exactly 2 items
        expect(response.count).to.be.at.least(6); // Total count should reflect all matching items
    });

    it('should sort results by _id in descending order', async () => {
        // Arrange
        req.body = {};
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        
        // Check that the items are in descending order by ID (newest first)
        for (let i = 0; i < response.data.length - 1; i++) {
            const currentId = new ObjectId(response.data[i].id);
            const nextId = new ObjectId(response.data[i + 1].id);
            expect(currentId.getTimestamp() >= nextId.getTimestamp()).to.be.true;
        }
    });

    it('should transform MongoDB _id to id field', async () => {
        // Arrange
        req.body = {};
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        
        // Verify each notification has id but not _id
        response.data.forEach(notification => {
            expect(notification).to.have.property('id');
            expect(notification).to.not.have.property('_id');
        });
    });

    it('should handle database errors gracefully', async () => {
        // Arrange - Force an error
        sandbox.stub(Notification, 'getDatastore').throws(new Error('Database error'));
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should filter by sendFromDate only', async () => {
        // Arrange - filter for notifications from 2 days ago to now
        const twoDaysAgo = moment().subtract(2, 'days').format('YYYY-MM-DD');
        
        req.body = {
            sendFromDate: twoDaysAgo
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;

        const response = res.ok.firstCall.args[0];
        
        // Should include notifications from the last 2 days
        const codes = response.data.map(n => n.code);
        expect(codes).to.include('NTF-TEST-005'); // today
        expect(codes).to.not.include('NTF-TEST-002'); // 3 days ago
        expect(codes).to.not.include('NTF-TEST-001'); // 5 days ago
    });

    it('should combine multiple filters correctly', async () => {
        // Arrange - filter by type, status, and tags
        req.body = {
            type: 'manual',
            status: 'sent',
            tags: ['transaction']
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        
        // Verify all returned notifications match all criteria
        response.data.forEach(notification => {
            expect(notification.type).to.equal('manual');
            expect(notification.status).to.equal('sent');
            expect(notification.tags).to.include('transaction');
        });
    });

    it('should handle case-insensitive search', async () => {
        // Arrange - search with different case
        req.body = {
            search: 'unique search title' // All lowercase
        };
        
        // Act
        await NotificationController.findNotifications(req, res);
        
        // Assert
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.at.least(1);
        
        // Verify the returned notification has the correct title (case preserved in the DB)
        expect(response.data[0].title.en).to.equal('Unique Search Title');
    });
});