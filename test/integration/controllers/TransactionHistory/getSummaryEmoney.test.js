const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { getSummaryEmoney } = require('../../../../api/controllers/TransHistoryController');

describe('TransHistoryController.getSummaryEmoney', () => {
    let req, res, sandbox;
    let originalObjects = {};
    let mockTransaction, mockPocket, mockTransactionTrail;

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Backup original global objects
        originalObjects.Transaction = global.Transaction;
        originalObjects.Pocket = global.Pocket;
        originalObjects.TransactionTrail = global.TransactionTrail;
        originalObjects.constant = global.constant;

        req = {
            body: {},
            info: {
                user: {
                    id: 'user123'
                },
                client: {
                    code: 'client123'
                }
            }
        };

        res = {
            invalidParams: sandbox.stub().returns(null),
            serverError: sandbox.stub().returns(null),
            ok: sandbox.stub().returns(null)
        };

        mockTransaction = {
            find: sandbox.stub().returns({
                meta: () => Promise.resolve([])
            }),
            PUBLIC_FIELDS: ['field1', 'field2']
        };

        mockPocket = {
            findOne: sandbox.stub().resolves(null),
            TYPE: {
                PRIMARY: 'primary'
            }
        };

        mockTransactionTrail = {
            find: sandbox.stub().resolves([])
        };

        global.Transaction = mockTransaction;
        global.Pocket = mockPocket;
        global.TransactionTrail = mockTransactionTrail;
        global.constant = {
            STATUS: {
                DONE: 'done'
            }
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.Transaction = originalObjects.Transaction;
        global.Pocket = originalObjects.Pocket;
        global.TransactionTrail = originalObjects.TransactionTrail;
        global.constant = originalObjects.constant;
    });

    it('should return invalid params when required fields are missing', async () => {
        await getSummaryEmoney(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return server error when pocket not found', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        mockPocket.findOne.resolves(null);

        await getSummaryEmoney(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should process transactions and return summary data', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        const mockPocketData = {
            id: 'pocket123',
            user: 'user123',
            client: 'client123',
            type: 'primary',
            isDefault: true
        };

        const mockTransactions = [
            { transRefId: 'trans1' },
            { transRefId: 'trans2' }
        ];

        const mockTransactionTrails = [
            {
                id: 'trans1',
                transStepLog: [
                    null, null, null,
                    {
                        glPostingLog: [
                            {
                                debit: { pocketId: 'pocket123' },
                                credit: null,
                                amount: 100
                            },
                            {
                                debit: null,
                                credit: { pocketId: 'pocket123' },
                                amount: 200
                            }
                        ]
                    }
                ],
                createdAt: new Date('2024-01-15')
            }
        ];

        mockPocket.findOne.resolves(mockPocketData);
        mockTransaction.find.returns({
            meta: () => Promise.resolve(mockTransactions)
        });
        mockTransactionTrail.find.resolves(mockTransactionTrails);

        await getSummaryEmoney(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array');
        expect(response.data[0]).to.deep.include({
            debit: 100,
            credit: 200
        });
    });

    it('should handle database error', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        mockPocket.findOne.rejects(new Error('Database error'));

        await getSummaryEmoney(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle empty transaction results', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        const mockPocketData = {
            id: 'pocket123',
            user: 'user123',
            client: 'client123',
            type: 'primary',
            isDefault: true
        };

        mockPocket.findOne.resolves(mockPocketData);
        mockTransaction.find.returns({
            meta: () => Promise.resolve([])
        });
        mockTransactionTrail.find.resolves([]);

        await getSummaryEmoney(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array').that.is.empty;
    });

    it('should handle transactions without glPostingLog', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        const mockPocketData = {
            id: 'pocket123',
            user: 'user123',
            client: 'client123',
            type: 'primary',
            isDefault: true
        };

        const mockTransactions = [
            { transRefId: 'trans1' }
        ];

        const mockTransactionTrails = [
            {
                id: 'trans1',
                transStepLog: [null, null, null, {}],
                createdAt: new Date('2024-01-15')
            }
        ];

        mockPocket.findOne.resolves(mockPocketData);
        mockTransaction.find.returns({
            meta: () => Promise.resolve(mockTransactions)
        });
        mockTransactionTrail.find.resolves(mockTransactionTrails);

        await getSummaryEmoney(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array').that.is.empty;
    });
});