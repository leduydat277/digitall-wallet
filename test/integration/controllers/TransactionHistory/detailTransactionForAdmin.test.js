const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { detailTransactionForAdmin } = require('../../../../api/controllers/TransHistoryController');
const { ObjectId } = require('mongodb');

describe('TransHistoryController.detailTransactionForAdmin', () => {
    let req, res, sandbox;
    let mockTransaction, mockService, mockPocket, mockTransactionTrail;
    let mockBankAccount, mockBank, mockAccount, mockConfig;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Backup original global objects
        originalObjects.Transaction = global.Transaction;
        originalObjects.TransactionTrail = global.TransactionTrail;
        originalObjects.Service = global.Service;
        originalObjects.BankAccount = global.BankAccount;
        originalObjects.Bank = global.Bank;
        originalObjects.Pocket = global.Pocket;
        originalObjects.Account = global.Account;
        originalObjects.Config = global.Config;
        originalObjects.constant = global.constant;
        originalObjects.log = global.log;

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
            findOne: sandbox.stub().resolves(null),
            where: sandbox.stub().returnsThis(),
            select: sandbox.stub().returnsThis()
        };

        mockTransactionTrail = {
            findOne: sandbox.stub().resolves(null),
            find: sandbox.stub().resolves([]),
            select: sandbox.stub().returnsThis()
        };

        mockService = {
            findOne: sandbox.stub().resolves(null),
            where: sandbox.stub().returnsThis(),
            select: sandbox.stub().returnsThis()
        };

        mockBankAccount = {
            findOne: sandbox.stub().resolves(null)
        };

        mockBank = {
            findOne: sandbox.stub().resolves(null)
        };

        mockPocket = {
            find: sandbox.stub().resolves([])
        };

        mockAccount = {
            find: sandbox.stub().resolves([])
        };

        mockConfig = {
            data: {
                SERVICE: {
                    subConfigs: {
                        AGENT_SEND_MONEY_NRIC_TO_NRIC: {
                            value: 'AGENT_SEND_MONEY_NRIC_TO_NRIC'
                        },
                        ADJUSTMENT_TRANSACTION: {
                            value: 'ADJUSTMENT'
                        }
                    }
                },
                LOCAL_CURRENCY: {
                    value: 'VND'
                }
            }
        };

        global.Transaction = mockTransaction;
        global.TransactionTrail = mockTransactionTrail;
        global.Service = mockService;
        global.BankAccount = mockBankAccount;
        global.Bank = mockBank;
        global.Pocket = mockPocket;
        global.Account = mockAccount;
        global.Config = mockConfig;
        global.constant = {
            STATUS: {
                DONE: 'DONE'
            }
        };
        global.log = {
            logFile: sandbox.stub()
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.Transaction = originalObjects.Transaction;
        global.TransactionTrail = originalObjects.TransactionTrail;
        global.Service = originalObjects.Service;
        global.BankAccount = originalObjects.BankAccount;
        global.Bank = originalObjects.Bank;
        global.Pocket = originalObjects.Pocket;
        global.Account = originalObjects.Account;
        global.Config = originalObjects.Config;
        global.constant = originalObjects.constant;
        global.log = originalObjects.log;
    });

    it('should return invalid params when transRefId is missing', async () => {
        await detailTransactionForAdmin(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return empty data when transaction not found', async () => {
        req.body = {
            transRefId: 'trans123'
        };

        mockTransactionTrail.findOne.resolves(null);

        await detailTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.equal(null);
    });

    it('should process completed transaction with all details', async () => {
        req.body = {
            transRefId: 'trans123'
        };

        const mockTrans = {
            id: 'trans123',
            status: constant.STATUS.DONE,
            serviceId: 'service1',
            transStep: 3,
            outputMessage: {
                SENDERPHONE: '123456789',
                SENDERCLIENT: 'client1',
                SENDERID: 'sender1',
                SENDERNRIC: 'NRIC001',
                RECEIVERPHONE: '987654321',
                RECEIVERCLIENT: 'client2',
                RECEIVERID: 'receiver1',
                RECEIVERNRIC: 'NRIC002',
                DEVICEID: 'device1',
                TRANSBODY: {
                    BANKACCOUNTID: 'bank1',
                    BENEFICIARYPHONE: '555666777',
                    BENEFICIARYCLIENT: 'client3',
                    BENEFICIARYID: 'beneficiary1',
                    BENEFICIARYNRIC: 'NRIC003',
                    DEPOSITORPHONE: '111222333',
                    DEPOSITORCLIENT: 'client4',
                    DEPOSITORID: 'depositor1',
                    DEPOSITORNRIC: 'NRIC004'
                }
            },
            transStepLog: [
                null,
                {
                    validateServiceAction: {
                        billerEnquiry: {
                            request: 'request data',
                            data: 'response data'
                        }
                    }
                },
                null,
                {
                    serviceActionLog: {
                        request: 'request data',
                        data: 'response data'
                    },
                    glPostingLog: [
                        {
                            debit: { type: 'productLevel', pocketId: 'pocket1' },
                            credit: { type: 'glLevel', target: 'GL001' },
                            amount: 100
                        }
                    ]
                }
            ]
        };

        const mockTransactionData = {
            id: 'trans123',
            code: 'TXN001',
            codeStatus: 'done',
            codeTransRefId: 'ref123'
        };

        const mockServiceData = {
            id: 'service1',
            code: 'SERVICE1',
            name: 'Service 1'
        };

        const mockBankAccountData = {
            id: 'bank1',
            accountNoShowed: '1234567890',
            refBank: 'bank001'
        };

        const mockBankData = {
            id: 'bank001',
            bankName: 'Test Bank'
        };

        const mockPocketData = [{
            id: 'pocket1',
            phone: '123456789',
            client: 'client1'
        }];

        const mockGLData = [{
            code: 'GL001',
            name: 'GL Account 1'
        }];

        mockTransactionTrail.findOne.resolves(mockTrans);
        mockTransaction.findOne.resolves(mockTransactionData);
        mockService.findOne.resolves(mockServiceData);
        mockBankAccount.findOne.resolves(mockBankAccountData);
        mockBank.findOne.resolves(mockBankData);
        mockPocket.find.resolves(mockPocketData);
        mockAccount.find.resolves(mockGLData);

        await detailTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.include({
            id: 'trans123',
            status: constant.STATUS.DONE
        });
        expect(response.data.sender).to.deep.include({
            phone: '123456789',
            client: 'client1',
            id: 'sender1',
            nirc: 'NRIC001'
        });
    });

    it('should handle NRIC to NRIC transaction renewal', async () => {
        req.body = {
            transRefId: 'trans123'
        };

        const mockTrans = {
            id: 'trans123',
            status: constant.STATUS.DONE,
            serviceId: 'service1',
            outputMessage: {
                SENDERPHONE: '123456789',
                SENDERCLIENT: 'client1',
                SENDERID: 'sender1',
                SENDERNRIC: 'NRIC001',
                RECEIVERPHONE: '987654321',
                RECEIVERCLIENT: 'client2',
                RECEIVERID: 'receiver1',
                RECEIVERNRIC: 'NRIC002'
            }
        };

        const mockTransactionData = {
            id: 'trans123',
            code: 'TXN001',
            codeStatus: 'pending',
            codeTransRefId: 'ref123'
        };

        const mockServiceData = {
            id: 'service1',
            code: Config.data.SERVICE.subConfigs.AGENT_SEND_MONEY_NRIC_TO_NRIC.value,
            name: 'NRIC to NRIC Service'
        };

        mockTransactionTrail.findOne.resolves(mockTrans);
        mockTransaction.findOne.resolves(mockTransactionData);
        mockService.findOne.resolves(mockServiceData);

        await detailTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data.service).to.deep.equal(mockServiceData);
        expect(response.data.transaction).to.deep.equal(mockTransactionData);
        expect(response.data.renewCashCode).to.be.true;
    });

    it('should handle adjustment transactions', async () => {
        req.body = {
            transRefId: 'trans123'
        };

        const mockTrans = {
            id: 'trans123',
            status: constant.STATUS.DONE,
            outputMessage: {},
            transStepLog: [null, null, null, {}]
        };

        const mockAdjustments = [
            { id: 'adj1' },
            { id: 'adj2' }
        ];

        mockTransactionTrail.findOne.resolves(mockTrans);
        mockTransactionTrail.find.returns({
            select: () => mockAdjustments
        });

        await detailTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data.adjTxns).to.deep.equal(mockAdjustments);
    });

    it('should handle database error', async () => {
        req.body = {
            transRefId: 'trans123'
        };

        mockTransactionTrail.findOne.rejects(new Error('Database error'));

        await detailTransactionForAdmin(req, res);

        expect(global.log.logFile.calledOnce).to.be.true;
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle missing optional fields', async () => {
        req.body = {
            transRefId: 'trans123'
        };

        const mockTrans = {
            id: 'trans123',
            status: constant.STATUS.DONE,
            serviceId: 'service1',
            outputMessage: {},
            transStepLog: [null, null, null, {}]
        };

        mockTransactionTrail.findOne.resolves(mockTrans);

        await detailTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data.sender).to.deep.equal({
            phone: '',
            client: '',
            id: '',
            nirc: ''
        });
        expect(response.data.receiver).to.deep.equal({
            phone: '',
            client: '',
            id: '',
            nirc: ''
        });
        expect(response.data.beneficiary).to.deep.equal({
            phone: '',
            client: '',
            id: '',
            nirc: ''
        });
        expect(response.data.depositor).to.deep.equal({
            phone: '',
            client: '',
            id: '',
            nirc: ''
        });
    });
});