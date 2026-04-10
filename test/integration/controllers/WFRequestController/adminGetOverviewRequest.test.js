const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectID } = require('mongodb');
const moment = require('moment');
const { adminGetOverviewRequest } = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.adminGetOverviewRequest', () => {
    let req, res, sandbox;
    let WFRequestStub;
    let commonStub;
    let logStub;
    let mockCollection;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Store original global objects
        originalObjects.WFRequest = global.WFRequest;
        originalObjects.common = global.common;
        originalObjects.log = global.log;

        // Mock request object
        req = {
            body: {
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            }
        };

        // Mock response object
        res = {
            ok: sandbox.stub().returnsThis(),
            serverError: sandbox.stub().returnsThis(),
            invalidParams: sandbox.stub().returnsThis()
        };

        // Mock MongoDB collection and aggregation
        mockCollection = {
            aggregate: sandbox.stub().returnsThis(),
            toArray: sandbox.stub()
        };

        // Setup WFRequest stub
        WFRequestStub = {
            count: sandbox.stub(),
            getDatastore: sandbox.stub().returns({
                manager: {
                    collection: sandbox.stub().returns(mockCollection)
                }
            }),
            tableName: 'wfrequest'
        };

        // Setup common stub
        commonStub = {
            getDateTimeFormat: sandbox.stub()
                .withArgs('2024-01-01', 'start').returns(new Date('2024-01-01T00:00:00Z'))
                .withArgs('2024-01-31', 'end').returns(new Date('2024-01-31T23:59:59Z'))
        };

        // Setup log stub
        logStub = {
            logFile: sandbox.stub()
        };

        // Set global objects
        global.WFRequest = WFRequestStub;
        global.common = commonStub;
        global.log = logStub;
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.WFRequest = originalObjects.WFRequest;
        global.common = originalObjects.common;
        global.log = originalObjects.log;
    });

    describe('Parameter validation', () => {
        it('should return invalidParams if startDate is missing', async () => {
            delete req.body.startDate;
            await adminGetOverviewRequest(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams if endDate is missing', async () => {
            delete req.body.endDate;
            await adminGetOverviewRequest(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Successful overview request', () => {
        it('should return correct overview data with all statuses', async () => {
            const mockAggregateResult = [
                { group: 'pending', value: 5 },
                { group: 'done', value: 10 },
                { group: 'rejected', value: 2 }
            ];
            const mockTotal = 17;

            WFRequestStub.count.resolves(mockTotal);
            mockCollection.toArray.resolves(mockAggregateResult);

            await adminGetOverviewRequest(req, res);

            // Verify the aggregation pipeline
            const expectedPipeline = [
                {
                    "$match": {
                        "status": {
                            "$in": ["pending", "done", "rejected"]
                        },
                        "createdAt": {
                            "$gte": new Date(moment(req.body.startDate).startOf('day')),
                            "$lt": new Date(moment(req.body.endDate).endOf('day'))
                        }
                    }
                },
                {
                    "$group": {
                        "_id": {
                            "__alias_0": "$status"
                        },
                        "__alias_1": {
                            "$sum": 1
                        }
                    }
                },
                {
                    "$project": {
                        "_id": 0,
                        "__alias_0": "$_id.__alias_0",
                        "__alias_1": 1
                    }
                },
                {
                    "$project": {
                        "group": "$__alias_0",
                        "value": "$__alias_1",
                        "_id": 0
                    }
                }
            ];

            expect(mockCollection.aggregate.calledWith(expectedPipeline)).to.be.true;
            expect(res.ok.calledOnce).to.be.true;

            const responseData = res.ok.firstCall.args[0].data;
            expect(responseData).to.deep.equal({
                total: mockTotal,
                totalOpen: 5,
                totalCompleted: 10,
                totalRejected: 2
            });
        });

        it('should handle missing status groups in result', async () => {
            const mockAggregateResult = [
                { group: 'pending', value: 5 }
            ];
            const mockTotal = 5;

            WFRequestStub.count.resolves(mockTotal);
            mockCollection.toArray.resolves(mockAggregateResult);

            await adminGetOverviewRequest(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const responseData = res.ok.firstCall.args[0].data;
            expect(responseData).to.deep.equal({
                total: mockTotal,
                totalOpen: 5
            });
        });

        it('should handle empty result', async () => {
            const mockAggregateResult = [];
            const mockTotal = 0;

            WFRequestStub.count.resolves(mockTotal);
            mockCollection.toArray.resolves(mockAggregateResult);

            await adminGetOverviewRequest(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const responseData = res.ok.firstCall.args[0].data;
            expect(responseData).to.deep.equal({
                total: mockTotal
            });
        });
    });

    describe('Error handling', () => {
        it('should handle database errors', async () => {
            const error = new Error('Database error');
            WFRequestStub.count.rejects(error);

            await adminGetOverviewRequest(req, res);

            expect(res.serverError.calledOnce).to.be.true;
            expect(logStub.logFile.calledWith(
                'WFRequestController',
                'adminGetOverviewRequest',
                'ERROR',
                error.stack
            )).to.be.true;
        });

        it('should handle aggregation errors', async () => {
            const error = new Error('Aggregation error');
            mockCollection.toArray.rejects(error);
            WFRequestStub.count.resolves(0);

            await adminGetOverviewRequest(req, res);

            expect(res.serverError.calledOnce).to.be.true;
            expect(logStub.logFile.calledWith(
                'WFRequestController',
                'adminGetOverviewRequest',
                'ERROR',
                error.stack
            )).to.be.true;
        });
    });
});