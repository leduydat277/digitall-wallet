const assert = require('assert');
const sinon = require('sinon');
const moment = require('moment');
const { detailBatchLockSubscriber } = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.detailBatchLockSubscriber', () => {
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

        await detailBatchLockSubscriber(req, res);

        sinon.assert.calledOnce(res.notFound);
    });

    it('should process request successfully with no failures', async () => {
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {}
            },
            updatedAt: new Date()
        };

        const mockWFEvents = [{
            status: 'success',
            updatedAt: new Date(),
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

        await detailBatchLockSubscriber(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        assert(Array.isArray(response.data));
        assert.equal(response.data.length, 2); // Header + 1 data row
        assert.equal(response.data[1][4], 'success'); // Status should be 'success'
    });


    it('should handle errors gracefully', async () => {
        const consoleLogStub = sandbox.stub(console, 'log');
        WFRequestStub.rejects(new Error('Test error'));

        await detailBatchLockSubscriber(req, res);

        sinon.assert.calledOnce(consoleLogStub);
    });

    it('should process request with failed events correctly', async () => {
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {
                    '0987654321': 'Lock failed'
                }
            },
            updatedAt: new Date()
        };

        const mockWFEvents = [{
            status: 'failed',
            updatedAt: new Date(),
            metadata: {
                PhoneNumber: '0987654321'
            },
            result: {
                err: 'Lock failed',
                message: 'Lock failed'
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

        await detailBatchLockSubscriber(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        assert(Array.isArray(response.data));
        assert.equal(response.data.length, 2);
        assert.equal(response.data[1][4], 'failed');
        assert.equal(response.data[1][5], 'Lock failed');
    });

    it('should process request with mixed success and failed events', async () => {
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {
                    '0987654321': 'Lock failed'
                }
            },
            updatedAt: new Date()
        };

        const mockWFEvents = [
            {
                status: 'success',
                updatedAt: new Date(),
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
                updatedAt: new Date(),
                metadata: {
                    PhoneNumber: '0987654321'
                },
                result: {
                    err: 'Lock failed',
                    message: 'Lock failed'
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

        await detailBatchLockSubscriber(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        assert(Array.isArray(response.data));
        assert.equal(response.data.length, 3);
        assert.equal(response.data[1][4], 'success');
        assert.equal(response.data[2][4], 'failed');
        assert.equal(response.data[2][5], 'Lock failed');
    });

    it('should handle empty file data correctly', async () => {
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {}
            },
            updatedAt: new Date()
        };

        const mockWFEvents = [];
        const mockFileData = [['#', 'Phone Number', 'Your Description']];

        WFRequestStub.resolves(mockWFRequest);
        WFEventStub.returns({
            sort: sandbox.stub().returns(mockWFEvents)
        });
        commonStub.resolves(mockFileData);

        await detailBatchLockSubscriber(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        assert(Array.isArray(response.data));
        assert.equal(response.data.length, 1); // Only header row
    });

    it('should handle invalid file data format', async () => {
        const mockWFRequest = {
            id: 'test-request-id',
            metadata: {
                batchFile: 'test-file.csv',
                listFail: {}
            },
            updatedAt: new Date()
        };

        const mockWFEvents = [{
            status: 'success',
            updatedAt: new Date(),
            metadata: {
                PhoneNumber: '1234567890'
            },
            result: {}  // Empty result to simulate invalid/missing data
        }];

        // Invalid file format - missing required columns
        const mockFileData = [
            ['Invalid Column'],
            ['1', '1234567890', 'Some Description']  // Added proper data structure
        ];

        WFRequestStub.resolves(mockWFRequest);
        WFEventStub.returns({
            sort: sandbox.stub().returns(mockWFEvents)
        });
        commonStub.resolves(mockFileData);

        await detailBatchLockSubscriber(req, res);

        sinon.assert.calledOnce(res.ok);
        const response = res.ok.getCall(0).args[0];
        assert(Array.isArray(response.data));
        assert.equal(response.data.length, 2);
        // Verify the response structure
        assert.equal(response.data[0][0], '#');  // Header row
        assert.equal(response.data[1][0], '1');  // Data row
        assert.equal(response.data[1][1], '1234567890');
        assert.equal(response.data[1][4], 'success');
        assert.equal(response.data[1][5], undefined);  // Error code should be undefined
        assert.equal(response.data[1][6], undefined);  // Error message should be undefined
    });
});