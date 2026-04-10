const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { findTransByTransRefId } = require('../../../../api/controllers/TransHistoryController');
const { ObjectId } = require('mongodb');

describe('TransHistoryController.findTransByTransRefId', () => {
    let req, res, sandbox;
    let mockTransaction, mockService, mockPocket, mockTransactionTrail;
    let mockBankAccount, mockBank, mockAccount, mockConfig;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Setup request and response objects
        req = {
            body: {}
        };

        res = {
            ok: sandbox.stub().returns({ data: {} }),
            badRequest: sandbox.stub().returns({}),
            notFound: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };

        // Mock data
        mockTransaction = {
            transRefId: 'trans123',
            sender: { name: 'John Sender' },
            receiver: { name: 'Jane Receiver' },
            beneficiary: { name: 'Ben Beneficiary' },
            depositor: { name: 'Dan Depositor' },
            codeStatus: 'pending'
        };

        mockService = {
            id: 'service123',
            code: 'AGENT_SEND_MONEY_NRIC_TO_NRIC',
            name: 'Send Money Service'
        };

        mockTransactionTrail = {
            id: 'trans123',
            status: 'DONE',
            serviceId: 'service123',
            outputMessage: {
                SENDERPHONE: '1234567890',
                SENDERCLIENT: 'sender_client',
                SENDERID: 'sender_id',
                SENDERNRIC: 'sender_nric',
                RECEIVERPHONE: '0987654321',
                RECEIVERCLIENT: 'receiver_client',
                RECEIVERID: 'receiver_id',
                RECEIVERNRIC: 'receiver_nric',
                TRANSBODY: {
                    BENEFICIARYPHONE: 'ben_phone',
                    BENEFICIARYCLIENT: 'ben_client',
                    BENEFICIARYID: 'ben_id',
                    BENEFICIARYNRIC: 'ben_nric',
                    DEPOSITORPHONE: 'dep_phone',
                    DEPOSITORCLIENT: 'dep_client',
                    DEPOSITORID: 'dep_id',
                    DEPOSITORNRIC: 'dep_nric'
                },
                CREDITFEE: 1.5,
                DEBITFEE: 1.0,
                AMOUNT: 1000,
                TOTALAMOUNT: 1002.5
            }
        };

        // Setup global objects and constants
        global.constant = {
            STATUS: {
                DONE: 'DONE'
            }
        };

        global.Config = {
            data: {
                SERVICE: {
                    subConfigs: {
                        AGENT_SEND_MONEY_NRIC_TO_NRIC: {
                            value: 'AGENT_SEND_MONEY_NRIC_TO_NRIC'
                        }
                    }
                }
            }
        };

        global.TransactionTrail = {
            findOne: sandbox.stub().resolves(mockTransactionTrail)
        };

        global.Transaction = {
            findOne: sandbox.stub().resolves(mockTransaction)
        };

        global.Service = {
            findOne: sandbox.stub().resolves(mockService)
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return bad request when transRefId is not provided', async () => {
        req.body = {};
        await findTransByTransRefId(req, res);
        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return not found when transaction trail does not exist', async () => {
        req.body = { transRefId: 'nonexistent' };
        global.TransactionTrail.findOne.resolves(null);
        await findTransByTransRefId(req, res);
        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return transaction details when found', async () => {
        req.body = { transRefId: 'trans123' };
        await findTransByTransRefId(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.property('sender');
        expect(response.data).to.have.property('receiver');
        expect(response.data).to.have.property('beneficiary');
        expect(response.data).to.have.property('depositor');
        expect(response.data).to.have.property('creditFee');
        expect(response.data).to.have.property('debitFee');
        expect(response.data).to.have.property('amount');
        expect(response.data).to.have.property('totalAmount');
    });

    it('should handle server errors properly', async () => {
        req.body = { transRefId: 'trans123' };
        const error = new Error('Database error');
        global.TransactionTrail.findOne.rejects(error);

        await findTransByTransRefId(req, res);
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.equal({ message: error.message });
    });

    it('should set renewCashCode flag for AGENT_SEND_MONEY_NRIC_TO_NRIC service', async () => {
        req.body = { transRefId: 'trans123' };

        // Ensure all conditions are met for renewCashCode to be set
        mockTransaction.codeStatus = 'pending';
        mockTransactionTrail.status = constant.STATUS.DONE;
        mockService.code = Config.data.SERVICE.subConfigs.AGENT_SEND_MONEY_NRIC_TO_NRIC.value;

        // Update mock data in stubs
        global.TransactionTrail.findOne.resolves(mockTransactionTrail);
        global.Transaction.findOne.resolves(mockTransaction);
        global.Service.findOne.resolves(mockService);

        await findTransByTransRefId(req, res);

        const response = res.ok.firstCall.args[0];
        expect(response.data.renewCashCode).to.be.true;
    });
});