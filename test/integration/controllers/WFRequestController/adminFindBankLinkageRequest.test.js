const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { adminFindBankLinkageRequest } = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.adminFindBankLinkageRequest', () => {
    let req, res, sandbox, findStub;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        req = {
            body: {}
        };
        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub()
        };

        // Store original global objects
        originalObjects.Config = global.Config;
        originalObjects.WFRequest = global.WFRequest;
        originalObjects.common = global.common;
        originalObjects.crypto = global.crypto;
        originalObjects.log = global.log;
        originalObjects.constant = global.constant;

        // Mock global Config
        global.Config = {
            data: {
                WORKFLOW: {
                    subConfigs: {
                        BANK_LINKAGE_ID: {
                            value: 'bank-linkage'
                        }
                    }
                }
            }
        };

        findStub = sandbox.stub();
        const sortStub = sandbox.stub();
        const metaStub = sandbox.stub();

        // Setup the chain
        findStub.returns({ sort: sortStub });
        sortStub.returns({ meta: metaStub });
        metaStub.returns(Promise.resolve([]));

        // Mock global WFRequest model
        global.WFRequest = {
            count: sandbox.stub().returns({ meta: () => Promise.resolve(0) }),
            find: findStub
        };

        // Mock global common utilities
        global.common = {
            getDateTimeFormat: sandbox.stub().returns(new Date())
        };

        // Mock global crypto
        global.crypto = {
            encrypt: sandbox.stub().returns('encrypted-value')
        };

        // Mock global log
        global.log = {
            logFile: sandbox.stub()
        };

        // Mock global constant
        global.constant = {
            NUM_LIST_ITEM: 10
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.Config = originalObjects.Config;
        global.WFRequest = originalObjects.WFRequest;
        global.common = originalObjects.common;
        global.crypto = originalObjects.crypto;
        global.log = originalObjects.log;
        global.constant = originalObjects.constant;
    });

    it('should return empty result when no records found', async () => {
        const metaStub = sandbox.stub().returns(Promise.resolve(0));
        WFRequest.count.returns({ meta: metaStub });

        const findMetaStub = sandbox.stub().returns(Promise.resolve([]));
        findStub.returns({
            sort: () => ({
                meta: findMetaStub
            })
        });

        await adminFindBankLinkageRequest(req, res);

        expect(WFRequest.count.called).to.be.true;
        expect(findStub.called).to.be.true;
        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.firstCall.args[0]).to.deep.equal({
            total: 0,
            data: []
        });
    });

    it('should apply correct filters when provided in request', async () => {
        req.body = {
            code: 'TEST123',
            phone: '1234567890',
            name: 'John Doe',
            bankAccount: '9876543210',
            checker: 'Checker1',
            maker: 'Maker1',
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            skip: 0,
            limit: 10
        };

        const testData = [{
            id: 1,
            code: 'TEST123',
            metadata: {
                phone: '1234567890',
                name: 'John Doe',
                bankAccount: 'encrypted-value'
            },
            checker: { name: 'Checker1' },
            maker: { name: 'Maker1' }
        }];

        const metaStub = sandbox.stub().returns(Promise.resolve(1));
        WFRequest.count.returns({ meta: metaStub });

        const findMetaStub = sandbox.stub().returns(Promise.resolve(testData));
        findStub.returns({
            sort: () => ({
                meta: findMetaStub
            })
        });

        await adminFindBankLinkageRequest(req, res);

        expect(WFRequest.count.called).to.be.true;
        expect(findStub.called).to.be.true;
        expect(crypto.encrypt.calledWith('9876543210')).to.be.true;
        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.firstCall.args[0].total).to.equal(1);
        expect(res.ok.firstCall.args[0].data).to.deep.equal(testData);
    });

    it('should use default pagination when not provided', async () => {
        const metaStub = sandbox.stub().returns(Promise.resolve(1));
        WFRequest.count.returns({ meta: metaStub });

        const findMetaStub = sandbox.stub().returns(Promise.resolve([{}]));
        findStub.returns({
            sort: () => ({
                meta: findMetaStub
            })
        });

        await adminFindBankLinkageRequest(req, res);

        expect(findStub.called).to.be.true;
        const findCallArgs = findStub.firstCall.args[0];
        expect(findCallArgs).to.have.property('skip', 0);
        expect(findCallArgs).to.have.property('limit', constant.NUM_LIST_ITEM);
    });

    it('should handle server errors properly', async () => {
        const error = new Error('Database error');
        WFRequest.count.returns({ meta: () => Promise.reject(error) });

        await adminFindBankLinkageRequest(req, res);

        expect(log.logFile.calledOnce).to.be.true;
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should apply date filters correctly', async () => {
        req.body = {
            startDate: '2024-01-01'
        };

        const metaStub = sandbox.stub().returns(Promise.resolve(0));
        WFRequest.count.returns({ meta: metaStub });

        const findMetaStub = sandbox.stub().returns(Promise.resolve([]));
        findStub.returns({
            sort: () => ({
                meta: findMetaStub
            })
        });

        await adminFindBankLinkageRequest(req, res);

        expect(common.getDateTimeFormat.calledWith('2024-01-01', 'start')).to.be.true;
        expect(common.getDateTimeFormat.calledWith(sinon.match.date, 'end')).to.be.true;
    });
});