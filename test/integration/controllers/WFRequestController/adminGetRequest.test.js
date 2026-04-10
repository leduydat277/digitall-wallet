const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectID } = require('mongodb');
const WFRequestController = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.adminGetRequest', () => {
    let req, res, sandbox;
    let mockCollection, mockDb;
    let originalObjects = {};
    let lastFindQuery;

    beforeEach(() => {
        // Store original global objects
        originalObjects.WFRequest = global.WFRequest;
        originalObjects.constant = global.constant;
        originalObjects.log = global.log;
        originalObjects.common = global.common;

        sandbox = sinon.createSandbox();

        // Mock request object
        req = {
            body: {}
        };

        // Mock response object
        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub(),
            invalidParams: sandbox.stub()
        };

        // Reset last find query
        lastFindQuery = null;

        // Mock cursor methods
        const mockCursor = {
            skip: sandbox.stub().returnsThis(),
            limit: sandbox.stub().returnsThis(),
            sort: sandbox.stub().returnsThis(),
            toArray: sandbox.stub()
        };

        // Mock MongoDB collection
        mockCollection = {
            find: sandbox.stub().callsFake(query => {
                lastFindQuery = query;
                return mockCursor;
            }),
            countDocuments: sandbox.stub()
        };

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
            NUM_LIST_ITEM: 10
        };

        // Mock log utility
        global.log = {
            logFile: sandbox.stub()
        };

        // Mock common utility
        global.common = {
            getDateTimeFormat: sandbox.stub().returns(new Date())
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.WFRequest = originalObjects.WFRequest;
        global.constant = originalObjects.constant;
        global.log = originalObjects.log;
        global.common = originalObjects.common;
    });

    it('should return requests with default parameters', async () => {
        const mockList = [
            { _id: '507f1f77bcf86cd799439011', name: 'Request 1' },
            { _id: '507f1f77bcf86cd799439012', name: 'Request 2' }
        ];
        mockCollection.countDocuments.resolves(2);
        mockCollection.find().toArray.resolves(mockList);

        await WFRequestController.adminGetRequest(req, res);

        // Verify query
        expect(lastFindQuery).to.deep.equal({});

        // Verify response
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('total', 2);
        expect(response).to.have.property('data').that.is.an('array').with.lengthOf(2);

    });

    it('should handle search parameters correctly', async () => {
        req.body = {
            status: 'active',
            name: 'test',
            startDate: '2024-01-01',
            toDate: '2024-01-31',
            type: 'type1',
            checker: 'checker1',
            maker: 'maker1',
            skip: 5,
            limit: 20,
            transRefId: 'trans123'
        };

        const mockList = [{ _id: '507f1f77bcf86cd799439011', name: 'Test Request' }];
        mockCollection.countDocuments.resolves(1);
        mockCollection.find().toArray.resolves(mockList);

        const mockStartDate = new Date('2024-01-01T00:00:00Z');
        const mockEndDate = new Date('2024-01-31T23:59:59Z');
        global.common.getDateTimeFormat
            .withArgs('2024-01-01', 'start').returns(mockStartDate)
            .withArgs('2024-01-31', 'end').returns(mockEndDate);

        await WFRequestController.adminGetRequest(req, res);

        // Verify query
        expect(lastFindQuery).to.deep.equal({
            status: 'active',
            type: 'type1',
            'checker.name': { $regex: new RegExp('checker1', 'i') },
            'maker.name': { $regex: new RegExp('maker1', 'i') },
            createdAt: {
                '$gte': mockStartDate,
                '$lte': mockEndDate
            },
            'metadata.transRefId': 'trans123',
            $or: [
                { name: { $regex: new RegExp('test', 'i') } },
                { code: { $regex: new RegExp('test', 'i') } }
            ]
        });

        // Verify cursor operations
        sinon.assert.calledWith(mockCollection.find().skip, 5);
        sinon.assert.calledWith(mockCollection.find().limit, 20);
        sinon.assert.calledWith(mockCollection.find().sort, { createdAt: -1 });
    });

    it('should handle date range without toDate', async () => {
        req.body = {
            startDate: '2024-01-01'
        };

        const mockList = [{ _id: '507f1f77bcf86cd799439011', name: 'Test Request' }];
        mockCollection.countDocuments.resolves(1);
        mockCollection.find().toArray.resolves(mockList);

        const mockStartDate = new Date('2024-01-01T00:00:00Z');
        const mockEndDate = new Date();
        global.common.getDateTimeFormat
            .withArgs('2024-01-01', 'start').returns(mockStartDate)
            .withArgs(sinon.match.any, 'end').returns(mockEndDate);

        await WFRequestController.adminGetRequest(req, res);

        // Verify query
        expect(lastFindQuery.createdAt).to.deep.equal({
            '$gte': mockStartDate,
            '$lte': mockEndDate
        });
    });

    it('should handle server error correctly', async () => {
        mockCollection.find().toArray.rejects(new Error('Database error'));

        await WFRequestController.adminGetRequest(req, res);

        sinon.assert.called(res.serverError);
        sinon.assert.calledWith(log.logFile,
            'WFRequestController',
            'adminGetRequest',
            'ERROR',
            sinon.match.any
        );
    });

    it('should handle empty result correctly', async () => {
        mockCollection.countDocuments.resolves(0);
        mockCollection.find().toArray.resolves([]);

        await WFRequestController.adminGetRequest(req, res);

        sinon.assert.calledWith(res.ok, {
            total: 0,
            data: []
        });
    });

    it('should handle pagination with default values', async () => {
        const mockList = [{ _id: '507f1f77bcf86cd799439011', name: 'Request 1' }];
        mockCollection.countDocuments.resolves(1);
        mockCollection.find().toArray.resolves(mockList);

        await WFRequestController.adminGetRequest(req, res);

        sinon.assert.calledWith(mockCollection.find().skip, 0);
        sinon.assert.calledWith(mockCollection.find().limit, constant.NUM_LIST_ITEM);
        sinon.assert.calledWith(mockCollection.find().sort, { createdAt: -1 });
    });
});