const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { listTransactionForAdmin } = require('../../../../api/controllers/TransHistoryController');
const { ObjectId } = require('mongodb');

describe('TransHistoryController.listTransactionForAdmin', () => {
    let req, res, sandbox;
    let mockTransaction, mockService, mockPocket, mockTransactionTrail, mockCollection;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Backup original global objects
        originalObjects.TransactionTrail = global.TransactionTrail;
        originalObjects.validateData = global.validateData;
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
            serverError: sandbox.stub().returns(null),
            ok: sandbox.stub().returns(null)
        };

        mockCollection = {
            countDocuments: sandbox.stub().resolves(0),
            find: sandbox.stub().returns({
                project: () => ({
                    sort: () => ({
                        skip: () => ({
                            limit: () => ({
                                toArray: () => Promise.resolve([])
                            })
                        })
                    })
                })
            })
        };

        mockTransactionTrail = {
            getDatastore: () => ({
                manager: {
                    collection: () => mockCollection
                }
            }),
            tableName: 'transactiontrail',
            PUBLIC_FIELDS: ['id', 'code', 'serviceName', 'status', 'outputMessage', 'createdAt', 'transType']
        };

        global.TransactionTrail = mockTransactionTrail;
        global.validateData = {
            validateFilterRequest: sandbox.stub().returns({})
        };
        global.log = {
            logFile: sandbox.stub()
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.TransactionTrail = originalObjects.TransactionTrail;
        global.validateData = originalObjects.validateData;
        global.log = originalObjects.log;
    });

    it('should return empty result for invalid errorCode', async () => {
        global.validateData.validateFilterRequest.returns({
            errorCode: 'invalid'
        });

        await listTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array').that.is.empty;
        expect(response.total).to.equal(0);
    });

    it('should return empty result for invalid transaction code length', async () => {
        global.validateData.validateFilterRequest.returns({
            code: '123' // Not 24 characters
        });

        await listTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array').that.is.empty;
        expect(response.total).to.equal(0);
    });

    it('should process transactions with filters and pagination', async () => {
        const mockData = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            serviceId: ['service1'],
            start: 0,
            limit: 10,
            status: 'DONE',
            channel: 'WEB',
            sortCreatedAt: '1'
        };

        global.validateData.validateFilterRequest.returns(mockData);

        const mockTransactions = [{
            _id: new ObjectId(),
            code: 'TXN001',
            serviceName: 'Service 1',
            status: 'DONE',
            outputMessage: {
                CLIENT: 'WEB',
                AMOUNT: 1000,
                SENDERPHONE: '123456789',
                SENDERCLIENT: 'client1',
                RECEIVERPHONE: '987654321',
                RECEIVERCLIENT: 'client2',
                BENEFICIARYPHONE: '987654321',
                BENEFICIARYNRIC: 'NRIC001',
                DEVICEID: 'device1'
            },
            createdAt: new Date(),
            transType: 'PAYMENT'
        }];

        mockCollection.countDocuments.resolves(1);
        mockCollection.find.returns({
            project: () => ({
                sort: () => ({
                    skip: () => ({
                        limit: () => ({
                            toArray: () => Promise.resolve(mockTransactions)
                        })
                    })
                })
            })
        });

        await listTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array');
        expect(response.data[0]).to.include({
            code: 'TXN001',
            serviceName: 'Service 1',
            status: 'DONE',
            client: 'WEB',
            amount: 1000,
            senderPhone: '123456789',
            senderClient: 'client1',
            receiverPhone: '987654321',
            receiverClient: 'client2',
            receiverNric: 'NRIC001',
            deviceId: 'device1',
            transType: 'PAYMENT'
        });
        expect(response.total).to.equal(1);
    });

    it('should handle phone number search in multiple fields', async () => {
        const mockData = {
            phone: '123456789'
        };

        global.validateData.validateFilterRequest.returns(mockData);

        await listTransactionForAdmin(req, res);

        const findCall = mockCollection.find.getCall(0);
        expect(findCall.args[0].$or).to.be.an('array');
        expect(findCall.args[0].$or).to.have.lengthOf(4);
        expect(findCall.args[0].$or.every(condition =>
            Object.values(condition)[0].$regex instanceof RegExp
        )).to.be.true;
    });

    it('should handle date range filter', async () => {
        const startDate = '2024-01-01';
        const endDate = '2024-01-31';

        global.validateData.validateFilterRequest.returns({
            startDate,
            endDate
        });

        await listTransactionForAdmin(req, res);

        const findCall = mockCollection.find.getCall(0);
        expect(findCall.args[0].createdAt).to.deep.include({
            $gte: new Date(moment(startDate).startOf('day').format()),
            $lte: new Date(moment(endDate).endOf('day').format())
        });
    });

    it('should handle database error', async () => {
        global.validateData.validateFilterRequest.returns({});
        mockCollection.countDocuments.rejects(new Error('Database error'));

        await listTransactionForAdmin(req, res);

        expect(global.log.logFile.calledOnce).to.be.true;
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle missing optional fields in transaction data', async () => {
        const mockTransactions = [{
            _id: new ObjectId(),
            code: 'TXN001',
            status: 'DONE',
            outputMessage: {
                AMOUNT: null,
                RECEIVERPHONE: null
            },
            createdAt: new Date(),
            transType: 'PAYMENT'
        }];

        mockCollection.countDocuments.resolves(1);
        mockCollection.find.returns({
            project: () => ({
                sort: () => ({
                    skip: () => ({
                        limit: () => ({
                            toArray: () => Promise.resolve(mockTransactions)
                        })
                    })
                })
            })
        });

        global.validateData.validateFilterRequest.returns({});

        await listTransactionForAdmin(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data[0]).to.include({
            serviceName: '_',
            amount: '_',
            receiverPhone: '_',
            senderPhone: '_',
            senderClient: '_',
            receiverClient: '_',
            receiverNric: '_',
            deviceId: '_'
        });
    });
});