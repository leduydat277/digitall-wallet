const assert = require('assert');
const sinon = require('sinon');
const moment = require('moment');
const WFRequestController = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.getListTask', () => {
    let req, res, sandbox;
    let mockCollection, mockDb;
    let originalObjects = {};

    beforeEach(() => {
        // Store original global objects
        originalObjects.WFRequest = global.WFRequest;
        originalObjects.constant = global.constant;
        originalObjects.common = global.common;
        originalObjects.log = global.log;

        sandbox = sinon.createSandbox();

        // Mock request object
        req = {
            body: {},
            info: {
                user: { id: 'user123' },
                client: { code: 'client123' }
            }
        };

        // Mock response object
        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub()
        };

        // Mock MongoDB collection
        mockCollection = {
            find: sandbox.stub(),
            countDocuments: sandbox.stub()
        };

        // Mock cursor methods
        const mockCursor = {
            skip: sandbox.stub().returnsThis(),
            limit: sandbox.stub().returnsThis(),
            sort: sandbox.stub().returnsThis(),
            toArray: sandbox.stub()
        };

        mockCollection.find.returns(mockCursor);

        // Mock database manager
        mockDb = {
            collection: sandbox.stub().returns(mockCollection)
        };

        // Mock WFRequest model
        global.WFRequest = {
            getDatastore: sandbox.stub().returns({
                manager: mockDb
            }),
            tableName: 'wfrequest'
        };

        // Mock constant
        global.constant = {
            NUM_LIST_ITEM: 10,
            STATUS: {
                INIT: 'init'
            }
        };

        // Mock common utility
        global.common = {
            getDateTimeFormat: sandbox.stub()
        };

        // Mock log utility
        global.log = {
            logFile: sandbox.stub()
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.WFRequest = originalObjects.WFRequest;
        global.constant = originalObjects.constant;
        global.common = originalObjects.common;
        global.log = originalObjects.log;
    });

    it('should return list of tasks with default parameters', async () => {
        const mockList = [
            { _id: '1', name: 'Task 1' },
            { _id: '2', name: 'Task 2' }
        ];
        const mockCount = 2;

        mockCollection.find().toArray.resolves(mockList);
        mockCollection.countDocuments.resolves(mockCount);

        await WFRequestController.getListTask(req, res);

        sinon.assert.calledWith(mockDb.collection, 'wfrequest');
        sinon.assert.calledWith(mockCollection.find, {
            'checker.id': 'user123',
            status: { '$ne': 'init' }
        });
        sinon.assert.calledWith(res.ok, {
            data: [
                { id: '1', name: 'Task 1' },
                { id: '2', name: 'Task 2' }
            ],
            total: 2
        });
    });

    it('should handle search parameters correctly', async () => {
        req.body = {
            skip: 5,
            limit: 20,
            name: 'test',
            status: 'active',
            code: 'CODE123',
            comment: 'test comment',
            flowName: 'flow1',
            desc: 'description'
        };

        const mockList = [{ _id: '1', name: 'Test Task' }];
        mockCollection.find().toArray.resolves(mockList);
        mockCollection.countDocuments.resolves(1);

        await WFRequestController.getListTask(req, res);

        sinon.assert.calledWith(mockCollection.find, {
            'checker.id': 'user123',
            status: 'active',
            code: 'CODE123',
            name: { $regex: new RegExp('test', 'i') },
            comment: { $regex: new RegExp('test comment', 'i') },
            flowName: { $regex: new RegExp('flow1', 'i') },
            desc: { $regex: new RegExp('description', 'i') }
        });
    });

    it('should handle date range parameters correctly', async () => {
        const startDate = '2024-01-01';
        const endDate = '2024-01-31';
        req.body = { startDate, endDate };

        common.getDateTimeFormat
            .withArgs(startDate, 'start').returns(new Date(startDate))
            .withArgs(endDate, 'end').returns(new Date(endDate));

        const mockList = [{ _id: '1', name: 'Task 1' }];
        mockCollection.find().toArray.resolves(mockList);
        mockCollection.countDocuments.resolves(1);

        await WFRequestController.getListTask(req, res);

        sinon.assert.calledWith(mockCollection.find, {
            'checker.id': 'user123',
            status: { '$ne': 'init' },
            createdAt: {
                '$gte': new Date(startDate),
                '$lte': new Date(endDate)
            }
        });
    });

    it('should handle server error correctly', async () => {
        mockCollection.find().toArray.rejects(new Error('Database error'));

        await WFRequestController.getListTask(req, res);

        sinon.assert.called(res.serverError);
        sinon.assert.called(log.logFile);
    });
});