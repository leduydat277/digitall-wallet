const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { export360CollectionList } = require('../../../../api/controllers/TransHistoryController');

describe('TransHistoryController.export360CollectionList', () => {
    let req, res, sandbox;
    let mockTransaction, mockService, mockPocket, mockTransactionTrail;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Setup request and response objects
        req = {
            body: {},
            info: {
                user: {
                    id: 'USER123',
                    phone: '1234567890',
                    name: 'Test User',
                },
                client: {
                    code: 'CLIENT001'
                }
            }
        };

        res = {
            ok: sandbox.stub().returns({}),
            error: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({})
        };

        // Mock transaction data with GL posting
        mockTransactionTrail = [{
            id: 'TRANS123',
            code: 'CODE123',
            serviceName: 'Test Service',
            status: 'DONE',
            transType: 'PAYMENT',
            client: 'CLIENT001',
            createdAt: new Date(),
            transStep: 3,
            transStepLog: {
                3: {
                    glPostingLog: [{
                        desc: 'Test Transaction',
                        amount: 1000,
                        debit: {
                            type: 'glLevel',
                            target: 'GL001'
                        },
                        credit: {
                            type: 'productLevel',
                            pocketId: 'POCKET001'
                        }
                    }]
                }
            },
            outputMessage: {
                SENDERPHONE: '1234567890',
                SENDERCLIENT: 'SENDER001',
                RECEIVERPHONE: '0987654321',
                RECEIVERCLIENT: 'RECEIVER001',
                AMOUNT: 1000
            }
        }];

        // Mock GL account data
        mockGLAccount = [{
            code: 'GL001',
            name: 'Test GL Account',
            currency: 'VND'
        }];

        // Mock pocket data
        mockPocket = [{
            id: 'POCKET001',
            phone: '1234567890',
            client: 'CLIENT001'
        }];

        // Setup global objects and mocks
        global.validateData = {
            validateFilterRequest: sandbox.stub().returns({
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            })
        };

        global.Config = {
            data: {
                FILE_UPLOAD_SETTING: {
                    subConfigs: {
                        JOURNAL_ENTRY_MAX_ROWS_EXPORT: {
                            value: 1000
                        }
                    }
                },
                LOCAL_CURRENCY: {
                    value: 'VND'
                }
            }
        };

        global.constant = {
            MAX_ROWS_EXPORT: 1000,
            EXPORT_NAME: {
                TRANSACTION_360_REPORT: 'Transaction360Report'
            },
            STATUS: {
                PROCESSING: 'PROCESSING'
            },
            EXPORT_LIMIT: 100
        };

        global.respCode = {
            get: (res, code) => code,
            ERR_NO_DATA_EXPORT: 'ERR_NO_DATA_EXPORT',
            ERR_DATA_TOO_BIG: 'ERR_DATA_TOO_BIG',
            INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR'
        };

        global.TransactionTrail = {
            count: sandbox.stub().returns({
                meta: sandbox.stub().resolves(1)
            }),
            find: sandbox.stub().returns({
                sort: sandbox.stub().returns({
                    meta: sandbox.stub().resolves(mockTransactionTrail)
                })
            }),
            PUBLIC_FIELDS: ['id', 'code', 'serviceName', 'status', 'transType', 'client', 'createdAt', 'transStep', 'transStepLog', 'outputMessage']
        };

        global.ReportSummary = {
            create: sandbox.stub().resolves({
                id: 'REPORT123',
                name: 'Transaction360Report',
                status: 'PROCESSING'
            })
        };

        global.Account = {
            find: sandbox.stub().resolves(mockGLAccount)
        };

        global.Pocket = {
            find: sandbox.stub().resolves(mockPocket)
        };

        global.exportFile = {
            buildMethod: sandbox.stub().returns({
                csvWriter: {
                    writeRecords: sandbox.stub().resolves()
                },
                dir: '/tmp',
                filename: 'test.csv'
            }),
            moveFile: sandbox.stub().resolves()
        };

        global.log = {
            logFile: sandbox.stub()
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should validate filter request data', async () => {
        await export360CollectionList(req, res);
        expect(global.validateData.validateFilterRequest.calledWith('TXN_360', req)).to.be.true;
    });

    it('should return error when no data to export', async () => {
        TransactionTrail.count.returns({
            meta: sandbox.stub().resolves(0)
        });

        await export360CollectionList(req, res);
        expect(res.error.calledWith('ERR_NO_DATA_EXPORT')).to.be.true;
    });

    it('should return error when data exceeds maximum rows', async () => {
        TransactionTrail.count.returns({
            meta: sandbox.stub().resolves(2000)
        });

        await export360CollectionList(req, res);
        expect(res.error.calledWith('ERR_DATA_TOO_BIG')).to.be.true;
    });

    it('should create report summary with correct status', async () => {
        await export360CollectionList(req, res);

        expect(ReportSummary.create.calledOnce).to.be.true;
        const createArgs = ReportSummary.create.firstCall.args[0];
        expect(createArgs.status).to.equal('PROCESSING');
        expect(createArgs.name).to.equal('Transaction360Report');
    });

    it('should handle phone number filtering correctly', async () => {
        const phone = '123456';
        global.validateData.validateFilterRequest.returns({ phone });

        await export360CollectionList(req, res);

        const findCall = TransactionTrail.find.firstCall;
        const whereClause = findCall.args[0].where;
        expect(whereClause.or).to.be.an('array');
        expect(whereClause.or).to.have.lengthOf(4);
        expect(whereClause.or).to.deep.include({
            'outputMessage.SENDERPHONE': { 'contains': phone }
        });
        expect(whereClause.or).to.deep.include({
            'outputMessage.RECEIVERPHONE': { 'contains': phone }
        });
        expect(whereClause.or).to.deep.include({
            'outputMessage.TRANSBODY.DEPOSITORPHONE': { 'contains': phone }
        });
        expect(whereClause.or).to.deep.include({
            'outputMessage.TRANSBODY.BENEFICIARYPHONE': { 'contains': phone }
        });
    });

    it('should format GL posting information correctly', async () => {
        await export360CollectionList(req, res);

        const csvWriter = exportFile.buildMethod().csvWriter;
        expect(csvWriter.writeRecords.calledOnce).to.be.true;

        const records = csvWriter.writeRecords.firstCall.args[0];
        expect(records[0]).to.include.members([
            'TRANS123',
            'CODE123',
            'Test Service',
            'DONE'
        ]);
    });

    it('should handle date range filtering', async () => {
        const startDate = '2024-01-01';
        const endDate = '2024-01-31';
        global.validateData.validateFilterRequest.returns({ startDate, endDate });

        await export360CollectionList(req, res);

        const findCall = TransactionTrail.find.firstCall;
        expect(findCall.args[0].where.createdAt).to.have.property('>=');
        expect(findCall.args[0].where.createdAt).to.have.property('<=');
    });

    it('should handle server errors properly', async () => {
        TransactionTrail.count.throws(new Error('Database error'));

        await export360CollectionList(req, res);

        expect(log.logFile.calledOnce).to.be.true;
        expect(res.error.calledWith('INTERNAL_SERVER_ERROR')).to.be.true;
    });

    it('should move exported file after successful generation', async () => {
        await export360CollectionList(req, res);

        expect(exportFile.moveFile.calledOnce).to.be.true;
        const moveFileArgs = exportFile.moveFile.firstCall.args;
        expect(moveFileArgs[0]).to.equal('csv');
        expect(moveFileArgs[4]).to.equal('test.csv');
    });
});