const sinon = require('sinon');
const { expect } = require('chai');
const { detailBatchRevesal } = require('../../../../api/controllers/WFRequestController');
const moment = require('moment');

describe('WFRequestController.detailBatchRevesal', () => {
    let req, res, sandbox;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        req = {
            body: {}
        };

        res = {
            ok: sandbox.stub(),
            notFound: sandbox.stub(),
            serverError: sandbox.stub()
        };

        // Store original global objects
        originalObjects.WFRequest = global.WFRequest;
        originalObjects.WFEvent = global.WFEvent;
        originalObjects.common = global.common;

        // Mock global WFRequest model
        global.WFRequest = {
            findOne: sandbox.stub()
        };

        // Mock global WFEvent model
        global.WFEvent = {
            find: sandbox.stub()
        };

        // Mock global common utilities
        global.common = {
            readFileMinioOrS3: sandbox.stub()
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.WFRequest = originalObjects.WFRequest;
        global.WFEvent = originalObjects.WFEvent;
        global.common = originalObjects.common;
    });

    it('should return not found when request does not exist', async () => {
        // Setup
        req.body = { requestId: '123' };
        WFRequest.findOne.resolves(null);

        // Execute
        await detailBatchRevesal(req, res);

        // Verify
        expect(WFRequest.findOne.calledWith({ id: '123' })).to.be.true;
        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should process batch reversal with failed transactions', async () => {
        // Setup test data
        const testDate = new Date();
        const requestId = '123';
        const wfRequest = {
            id: requestId,
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {
                    '1': {
                        data: { TransactionRefID: 'TRX001' },
                        errorCode: 'ERR001',
                        errorMsg: 'Test Error'
                    }
                }
            },
            updatedAt: testDate
        };

        const listTransRefId = [
            ['#', 'Transaction RefID', 'Description'],
            ['1', 'TRX001', 'Test Transaction 1'],
            ['2', 'TRX002', 'Test Transaction 2']
        ];

        const wfevents = [{
            metadata: { TransactionRefID: 'TRX002' },
            status: 'success',
            updatedAt: testDate,
            result: {
                err: null,
                message: null
            }
        }];

        // Setup mocks
        req.body = { requestId };
        WFRequest.findOne.resolves(wfRequest);
        WFEvent.find.resolves(wfevents);
        common.readFileMinioOrS3.resolves(listTransRefId);

        // Execute
        await detailBatchRevesal(req, res);

        // Verify
        expect(WFRequest.findOne.calledWith({ id: requestId })).to.be.true;
        expect(WFEvent.find.calledWith({ requestId })).to.be.true;
        expect(common.readFileMinioOrS3.calledWith('test-file.csv')).to.be.true;
        expect(res.ok.calledOnce).to.be.true;

        const expectedData = [
            ['#', 'Transaction RefID', 'Your Description', 'Update At', 'Status', 'Error Code', 'Error Message'],
            ['1', 'TRX001', 'Test Transaction 1', moment(testDate).format('DD-MM-YYYY HH:mm:ss'), 'failed', 'ERR001', 'Test Error'],
            ['2', 'TRX002', 'Test Transaction 2', moment(testDate).format('DD-MM-YYYY HH:mm:ss'), 'success', null, null]
        ];

        expect(res.ok.firstCall.args[0]).to.deep.equal({ data: expectedData });
    });

    it('should handle empty WFEvents', async () => {
        // Setup test data
        const requestId = '123';
        const wfRequest = {
            id: requestId,
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {}
            }
        };

        const listTransRefId = [
            ['#', 'Transaction RefID', 'Description'],
            ['1', 'TRX001', 'Test Transaction 1']
        ];

        // Setup mocks
        req.body = { requestId };
        WFRequest.findOne.resolves(wfRequest);
        WFEvent.find.resolves([]);
        common.readFileMinioOrS3.resolves(listTransRefId);

        // Execute
        await detailBatchRevesal(req, res);

        // Verify
        expect(res.ok.calledOnce).to.be.true;
        const expectedData = [
            ['#', 'Transaction RefID', 'Your Description', 'Update At', 'Status', 'Error Code', 'Error Message'],
            ['1', 'TRX001', 'Test Transaction 1', '', undefined, undefined, undefined]
        ];
        expect(res.ok.firstCall.args[0]).to.deep.equal({ data: expectedData });
    });

    it('should handle error during processing', async () => {
        // Setup
        req.body = { requestId: '123' };
        const testError = new Error('Test error');
        WFRequest.findOne.rejects(testError);

        // Add spy to console.log
        const consoleLogSpy = sandbox.spy(console, 'log');

        // Execute
        await detailBatchRevesal(req, res);

        // Verify
        expect(consoleLogSpy.calledWith(testError)).to.be.true;
    });

    it('should handle multiple failed transactions in listFail', async () => {
        // Setup test data
        const testDate = new Date();
        const requestId = '123';
        const wfRequest = {
            id: requestId,
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {
                    '1': {
                        data: { TransactionRefID: 'TRX001' },
                        errorCode: 'ERR001',
                        errorMsg: 'Test Error 1'
                    },
                    '2': {
                        data: { TransactionRefID: 'TRX002' },
                        errorCode: 'ERR002',
                        errorMsg: 'Test Error 2'
                    }
                }
            },
            updatedAt: testDate
        };

        const listTransRefId = [
            ['#', 'Transaction RefID', 'Description'],
            ['1', 'TRX001', 'Test Transaction 1'],
            ['2', 'TRX002', 'Test Transaction 2'],
            ['3', 'TRX003', 'Test Transaction 3']
        ];

        // Setup mocks
        req.body = { requestId };
        WFRequest.findOne.resolves(wfRequest);
        WFEvent.find.resolves([]);
        common.readFileMinioOrS3.resolves(listTransRefId);

        // Execute
        await detailBatchRevesal(req, res);

        // Verify
        const expectedData = [
            ['#', 'Transaction RefID', 'Your Description', 'Update At', 'Status', 'Error Code', 'Error Message'],
            ['1', 'TRX001', 'Test Transaction 1', moment(testDate).format('DD-MM-YYYY HH:mm:ss'), 'failed', 'ERR001', 'Test Error 1'],
            ['2', 'TRX002', 'Test Transaction 2', moment(testDate).format('DD-MM-YYYY HH:mm:ss'), 'failed', 'ERR002', 'Test Error 2'],
            ['3', 'TRX003', 'Test Transaction 3', '', undefined, undefined, undefined]
        ];
        expect(res.ok.firstCall.args[0]).to.deep.equal({ data: expectedData });
    });

    it('should handle error when reading file from MinioOrS3', async () => {
        // Setup
        req.body = { requestId: '123' };
        const wfRequest = {
            id: '123',
            metadata: {
                batchFile: 'test-file.csv'
            }
        };

        WFRequest.findOne.resolves(wfRequest);
        common.readFileMinioOrS3.rejects(new Error('File read error'));

        // Add spy to console.log
        const consoleLogSpy = sandbox.spy(console, 'log');

        // Execute
        await detailBatchRevesal(req, res);

        // Verify
        expect(consoleLogSpy.calledWith(sinon.match.has('message', 'File read error'))).to.be.true;
    });

    it('should handle WFEvents with error results', async () => {
        // Setup test data
        const testDate = new Date();
        const requestId = '123';
        const wfRequest = {
            id: requestId,
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {}
            }
        };

        const listTransRefId = [
            ['#', 'Transaction RefID', 'Description'],
            ['1', 'TRX001', 'Test Transaction 1']
        ];

        const wfevents = [{
            metadata: { TransactionRefID: 'TRX001' },
            status: 'error',
            updatedAt: testDate,
            result: {
                err: 'ERR003',
                message: 'Event Error'
            }
        }];

        // Setup mocks
        req.body = { requestId };
        WFRequest.findOne.resolves(wfRequest);
        WFEvent.find.resolves(wfevents);
        common.readFileMinioOrS3.resolves(listTransRefId);

        // Execute
        await detailBatchRevesal(req, res);

        // Verify
        const expectedData = [
            ['#', 'Transaction RefID', 'Your Description', 'Update At', 'Status', 'Error Code', 'Error Message'],
            ['1', 'TRX001', 'Test Transaction 1', moment(testDate).format('DD-MM-YYYY HH:mm:ss'), 'error', 'ERR003', 'Event Error']
        ];
        expect(res.ok.firstCall.args[0]).to.deep.equal({ data: expectedData });
    });

    it('should handle empty batch file content', async () => {
        // Setup test data
        const requestId = '123';
        const wfRequest = {
            id: requestId,
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {}
            }
        };

        // Only header, no data
        const listTransRefId = [
            ['#', 'Transaction RefID', 'Description']
        ];

        // Setup mocks
        req.body = { requestId };
        WFRequest.findOne.resolves(wfRequest);
        WFEvent.find.resolves([]);
        common.readFileMinioOrS3.resolves(listTransRefId);

        // Execute
        await detailBatchRevesal(req, res);

        // Verify
        const expectedData = [
            ['#', 'Transaction RefID', 'Your Description', 'Update At', 'Status', 'Error Code', 'Error Message']
        ];
        expect(res.ok.firstCall.args[0]).to.deep.equal({ data: expectedData });
    });
});