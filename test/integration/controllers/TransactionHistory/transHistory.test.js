const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { transHistory } = require('../../../../api/controllers/TransHistoryController');

describe('TransHistoryController.transHistory', () => {
    let req, res, sandbox;
    let mockTransaction, mockService, mockConfig, mockCommon, mockLog, mockCrypto;

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        req = {
            body: {},
            info: {
                user: {
                    id: 'user123'
                },
                client: {
                    code: 'client123'
                }
            },
            id: 'req123',
            ipSource: '127.0.0.1'
        };

        res = {
            invalidParams: sandbox.stub().returns(null),
            serverError: sandbox.stub().returns(null),
            ok: sandbox.stub().returns(null)
        };

        mockTransaction = {
            count: sandbox.stub().returns({
                meta: () => Promise.resolve(10)
            }),
            find: sandbox.stub().returns({
                meta: () => ({
                    skip: () => ({
                        limit: () => ({
                            sort: () => Promise.resolve([])
                        })
                    })
                })
            }),
            PUBLIC_FIELDS: ['field1', 'field2']
        };

        mockService = {
            cache: {
                service1: {
                    id: 'service1',
                    icon: 'icon1.png',
                    historyResult: ['field1']
                }
            }
        };

        mockConfig = {
            data: {
                AMAZONE_S3: {
                    subConfigs: {
                        LINK_STATIC: {
                            value: 'https://static.example.com/'
                        }
                    }
                }
            }
        };

        mockCommon = {
            mappingDataFields: sandbox.stub().returns({}),
            getInfoUserLog: sandbox.stub().returns({}),
            getHeadersLog: sandbox.stub().returns({})
        };

        mockLog = {
            logFile: sandbox.stub()
        };

        mockCrypto = {
            decrypt: sandbox.stub().returns('decrypted')
        };

        global.Transaction = mockTransaction;
        global.Service = mockService;
        global.Config = mockConfig;
        global.common = mockCommon;
        global.log = mockLog;
        global.crypto = mockCrypto;
        global._ = require('lodash');
        global.configEnv = {
            ENCRYPT_KEY: 'test-key'
        };
        global.constant = {
            STATUS: {
                DONE: 'done',
                REFUNDED: 'refunded',
                REVERSED: 'reversed'
            },
            TRANS_TYPE: {
                NORMAL: 'normal',
                REFUND: 'refund',
                ADJUSTMENT: 'adjustment',
                CASHBACK: 'cashback'
            }
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return invalid params when required fields are missing', async () => {
        await transHistory(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should handle type=out correctly', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            start: 0,
            number: 10,
            type: 'out'
        };

        const findStub = sandbox.stub().returns({
            meta: () => ({
                skip: () => ({
                    limit: () => ({
                        sort: () => Promise.resolve([])
                    })
                })
            })
        });

        mockTransaction.find = findStub;

        await transHistory(req, res);

        const findCall = findStub.getCall(0);
        expect(findCall.args[0].where.or).to.deep.include({
            "sender.id": "user123",
            "sender.client": "client123"
        });
    });

    it('should handle type=in correctly', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            start: 0,
            number: 10,
            type: 'in'
        };

        const findStub = sandbox.stub().returns({
            meta: () => ({
                skip: () => ({
                    limit: () => ({
                        sort: () => Promise.resolve([])
                    })
                })
            })
        });

        mockTransaction.find = findStub;

        await transHistory(req, res);

        const findCall = findStub.getCall(0);
        expect(findCall.args[0].where.or).to.deep.include({
            "receiver.id": "user123",
            "receiver.client": "client123"
        });
    });


    it('should process transaction results correctly', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            start: 0,
            number: 10
        };

        const mockTrans = [{
            service: 'service1',
            transRefId: 'trans1',
            sender: { name: 'sender1' },
            receiver: { name: 'receiver1' },
            cashcode: {
                cashcode: {
                    code: 'encrypted'
                }
            },
            billerTrans: {},
            bankTrans: {}
        }];

        const findStub = sandbox.stub().returns({
            meta: () => ({
                skip: () => ({
                    limit: () => ({
                        sort: () => Promise.resolve(mockTrans)
                    })
                })
            })
        });

        mockTransaction.find = findStub;

        await transHistory(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array');
        expect(response.total).to.equal(10);
    });

    it('should handle database error', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            start: 0,
            number: 10
        };

        mockTransaction.count.throws(new Error('Database error'));

        await transHistory(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should log transaction history access', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            start: 0,
            number: 10
        };

        await transHistory(req, res);

        expect(mockLog.logFile.calledWith(
            req.info.client.code,
            'transHistory',
            'SUCCESS'
        )).to.be.true;
    });
});