const sinon = require('sinon');
const { expect } = require('chai');
let xlsx = require('node-xlsx')
const { uploadMerchant } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/uploadMerchant.test.js

describe('MerchantController.uploadMerchant', () => {
    let sandbox;
    let req, res;
    let mockFileData, mockUser, mockS3Response;
    let commonStubs = {};
    let taskQueueStubs = {};
    let s3FileStream;
    let logStub;
    
    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Mock user data
        mockUser = {
            id: 'test-user-id',
            name: 'Test User',
            phone: '1234567890',
            email: 'test@example.com',
            roles: ['admin', 'officer']
        };
        
        // Mock file data
        mockFileData = {
            name: 'merchants.xlsx',
            data: Buffer.from('mock file content'),
            size: 1024,
            mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        };
        
        // Mock S3 response
        mockS3Response = {
            all: {
                Bucket: 'test-bucket',
                key: 'uploads/merchants/merchants.xlsx',
                Location: 'https://test-bucket.s3.amazonaws.com/uploads/merchants/merchants.xlsx'
            }
        };
        
        // Setup stream mock for S3 file
        s3FileStream = {
            on: sandbox.stub()
        };
        
        s3FileStream.on.withArgs('data').callsFake(function(event, callback) {
            callback(Buffer.from('mock excel data'));
            return s3FileStream;
        });
        
        s3FileStream.on.withArgs('end').callsFake(function(event, callback) {
            callback();
            return s3FileStream;
        });
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            files: {
                file: mockFileData
            },
            info: {
                user: mockUser,
                client: { code: 'admin' }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '1024',
                'cloudfront-viewer-country': 'US'
            },
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            invalidParams: sandbox.stub().returns(null),
            error: sandbox.stub().returns(null),
            serverError: sandbox.stub().returns(null)
        };
        
        // Stub common methods
        commonStubs.validateFileData = sandbox.stub(common, 'validateFileData').returns(true);
        commonStubs.uploadFile = sandbox.stub(common, 'uploadFile').resolves(mockS3Response);
        commonStubs.getObjectFromStorage = sandbox.stub(common, 'getObjectFromStorage').resolves(s3FileStream);
        commonStubs.getInfoUserLog = sandbox.stub(common, 'getInfoUserLog').returns(mockUser);
        
        // Stub TaskQueue methods
        taskQueueStubs.create = sandbox.stub(TaskQueue, 'create').resolves({});
        taskQueueStubs.getJobToPerform = sandbox.stub(TaskQueue, 'getJobToPerform').returns({});
        
        // Stub xlsx methods
        sandbox.stub(xlsx, 'parse').returns([
            {
                data: Array(10).fill(['Column1', 'Column2', 'Column3']) // 10 rows of data
            }
        ]);
        
        // Mock Config data
        sandbox.stub(Config, 'data').value({
            FILE_UPLOAD_SETTING: {
                subConfigs: {
                    MAX_ROWS_UPLOAD: {
                        value: 100 // Mock maximum allowed rows
                    }
                }
            }
        });
        
        // Stub respCode methods
        sandbox.stub(respCode, 'get').callsFake((res, code) => {
            return code === respCode.UPLOAD_FILE_SUCCESS 
                ? { message: 'Upload success' } 
                : { message: 'Upload error' };
        });
        
        // Stub log.logFile
        logStub = sandbox.stub(log, 'logFile');
    });
    
    afterEach(() => {
        sandbox.restore();
    });
    
    it('should return invalidParams when no file is provided', async () => {
        // Arrange
        req.files = null;
        
        // Act
        await uploadMerchant(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(commonStubs.uploadFile.called).to.be.false;
    });
    
    it('should return invalidParams when file validation fails', async () => {
        // Arrange
        commonStubs.validateFileData.returns(false);
        
        // Act
        await uploadMerchant(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(commonStubs.uploadFile.called).to.be.false;
    });
    
    it('should upload the file to S3 and create a task queue entry for processing', async () => {
        // Act
        await uploadMerchant(req, res);
        
				// Wait for the task to be processed
				await new Promise(resolve => setTimeout(resolve, 1000))

        // Assert
        expect(commonStubs.validateFileData.calledOnce).to.be.true;
        expect(commonStubs.uploadFile.calledOnce).to.be.true;
        expect(commonStubs.getObjectFromStorage.calledOnce).to.be.true;
        expect(taskQueueStubs.create.calledOnce).to.be.true;
        
        // Verify TaskQueue.create was called with correct parameters
        const taskQueueOptions = taskQueueStubs.create.firstCall.args[0];
        expect(taskQueueOptions).to.have.property('type', TaskQueue.TYPE.FILE);
        expect(taskQueueOptions).to.have.property('status', TaskQueue.STATUS.PENDING);
        expect(taskQueueOptions).to.have.property('funcName', TaskQueue.FUNC.UPLOADMERCHANT);
        expect(taskQueueOptions).to.have.property('models', 'TaskQueue');
        expect(taskQueueOptions).to.have.property('uploadFor', TaskQueue.UPLOAD_FOR.MERCHANT);
        expect(taskQueueOptions.meta).to.have.property('bucket', mockS3Response.all.Bucket);
        expect(taskQueueOptions.meta).to.have.property('key', mockS3Response.all.key);
        expect(taskQueueOptions.createdBy).to.have.property('name', mockUser.name);
        
        // Verify TaskQueue.getJobToPerform was called
        expect(taskQueueStubs.getJobToPerform.calledOnce).to.be.true;
        
        // Verify logging
        expect(logStub.calledOnce).to.be.true;
        expect(logStub.firstCall.args[0]).to.equal('officer');
        expect(logStub.firstCall.args[1]).to.equal('uploadMerchant');
        
        // Verify response
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal({ message: 'Upload success' });
    });
    
    it('should return error when file exceeds the maximum rows limit', async () => {
        // Arrange
        sandbox.restore();
        sandbox.stub(xlsx, 'parse').returns([
            {
                data: Array(150).fill(['Column1', 'Column2', 'Column3']) // 150 rows exceeds the 100 limit
            }
        ]);
        
        // Re-stub necessary methods after sandbox.restore()
        commonStubs.validateFileData = sandbox.stub(common, 'validateFileData').returns(true);
        commonStubs.uploadFile = sandbox.stub(common, 'uploadFile').resolves(mockS3Response);
        commonStubs.getObjectFromStorage = sandbox.stub(common, 'getObjectFromStorage').resolves(s3FileStream);
        taskQueueStubs.create = sandbox.stub(TaskQueue, 'create').resolves({});
        
        sandbox.stub(Config, 'data').value({
            FILE_UPLOAD_SETTING: {
                subConfigs: {
                    MAX_ROWS_UPLOAD: {
                        value: 100
                    }
                }
            }
        });
        
        sandbox.stub(respCode, 'get').callsFake((res, code) => {
            return code === respCode.UPLOAD_FILE_TO_MAX 
                ? { message: 'File too large' } 
                : { message: 'Other error' };
        });
        
        s3FileStream.on.withArgs('end').callsFake(function(event, callback) {
            callback();
            return s3FileStream;
        });
        
        // Act
        await uploadMerchant(req, res);
        
				// Wait for the task to be processed
				await new Promise(resolve => setTimeout(resolve, 1000))

        // Assert
        const taskQueueOptions = taskQueueStubs.create.firstCall.args[0];
        expect(taskQueueOptions).to.have.property('status', TaskQueue.STATUS.FAIL);
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal({ message: 'File too large' });
    });
    
    it('should handle errors in xlsx parsing', async () => {
        // Arrange
        sandbox.restore();
        sandbox.stub(xlsx, 'parse').throws(new Error('Parsing error'));
        
        // Re-stub necessary methods after sandbox.restore()
        commonStubs.validateFileData = sandbox.stub(common, 'validateFileData').returns(true);
        commonStubs.uploadFile = sandbox.stub(common, 'uploadFile').resolves(mockS3Response);
        commonStubs.getObjectFromStorage = sandbox.stub(common, 'getObjectFromStorage').resolves(s3FileStream);
        taskQueueStubs.create = sandbox.stub(TaskQueue, 'create').resolves({});
        logStub = sandbox.stub(log, 'logFile');
        
        s3FileStream.on.withArgs('end').callsFake(function(event, callback) {
            callback();
            return s3FileStream;
        });
        
        // Act
        await uploadMerchant(req, res);
        
				// Wait for the task to be processed
				await new Promise(resolve => setTimeout(resolve, 1000))
				
        // Assert
        expect(logStub.calledOnce).to.be.true;
        expect(taskQueueStubs.create.calledOnce).to.be.true;
        const taskQueueOptions = taskQueueStubs.create.firstCall.args[0];
        expect(taskQueueOptions).to.have.property('status', TaskQueue.STATUS.FAIL);
        expect(res.serverError.calledOnce).to.be.true;
    });
    
    it('should handle errors in TaskQueue.create', async () => {
        // Arrange
        s3FileStream.on.withArgs('end').callsFake(function(event, callback) {
            callback();
            return s3FileStream;
        });
        
        taskQueueStubs.create.rejects(new Error('TaskQueue creation error'));
        
        // Act
        await uploadMerchant(req, res);
        
				// Wait for the task to be processed
				await new Promise(resolve => setTimeout(resolve, 1000))

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
    });
});