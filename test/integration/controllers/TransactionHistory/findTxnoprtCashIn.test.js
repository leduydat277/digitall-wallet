const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { findTxnoprtCashIn } = require('../../../../api/controllers/TransHistoryController');
const { ObjectId } = require('mongodb');

describe('TransHistoryController.findTxnoprtCashIn', () => {
    let req, res, sandbox;
    let mockTransaction, mockService, mockPocket, mockTransactionTrail;
    let originalObjects = {};
    let mockCollection, mockDb;

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Setup request and response objects
        req = {
            body: {}
        };

        res = {
            ok: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };

        // Mock data
        mockService = [
            { id: 'service1', code: 'CASHIN_1' },
            { id: 'service2', code: 'CASHIN_2' }
        ];

        mockTransaction = [
            {
                _id: new ObjectId(),
                service: 'service1',
                status: 'DONE',
                createdAt: new Date(),
                processedBy: { name: 'operator1' },
                receiver: { name: 'John Receiver', phone: '1234567890' }
            },
            {
                _id: new ObjectId(),
                service: 'service2',
                status: 'PENDING',
                createdAt: new Date(),
                processedBy: { name: 'operator2' },
                receiver: { name: 'Jane Smith', phone: '0987654321' }
            }
        ];

        // Mock collection methods
        mockCollection = {
            find: sandbox.stub().returnsThis(),
            project: sandbox.stub().returnsThis(),
            skip: sandbox.stub().returnsThis(),
            limit: sandbox.stub().returnsThis(),
            sort: sandbox.stub().returnsThis(),
            toArray: sandbox.stub().resolves(mockTransaction),
            countDocuments: sandbox.stub().resolves(mockTransaction.length)
        };

        mockDb = {
            collection: sandbox.stub().returns(mockCollection)
        };

        // Setup global objects
        global.constant = {
            NUM_LIST_ITEM: 10
        };

        global.Config = {
            data: {
                SERVICE: {
                    subConfigs: {
                        OPERATOR_CASHIN_SERVICES: {
                            value: [
                                { serviceCode: 'CASHIN_1' },
                                { serviceCode: 'CASHIN_2' }
                            ]
                        }
                    }
                }
            }
        };

        global.Service = {
            find: sandbox.stub().resolves(mockService)
        };

        global.Transaction = {
            getDatastore: () => ({
                manager: mockDb
            }),
            tableName: 'transaction',
            PUBLIC_FIELDS: ['id', 'service', 'status', 'createdAt', 'processedBy', 'receiver']
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return empty data when no cashin services configured', async () => {
        global.Config.data.SERVICE.subConfigs.OPERATOR_CASHIN_SERVICES.value = null;
        await findTxnoprtCashIn(req, res);
        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.firstCall.args[0]).to.deep.equal({ data: [], total: 0 });
    });

    it('should return transactions with default pagination', async () => {
        req.body = {};
        await findTxnoprtCashIn(req, res);

        expect(mockCollection.skip.calledWith(0)).to.be.true;
        expect(mockCollection.limit.calledWith(constant.NUM_LIST_ITEM)).to.be.true;
        expect(res.ok.calledOnce).to.be.true;

        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.length(2);
        expect(response.total).to.equal(2);
    });

    it('should filter transactions by date range', async () => {
        const fromDate = '2024-01-01';
        const toDate = '2024-01-31';
        req.body = { fromDate, toDate };

        await findTxnoprtCashIn(req, res);

        const expectedDateRange = {
            $gte: new Date(moment(fromDate).startOf('day').format()),
            $lte: new Date(moment(toDate).endOf('day').format())
        };

        expect(mockCollection.find.calledOnce).to.be.true;
        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions.createdAt).to.deep.equal(expectedDateRange);
    });

    it('should filter transactions by status', async () => {
        req.body = { status: 'DONE' };
        await findTxnoprtCashIn(req, res);

        expect(mockCollection.find.calledOnce).to.be.true;
        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions.status).to.equal('DONE');
    });

    it('should filter transactions by operator name', async () => {
        req.body = { createdBy: 'operator' };
        await findTxnoprtCashIn(req, res);

        expect(mockCollection.find.calledOnce).to.be.true;
        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions['processedBy.name'].$regex).to.be.instanceOf(RegExp);
    });

    it('should filter transactions by receiver name', async () => {
        req.body = { name: 'John' };
        await findTxnoprtCashIn(req, res);

        expect(mockCollection.find.calledOnce).to.be.true;
        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions['receiver.name'].$regex).to.be.instanceOf(RegExp);
    });

    it('should filter transactions by receiver phone', async () => {
        req.body = { phone: '123' };
        await findTxnoprtCashIn(req, res);

        expect(mockCollection.find.calledOnce).to.be.true;
        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions['receiver.phone'].$regex).to.be.instanceOf(RegExp);
    });

    it('should handle server errors properly', async () => {
        mockCollection.find.throws(new Error('Database error'));
        await findTxnoprtCashIn(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should apply custom pagination parameters', async () => {
        req.body = { skip: 5, limit: 20 };
        await findTxnoprtCashIn(req, res);

        expect(mockCollection.skip.calledWith(5)).to.be.true;
        expect(mockCollection.limit.calledWith(20)).to.be.true;
    });

    it('should filter by specific services', async () => {
        const specificServices = ['service1', 'service2'];
        req.body = { service: specificServices };
        await findTxnoprtCashIn(req, res);

        expect(mockCollection.find.calledOnce).to.be.true;
        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions.service.$in).to.deep.equal(specificServices);
    });
});
