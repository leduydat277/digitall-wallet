const { assert, expect } = require('chai');
const sinon = require('sinon');
const moment = require('moment');
const { uploadFile } = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.uploadFile', () => {
    let req, res, sandbox;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        req = {
            files: {},
            body: {}
        };

        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub(),
            invalidParams: sandbox.stub()
        };

        // Store original global objects
        originalObjects.common = global.common;

        // Mock global common utilities
        global.common = {
            uploadFile: sandbox.stub()
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.common = originalObjects.common;
    });

    it('should upload file successfully', async () => {
        // Prepare test data
        const testFile = {
            name: 'test.jpg'
        };
        const testBucket = 'test-bucket';
        const uploadResponse = {
            data: 'https://test-url.com/test.jpg',
            all: {
                Bucket: testBucket,
                key: 'test-key'
            }
        };

        // Setup request
        req.files = { file: testFile };
        req.body = { bucket: testBucket };

        // Setup mock response
        common.uploadFile.resolves(uploadResponse);

        // Execute
        await uploadFile(req, res);

        // Verify
        expect(common.uploadFile.calledWith(testFile, testBucket)).to.be.true;
        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.firstCall.args[0]).to.deep.equal({
            data: {
                link: uploadResponse.data,
                name: testFile.name,
                Bucket: uploadResponse.all.Bucket,
                Key: uploadResponse.all.key
            }
        });
    });

    it('should return invalid params when no file provided', async () => {
        // Setup request without file
        req.files = {};
        req.body = { bucket: 'test-bucket' };

        // Execute
        await uploadFile(req, res);

        // Verify
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(common.uploadFile.called).to.be.false;
    });

    it('should handle upload error properly', async () => {
        // Prepare test data
        const testFile = {
            name: 'test.jpg'
        };
        const testBucket = 'test-bucket';
        const testError = new Error('Upload failed');

        // Setup request
        req.files = { file: testFile };
        req.body = { bucket: testBucket };

        // Setup mock to throw error
        common.uploadFile.rejects(testError);

        // Execute
        await uploadFile(req, res);

        // Verify
        expect(common.uploadFile.calledWith(testFile, testBucket)).to.be.true;
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle missing bucket parameter', async () => {
        // Prepare test data
        const testFile = {
            name: 'test.jpg'
        };

        // Setup request without bucket
        req.files = { file: testFile };
        req.body = {};

        // Setup mock response
        common.uploadFile.resolves({
            data: 'https://test-url.com/test.jpg',
            all: {
                Bucket: 'default-bucket',
                key: 'test-key'
            }
        });

        // Execute
        await uploadFile(req, res);

        // Verify
        expect(common.uploadFile.calledWith(testFile, undefined)).to.be.true;
        expect(res.ok.calledOnce).to.be.true;
    });
});