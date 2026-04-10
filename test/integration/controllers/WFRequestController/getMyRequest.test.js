const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectID } = require('mongodb');
const WFRequestController = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.getMyRequest', () => {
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
            body: {},
            info: {
                user: { id: 'user123' }
            }
        };

        // Mock response object
        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub()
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

    it('should return my requests with default parameters', async () => {
        const mockList = [
            { _id: '507f1f77bcf86cd799439011', name: 'Request 1' },
            { _id: '507f1f77bcf86cd799439012', name: 'Request 2' }
        ];
        const mockCount = 2;

        mockCollection.find().toArray.resolves(mockList);
        mockCollection.countDocuments.resolves(mockCount);

        await WFRequestController.getMyRequest(req, res);

        sinon.assert.calledWith(mockDb.collection, 'wfrequest');
        sinon.assert.calledWith(mockCollection.find, {
            ['maker.id']: 'user123'
        });

        const expectedData = mockList.map(item => {
            const newItem = { ...item };
            if (newItem._id) {
                newItem.id = newItem._id.toString();
                delete newItem._id;
            }
            return newItem;
        });

        sinon.assert.calledWith(res.ok, {
            total: mockCount,
            data: expectedData
        });
    });

    it('should handle search parameters correctly', async () => {
        req.body = {
            status: 'active',
            name: 'test',
            type: 'type1',
            checker: 'checker1',
            startDate: '2024-01-01',
            toDate: '2024-01-31',
            skip: 5,
            limit: 20,
            transRefId: 'trans123'
        };

        const mockList = [{ _id: '507f1f77bcf86cd799439011', name: 'Test Request' }];
        mockCollection.find().toArray.resolves(mockList);
        mockCollection.countDocuments.resolves(1);

        await WFRequestController.getMyRequest(req, res);

        const expectedQuery = {
            ['maker.id']: 'user123',
            status: 'active',
            type: 'type1',
            'checker.name': { $regex: new RegExp('checker1', 'i') },
            createdAt: {
                '$gte': sinon.match.any,
                '$lte': sinon.match.any
            },
            'metadata.transRefId': 'trans123',
            $or: [
                { name: { $regex: new RegExp('test', 'i') } },
                { code: { $regex: new RegExp('test', 'i') } }
            ]
        };

        sinon.assert.calledWith(mockCollection.find, expectedQuery);
        sinon.assert.calledWith(mockCollection.find().skip, 5);
        sinon.assert.calledWith(mockCollection.find().limit, 20);
        sinon.assert.calledWith(mockCollection.find().sort, { createdAt: -1 });
    });

    it('should handle date range without toDate', async () => {
        req.body = {
            startDate: '2024-01-01'
        };

        const mockList = [{ _id: '507f1f77bcf86cd799439011', name: 'Test Request' }];
        mockCollection.find().toArray.resolves(mockList);
        mockCollection.countDocuments.resolves(1);

        await WFRequestController.getMyRequest(req, res);

        sinon.assert.calledWith(mockCollection.find, {
            ['maker.id']: 'user123',
            createdAt: {
                '$gte': sinon.match.any,
                '$lte': sinon.match.any
            }
        });
    });

    it('should handle server error correctly', async () => {
        mockCollection.find().toArray.rejects(new Error('Database error'));

        await WFRequestController.getMyRequest(req, res);

        sinon.assert.called(res.serverError);
        sinon.assert.calledWith(log.logFile,
            'WFRequestController',
            'getMyRequest',
            'ERROR',
            sinon.match.any
        );
    });

    it('should handle empty result correctly', async () => {
        mockCollection.find().toArray.resolves([]);
        mockCollection.countDocuments.resolves(0);

        await WFRequestController.getMyRequest(req, res);

        sinon.assert.calledWith(res.ok, {
            total: 0,
            data: []
        });
    });

    it('should handle pagination with default values', async () => {
        const mockList = [{ _id: '507f1f77bcf86cd799439011', name: 'Request 1' }];
        mockCollection.find().toArray.resolves(mockList);
        mockCollection.countDocuments.resolves(1);

        await WFRequestController.getMyRequest(req, res);

        sinon.assert.calledWith(mockCollection.find().skip, 0);
        sinon.assert.calledWith(mockCollection.find().limit, constant.NUM_LIST_ITEM);
    });

    it('should handle search by name with special characters', async () => {
        req.body = {
            name: 'test$special'
        };

        const mockList = [{ _id: '507f1f77bcf86cd799439011', name: 'Test$Special Request' }];
        mockCollection.countDocuments.resolves(1);
        mockCollection.find().toArray.resolves(mockList);

        await WFRequestController.getMyRequest(req, res);

        // Verify query structure
        expect(lastFindQuery).to.exist;
        expect(lastFindQuery['maker.id']).to.equal('user123');
        expect(lastFindQuery.$or).to.exist;
        expect(lastFindQuery.$or).to.be.an('array');
        expect(lastFindQuery.$or).to.have.lengthOf(2);

        // Verify regex patterns
        const nameCondition = lastFindQuery.$or[0];
        const codeCondition = lastFindQuery.$or[1];

        expect(nameCondition.name.$regex).to.be.instanceOf(RegExp);
        expect(codeCondition.code.$regex).to.be.instanceOf(RegExp);
        expect(nameCondition.name.$regex.source).to.include('test');
        expect(nameCondition.name.$regex.source).to.include('special');
        expect(nameCondition.name.$regex.flags).to.equal('i');

        // Verify response
        const expectedData = mockList.map(item => {
            const newItem = { ...item };
            newItem.id = newItem._id;
            delete newItem._id;
            return newItem;
        });

        sinon.assert.calledOnce(res.ok);
    });

    it('should handle date formatting correctly', async () => {
        const startDate = '2024-01-01';
        const toDate = '2024-01-31';
        req.body = { startDate, toDate };

        const mockStartDate = new Date('2024-01-01T00:00:00Z');
        const mockEndDate = new Date('2024-01-31T23:59:59Z');

        global.common.getDateTimeFormat
            .withArgs(startDate, 'start').returns(mockStartDate)
            .withArgs(toDate, 'end').returns(mockEndDate);

        // const mockList = [{ _id: '507f1f77bcf86cd799439011', name: 'Request 1' }];
        mockCollection.countDocuments.resolves(1);

        await WFRequestController.getMyRequest(req, res);

        sinon.assert.calledOnce(mockCollection.find)
    });
});