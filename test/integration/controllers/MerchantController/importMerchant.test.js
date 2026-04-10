const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { importMerchant } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/importMerchant.test.js

describe('MerchantController.importMerchant', () => {
    let sandbox;
    let req, res;
    
    // Mock data for testing
    const mockOfficer = {
        id: 'test-officer-id',
        name: 'Test Officer',
        phone: '9876543210',
        email: 'officer@test.com',
        roles: ['admin']
    };
    
    const mockFile = {
        name: 'test-merchants.xlsx',
        path: '/tmp/test-merchants.xlsx',
        size: 1024,
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    };
    
    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                importType: 'create' // Default to 'create'
            },
            info: {
                user: mockOfficer,
                client: {
                    code: 'admin'
                }
            },
            files: {
                file: mockFile
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '1000',
                'cloudfront-viewer-country': 'US'
            },
            ipSource: '127.0.0.1',
            ip: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            invalidParams: sandbox.spy(),
            error: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock common.validateFileData
        sandbox.stub(common, 'validateFileData').returns(true);
        
        // Mock log.logFile
        sandbox.stub(log, 'logFile').returns();
        
        // Mock common.getInfoUserLog
        sandbox.stub(common, 'getInfoUserLog').returns({
            id: mockOfficer.id,
            name: mockOfficer.name,
            email: mockOfficer.email,
            roles: mockOfficer.roles
        });
        
        // Mock TaskQueue.importFile
        sandbox.stub(TaskQueue, 'importFile').resolves({
            id: 'task-queue-id',
            status: 'pending',
            message: 'Import merchant task created'
        });
    });
    
    afterEach(() => {
        // Clear all stubs
        sandbox.restore();
    });
    
    it('should successfully process import request with create function', async () => {
        // Act
        await importMerchant(req, res);
        
        // Assert
        expect(common.validateFileData.calledOnce).to.be.true;
        expect(common.validateFileData.calledWith(mockFile)).to.be.true;
        
        expect(TaskQueue.importFile.calledOnce).to.be.true;
        
        const importOptions = TaskQueue.importFile.firstCall.args[0];
        expect(importOptions.funcName).to.equal('importMerchant');
        expect(importOptions.models).to.equal('merchant');
        expect(importOptions.uploadFor).to.equal('merchant');
        expect(importOptions.configName).to.equal('MERCHANT');
        expect(importOptions.file).to.equal(mockFile);
        expect(importOptions.fileName).to.equal(mockFile.name);
        expect(importOptions.user).to.deep.equal(mockOfficer);
        expect(importOptions.cronjobEvent.className).to.equal('merchant');
        expect(importOptions.cronjobEvent.cronjobFunc).to.equal('importMerchant');
        
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify audit log
        expect(log.logFile.calledWith('officer', 'importMerchant', 'SUCCESS')).to.be.true;
    });
    
    it('should successfully process import request with update function when importType is update', async () => {
        // Arrange
        req.body.importType = 'update';
        
        // Act
        await importMerchant(req, res);
        
        // Assert
        expect(common.validateFileData.calledOnce).to.be.true;
        expect(TaskQueue.importFile.calledOnce).to.be.true;
        
        const importOptions = TaskQueue.importFile.firstCall.args[0];
        expect(importOptions.funcName).to.equal('bulkEditMerchant');
        expect(importOptions.cronjobEvent.cronjobFunc).to.equal('bulkEditMerchant');
        
        expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should return invalidParams when no file is provided', async () => {
        // Arrange
        req.files = null; // No files provided
        
        // Act
        await importMerchant(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
    
    it('should return invalidParams when file validation fails', async () => {
        // Arrange
        common.validateFileData.returns(false); // File validation fails
        
        // Act
        await importMerchant(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
    
    it('should return error when TaskQueue.importFile returns error', async () => {
        // Arrange
        const importError = {
            err: 3000,
            message: 'Import failed: file format incorrect'
        };
        
        TaskQueue.importFile.resolves(importError);
        
        // Act
        await importMerchant(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.calledWith(importError)).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
    
    it('should return error when TaskQueue.importFile returns errorCode', async () => {
        // Arrange
        const importError = {
            errorCode: 3001,
            message: 'Import failed: validation errors'
        };
        
        TaskQueue.importFile.resolves(importError);
        
        // Act
        await importMerchant(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.calledWith(importError)).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
    
    it('should return serverError when an exception occurs', async () => {
        // Arrange
        TaskQueue.importFile.rejects(new Error('Database error'));
        
        // Act
        await importMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.error.called).to.be.false;
        
        // Verify error is logged
        expect(log.logFile.calledWith('AgentController', ' importAgent')).to.be.true;
    });
});