const sinon = require('sinon');
const { expect } = require('chai');
const { detailBatchCloseAgent } = require('../../../../api/controllers/WFRequestController');
const moment = require('moment');

describe('WFRequestController.detailBatchCloseAgent', () => {
    let req, res, sandbox;
    let WFRequestStub, WFEventStub, commonStub;

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Setup request and response
        req = {
            body: {
                requestId: 'test-request-id'
            }
        };

        res = {
            ok: sandbox.stub(),
            notFound: sandbox.stub()
        };

        // Setup stubs
        WFRequestStub = sandbox.stub(global.WFRequest, 'findOne');
        WFEventStub = sandbox.stub(global.WFEvent, 'find').returns({
            sort: sandbox.stub().returnsThis()
        });
        commonStub = sandbox.stub(global.common, 'readFileMinioOrS3');
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return notFound when request does not exist', async () => {
        WFRequestStub.resolves(null);

        await detailBatchCloseAgent(req, res);

        sinon.assert.calledOnce(res.notFound);
    });

    it('should process request successfully with no failures', async () => {
        const testDate = new Date();
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {}
            },
            updatedAt: testDate
        };

        const mockWFEvents = [{
            status: 'success',
            updatedAt: testDate,
            metadata: {
                PhoneNumber: '1234567890'
            },
            result: {
                err: null,
                message: null
            }
        }];

        const mockFileData = [
            ['#', 'Phone Number', 'Your Description'],
            ['1', '1234567890', 'Test Description']
        ];

        WFRequestStub.resolves(mockWFRequest);
        WFEventStub.returns({
            sort: sandbox.stub().returns(mockWFEvents)
        });
        commonStub.resolves(mockFileData);

        await detailBatchCloseAgent(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.equal(2); // Header + 1 data row
        expect(response.data[1][4]).to.equal('success');
        expect(response.data[1][5]).to.be.null;
        expect(response.data[1][6]).to.be.null;
    });

    it('should process request with failed events correctly', async () => {
        const testDate = new Date();
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {
                    '1': {
                        data: { TransactionRefID: 'TRX001' },
                        errorCode: 'ERR001',
                        errorMsg: 'Close agent failed'
                    }
                }
            },
            updatedAt: testDate
        };

        const mockWFEvents = [{
            status: 'failed',
            updatedAt: testDate,
            metadata: {
                PhoneNumber: '0987654321'
            },
            result: {
                err: 'ERR001',
                message: 'Close agent failed'
            }
        }];

        const mockFileData = [
            ['#', 'Phone Number', 'Your Description'],
            ['1', '0987654321', 'Test Description']
        ];

        WFRequestStub.resolves(mockWFRequest);
        WFEventStub.returns({
            sort: sandbox.stub().returns(mockWFEvents)
        });
        commonStub.resolves(mockFileData);

        await detailBatchCloseAgent(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.equal(2);
        expect(response.data[1][4]).to.equal('failed');
        expect(response.data[1][5]).to.equal('ERR001');
        expect(response.data[1][6]).to.equal('Close agent failed');
    });

    it('should process request with mixed success and failed events', async () => {
        const testDate = new Date();
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {
                    '2': {
                        data: { TransactionRefID: 'TRX002' },
                        errorCode: 'ERR001',
                        errorMsg: 'Close agent failed'
                    }
                }
            },
            updatedAt: testDate
        };

        const mockWFEvents = [
            {
                status: 'success',
                updatedAt: testDate,
                metadata: {
                    PhoneNumber: '1234567890'
                },
                result: {
                    err: null,
                    message: null
                }
            },
            {
                status: 'failed',
                updatedAt: testDate,
                metadata: {
                    PhoneNumber: '0987654321'
                },
                result: {
                    err: 'ERR001',
                    message: 'Close agent failed'
                }
            }
        ];

        const mockFileData = [
            ['#', 'Phone Number', 'Your Description'],
            ['1', '1234567890', 'Test Description 1'],
            ['2', '0987654321', 'Test Description 2']
        ];

        WFRequestStub.resolves(mockWFRequest);
        WFEventStub.returns({
            sort: sandbox.stub().returns(mockWFEvents)
        });
        commonStub.resolves(mockFileData);

        await detailBatchCloseAgent(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.equal(3);
        expect(response.data[1][4]).to.equal('success');
        expect(response.data[2][4]).to.equal('failed');
        expect(response.data[2][5]).to.equal('ERR001');
        expect(response.data[2][6]).to.equal('Close agent failed');
    });

    it('should handle empty file data correctly', async () => {
        const testDate = new Date();
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {}
            },
            updatedAt: testDate
        };

        const mockWFEvents = [];
        const mockFileData = [['#', 'Phone Number', 'Your Description']];

        WFRequestStub.resolves(mockWFRequest);
        WFEventStub.returns({
            sort: sandbox.stub().returns(mockWFEvents)
        });
        commonStub.resolves(mockFileData);

        await detailBatchCloseAgent(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.equal(1); // Only header row
    });

    it('should handle errors gracefully', async () => {
        const consoleLogStub = sandbox.stub(console, 'log');
        WFRequestStub.rejects(new Error('Test error'));

        await detailBatchCloseAgent(req, res);

        sinon.assert.calledOnce(consoleLogStub);
    });
});