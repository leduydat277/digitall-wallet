const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { getEmoneyActivity } = require('../../../../api/controllers/TransHistoryController');

describe('TransHistoryController.getEmoneyActivity', () => {
    let req, res, sandbox;
    let mockTransaction, mockService, mockPocket, mockTransactionTrail;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Backup original global objects
        originalObjects.Transaction = global.Transaction;
        originalObjects.Service = global.Service;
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
            })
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
            },
            NUM_LIST_ITEM: 10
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
        await getEmoneyActivity(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return server error when pocket not found', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        mockPocket.findOne.resolves(null);

        await getEmoneyActivity(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should process transactions with pagination', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            start: 0,
            number: 5
        };

        const mockPocketData = {
            id: 'pocket123',
            user: 'user123',
            client: 'client123',
            type: 'primary',
            isDefault: true
        };

        const mockTransactions = [
            {
                id: 'trans1',
                transRefId: 'trail1',
                sender: { id: 'sender1', phone: '123456789' },
                receiver: { id: 'receiver1', phone: '987654321' },
                depositor: null,
                beneficiary: null
            }
        ];

        const mockTransactionTrails = [
            {
                id: 'trail1',
                transStepLog: [
                    null, null, null,
                    {
                        glPostingLog: [
                            {
                                debit: { type: 'productLevel', pocketId: 'pocket123' },
                                credit: null,
                                amount: 100
                            },
                            {
                                debit: null,
                                credit: { type: 'productLevel', pocketId: 'pocket123' },
                                amount: 200
                            }
                        ]
                    }
                ]
            }
        ];

        mockPocket.findOne.resolves(mockPocketData);
        mockTransaction.find.returns({
            meta: () => Promise.resolve(mockTransactions)
        });
        mockTransactionTrail.find.resolves(mockTransactionTrails);

        await getEmoneyActivity(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array');
        expect(response.data[0]).to.include({
            debit: 100,
            credit: 200,
            amount: 100 // credit - debit
        });
        expect(response.data[0].depositor).to.deep.equal(response.data[0].sender);
        expect(response.data[0].beneficiary).to.deep.equal(response.data[0].receiver);
    });

    it('should handle bank transaction data', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        const mockPocketData = {
            id: 'pocket123'
        };

        const mockTransactions = [
            {
                transRefId: 'trail1',
                bankTrans: {
                    err: null,
                    message: 'Success',
                    data: {
                        FACCTNO: '123456',
                        TACCTNO: '789012'
                    }
                }
            }
        ];

        mockPocket.findOne.resolves(mockPocketData);
        mockTransaction.find.returns({
            meta: () => Promise.resolve(mockTransactions)
        });
        mockTransactionTrail.find.resolves([]);

        await getEmoneyActivity(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data[0].bankTrans).to.deep.equal({
            err: null,
            message: 'Success',
            debitAccount: '123456',
            creditAccount: '789012'
        });
    });

    it('should handle database error', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        mockPocket.findOne.rejects(new Error('Database error'));

        await getEmoneyActivity(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should use default pagination values', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        const mockPocketData = {
            id: 'pocket123'
        };

        mockPocket.findOne.resolves(mockPocketData);
        mockTransaction.find.returns({
            meta: () => Promise.resolve([])
        });

        await getEmoneyActivity(req, res);

        const findCall = mockTransaction.find.getCall(0);
        expect(findCall.args[0].skip).to.equal(0);
        expect(findCall.args[0].limit).to.equal(constant.NUM_LIST_ITEM);
    });
});