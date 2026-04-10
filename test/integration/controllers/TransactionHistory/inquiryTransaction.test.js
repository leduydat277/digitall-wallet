const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { inquiryTransaction } = require('../../../../api/controllers/TransHistoryController');
const { ObjectId } = require('mongodb');

describe('TransHistoryController.inquiryTransaction', () => {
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
            notFound: sandbox.stub().returns({}),
            invalidParams: sandbox.stub().returns({})
        };

        // Mock transaction data
        mockTransaction = {
            _id: new ObjectId(),
            transRefId: 'TRANS123',
            status: 'DONE',
            refFields: {
                EVENTiD: 'EVENT123',
                COMPANYID: 'COMPANY123'
            }
        };

        // Mock collection methods
        mockCollection = {
            findOne: sandbox.stub().resolves(mockTransaction)
        };

        mockDb = {
            collection: sandbox.stub().returns(mockCollection)
        };

        // Setup global objects
        global.Transaction = {
            getDatastore: () => ({
                manager: mockDb
            }),
            tableName: 'transaction'
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return invalidParams when eventId is missing', async () => {
        req.body = {
            companyId: 'COMPANY123'
        };

        await inquiryTransaction(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return invalidParams when companyId is missing', async () => {
        req.body = {
            eventId: 'EVENT123'
        };

        await inquiryTransaction(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return notFound when transaction does not exist', async () => {
        req.body = {
            eventId: 'EVENT123',
            companyId: 'COMPANY123'
        };

        mockCollection.findOne.resolves(null);

        await inquiryTransaction(req, res);
        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return transaction details when found', async () => {
        req.body = {
            eventId: 'EVENT123',
            companyId: 'COMPANY123'
        };

        await inquiryTransaction(req, res);

        expect(mockCollection.findOne.calledOnce).to.be.true;
        expect(mockCollection.findOne.firstCall.args[0]).to.deep.equal({
            'refFields.EVENTiD': 'EVENT123',
            'refFields.COMPANYID': 'COMPANY123'
        });

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response).to.deep.equal({
            transRefId: mockTransaction.transRefId,
            status: mockTransaction.status
        });
    });

    it('should only return transRefId and status fields', async () => {
        req.body = {
            eventId: 'EVENT123',
            companyId: 'COMPANY123'
        };

        await inquiryTransaction(req, res);

        expect(mockCollection.findOne.firstCall.args[1]).to.deep.equal({
            'transRefId': 1,
            'status': 1
        });
    });

    it('should handle both eventId and companyId case-sensitively', async () => {
        req.body = {
            eventId: 'event123',
            companyId: 'company123'
        };

        await inquiryTransaction(req, res);

        expect(mockCollection.findOne.firstCall.args[0]).to.deep.equal({
            'refFields.EVENTiD': 'event123',
            'refFields.COMPANYID': 'company123'
        });
    });
});