const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectID } = require('mongodb');
const moment = require('moment');
const { adminGetRequestSummary } = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.adminGetRequestSummary', () => {
    let req, res, sandbox;
    let WFRequestStub;
    let logStub;
    let mockCollection;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Store original global objects
        originalObjects.WFRequest = global.WFRequest;
        originalObjects.log = global.log;

        // Mock request object with default dates
        req = {
            body: {
                startDate: moment().startOf('year').toDate(),
                endDate: moment().endOf('year').toDate()
            }
        };

        // Mock response object
        res = {
            ok: sandbox.stub().returnsThis(),
            serverError: sandbox.stub().returnsThis()
        };

        // Mock MongoDB collection and aggregation
        mockCollection = {
            aggregate: sandbox.stub().returnsThis(),
            toArray: sandbox.stub()
        };

        // Setup WFRequest stub
        WFRequestStub = {
            getDatastore: sandbox.stub().returns({
                manager: {
                    collection: sandbox.stub().returns(mockCollection)
                }
            }),
            tableName: 'wfrequest'
        };

        // Setup log stub
        logStub = {
            logFile: sandbox.stub()
        };

        // Set global objects
        global.WFRequest = WFRequestStub;
        global.log = logStub;
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.WFRequest = originalObjects.WFRequest;
        global.log = originalObjects.log;
    });

    describe('Date handling', () => {
        it('should use provided dates when available', async () => {
            const startDate = '2024-01-01';
            const endDate = '2024-12-31';
            req.body = { startDate, endDate };

            const mockSummary = [{
                y: 10,
                x: { year: 2024, month: 0 }
            }];
            const mockPercentage = [{
                group: 'pending',
                value: 5
            }];

            mockCollection.toArray
                .onFirstCall().resolves(mockSummary)
                .onSecondCall().resolves(mockPercentage);

            await adminGetRequestSummary(req, res);

            const pipelinePercentageCall = mockCollection.aggregate.secondCall.args[0];
            expect(pipelinePercentageCall[0].$match.createdAt.$gte).to.deep.equal(new Date(startDate));
            expect(pipelinePercentageCall[0].$match.createdAt.$lt).to.deep.equal(new Date(endDate));
        });

        it('should use default dates when dates are not provided', async () => {
            req.body = {};

            const mockSummary = [{
                y: 10,
                x: { year: 2024, month: 0 }
            }];
            const mockPercentage = [{
                group: 'pending',
                value: 5
            }];

            mockCollection.toArray
                .onFirstCall().resolves(mockSummary)
                .onSecondCall().resolves(mockPercentage);

            await adminGetRequestSummary(req, res);

            expect(res.ok.calledOnce).to.be.true;
        });
    });

    describe('Summary aggregation', () => {
        it('should return correct summary data format', async () => {
            const mockSummary = [
                { y: 10, x: { year: 2024, month: 0 } },
                { y: 15, x: { year: 2024, month: 1 } },
                { y: 20, x: { year: 2024, month: 2 } }
            ];
            const mockPercentage = [
                { group: 'pending', value: 5 },
                { group: 'done', value: 10 },
                { group: 'rejected', value: 2 }
            ];

            mockCollection.toArray
                .onFirstCall().resolves(mockSummary)
                .onSecondCall().resolves(mockPercentage);

            await adminGetRequestSummary(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const responseData = res.ok.firstCall.args[0];
            expect(responseData).to.deep.equal({
                summary: mockSummary,
                percentage: mockPercentage
            });
        });

        it('should handle empty summary data', async () => {
            mockCollection.toArray
                .onFirstCall().resolves([])
                .onSecondCall().resolves([]);

            await adminGetRequestSummary(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const responseData = res.ok.firstCall.args[0];
            expect(responseData).to.deep.equal({
                summary: [],
                percentage: []
            });
        });

        it('should verify summary pipeline structure', async () => {
            const mockSummary = [{ y: 10, x: { year: 2024, month: 0 } }];
            const mockPercentage = [{ group: 'pending', value: 5 }];

            mockCollection.toArray
                .onFirstCall().resolves(mockSummary)
                .onSecondCall().resolves(mockPercentage);

            await adminGetRequestSummary(req, res);

            const pipelineSummaryCall = mockCollection.aggregate.firstCall.args[0];

            // Verify pipeline stages
            expect(pipelineSummaryCall).to.have.lengthOf(7);
            expect(pipelineSummaryCall[0]).to.have.property('$addFields');
            expect(pipelineSummaryCall[1]).to.have.property('$addFields');
            expect(pipelineSummaryCall[2]).to.have.property('$group');
            expect(pipelineSummaryCall[3]).to.have.property('$project');
            expect(pipelineSummaryCall[4]).to.have.property('$project');
            expect(pipelineSummaryCall[5]).to.have.property('$sort');
            expect(pipelineSummaryCall[6]).to.have.property('$limit');

            // Verify limit value
            expect(pipelineSummaryCall[6].$limit).to.equal(5000);
        });
    });

    describe('Percentage aggregation', () => {
        it('should verify percentage pipeline structure', async () => {
            const mockSummary = [{ y: 10, x: { year: 2024, month: 0 } }];
            const mockPercentage = [{ group: 'pending', value: 5 }];

            mockCollection.toArray
                .onFirstCall().resolves(mockSummary)
                .onSecondCall().resolves(mockPercentage);

            await adminGetRequestSummary(req, res);

            const pipelinePercentageCall = mockCollection.aggregate.secondCall.args[0];

            // Verify pipeline stages
            expect(pipelinePercentageCall).to.have.lengthOf(4);
            expect(pipelinePercentageCall[0]).to.have.property('$match');
            expect(pipelinePercentageCall[1]).to.have.property('$group');
            expect(pipelinePercentageCall[2]).to.have.property('$project');
            expect(pipelinePercentageCall[3]).to.have.property('$project');

            // Verify status filter
            expect(pipelinePercentageCall[0].$match.status.$in).to.deep.equal(['pending', 'done', 'rejected']);
        });
    });

    describe('Error handling', () => {
        it('should handle database errors in summary aggregation', async () => {
            mockCollection.toArray.onFirstCall().rejects(new Error('Database error'));

            await adminGetRequestSummary(req, res);

            expect(res.serverError.calledOnce).to.be.true;
            expect(logStub.logFile.calledWith(
                'WFRequestController',
                'adminGetRequestSummary',
                'ERROR'
            )).to.be.true;
        });

        it('should handle database errors in percentage aggregation', async () => {
            mockCollection.toArray
                .onFirstCall().resolves([])
                .onSecondCall().rejects(new Error('Database error'));

            await adminGetRequestSummary(req, res);

            expect(res.serverError.calledOnce).to.be.true;
            expect(logStub.logFile.calledWith(
                'WFRequestController',
                'adminGetRequestSummary',
                'ERROR'
            )).to.be.true;
        });
    });
});