const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const { importAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.importAgent', function () {
    // Request and response objects for testing
    let req, res;
    
    // Sinon sandbox for managing stubs and mocks
    let sandbox;

    // Set up test data before each test
    beforeEach(async () => {
        // Create a fresh sandbox for each test
        sandbox = sinon.createSandbox();
        
        // Create mock file data
        const mockFile = {
            name: 'test-agents.xlsx',
            data: Buffer.from('test file content'),
            size: 1000,
            mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        };
        
        // Set up test request object
        req = {
            id: 'req-id',
            info: {
                user: {
                    id: 'test-user-id',
                    email: 'test-email',
                    name: 'test-name',
                    roles: ['test-role'],
                    phone: 'test-phone',
                },
                client: {
                    code: 'officer',
                }
            },
            ipSource: 'test-ip',
            headers: {
                clientip: 'test-client-ip',
                'accept-language': 'en-US',
                'content-length': '1000',
                'cloudfront-viewer-country': 'test-country',
                'x-forwarded-for': 'test-forwarded-for',
            },
            connection: {
                remoteAddress: 'test-remote-address',
            },
            ip: 'test-ip',
            body: {
                deviceId: 'test-device-id',
                importType: 'create' // Default import type
            },
            files: {
                file: mockFile
            }
        };
        
        // Create response object with spy methods
        res = {
            ok: sandbox.spy(),
            invalidParams: sandbox.spy(),
            error: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock external dependencies
        sandbox.stub(common, 'validateFileData').returns(true);
        
        // Stub TaskQueue.importFile with successful response by default
        sandbox.stub(TaskQueue, 'importFile').resolves({ 
            success: true,
            id: 'task-123',
            status: 'pending'
        });
        
        // Stub logging function
        sandbox.stub(log, 'logFile');
    });

    // Clean up after each test
    afterEach(() => {
        // Restore stubs and spies
        sandbox.restore();
    });

    // Test the happy path - successful import with default type
    it('should process agent import successfully with default import type', async () => {
        // Execute the controller method
        await importAgent(req, res);
        
        // Verify TaskQueue.importFile was called with correct parameters
        expect(TaskQueue.importFile.calledOnce).to.be.true;
        const options = TaskQueue.importFile.firstCall.args[0];
        expect(options).to.have.property('funcName', 'importAgent');
        expect(options).to.have.property('models', 'agent');
        expect(options).to.have.property('uploadFor', 'agent');
        expect(options).to.have.property('configName', 'AGENT');
        expect(options).to.have.property('fileName', 'test-agents.xlsx');
        expect(options.cronjobEvent).to.have.property('className', 'agent');
        expect(options.cronjobEvent).to.have.property('cronjobFunc', 'importAgent');
        
        // Verify the response was successful
        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.firstCall.args[0]).to.have.property('data');
        
        // Verify logging occurred
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('officer');
        expect(log.logFile.firstCall.args[1]).to.equal('importAgent');
        expect(log.logFile.firstCall.args[2]).to.equal('SUCCESS');
    });

    // Test import with 'update' type
    it('should process agent import with update type', async () => {
        // Set import type to 'update'
        req.body.importType = 'update';
        
        // Execute the controller method
        await importAgent(req, res);
        
        // Verify TaskQueue.importFile was called with correct funcName
        expect(TaskQueue.importFile.calledOnce).to.be.true;
        const options = TaskQueue.importFile.firstCall.args[0];
        expect(options).to.have.property('funcName', 'bulkEditAgent');
        
        // Verify the response was successful
        expect(res.ok.calledOnce).to.be.true;
    });

    // Test import with 'mapping' type
    it('should process agent import with mapping type and set subFieldName', async () => {
        // Set import type to 'mapping'
        req.body.importType = 'mapping';
        
        // Execute the controller method
        await importAgent(req, res);
        
        // Verify TaskQueue.importFile was called with correct parameters
        expect(TaskQueue.importFile.calledOnce).to.be.true;
        const options = TaskQueue.importFile.firstCall.args[0];
        expect(options).to.have.property('funcName', 'mappingAgent');
        expect(options).to.have.property('subFieldName', 'mappingFields');
        
        // Verify the response was successful
        expect(res.ok.calledOnce).to.be.true;
    });

    // Test validation - file validation failure
    it('should return invalid params if file validation fails', async () => {
        // Make validation fail
        common.validateFileData.returns(false);
        
        // Execute the controller method
        await importAgent(req, res);
        
        // Verify invalid params response was returned
        expect(res.invalidParams.calledOnce).to.be.true;
        
        // Verify TaskQueue.importFile was not called
        expect(TaskQueue.importFile.called).to.be.false;
    });

    // Test error response from importFile
    it('should return error if TaskQueue.importFile returns an error', async () => {
        // Make importFile return an error
        TaskQueue.importFile.resolves({ 
            err: true, 
            errorCode: 'IMPORT_FAILED',
            message: 'Failed to import file'
        });
        
        // Execute the controller method
        await importAgent(req, res);
        
        // Verify error response was returned
        expect(res.error.calledOnce).to.be.true;
        const errorResponse = res.error.firstCall.args[0];
        expect(errorResponse).to.have.property('err', true);
        expect(errorResponse).to.have.property('errorCode', 'IMPORT_FAILED');
        
        // Verify logging did not occur
        expect(log.logFile.called).to.be.false;
    });

    // Test when no files are provided
    it('should return invalid params if no files are provided', async () => {
        // Remove files from the request
        delete req.files;
        
        // Execute the controller method
        await importAgent(req, res);
        
        // Verify invalid params response was returned
        expect(res.invalidParams.calledOnce).to.be.true;
        
        // Verify TaskQueue.importFile was not called
        expect(TaskQueue.importFile.called).to.be.false;
    });

    // Test exception handling
    it('should handle exceptions and return server error', async () => {
        // Make TaskQueue.importFile throw an exception
        TaskQueue.importFile.rejects(new Error('Import process failed'));
        
        // Execute the controller method
        await importAgent(req, res);
        
        // Verify server error response was returned
        expect(res.serverError.calledOnce).to.be.true;
        
        // Verify error is logged
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('AgentController');
        expect(log.logFile.firstCall.args[1]).to.equal(' importAgent');
        expect(log.logFile.firstCall.args[2]).to.equal('Import process failed');
    });

    // Test with files object but no file property
    it('should return invalid params if files object exists but has no file property', async () => {
        // Remove file from the files object
        delete req.files.file;
        
        // Execute the controller method
        await importAgent(req, res);
        
        // Verify invalid params response was returned
        expect(res.invalidParams.calledOnce).to.be.true;
        
        // Verify TaskQueue.importFile was not called
        expect(TaskQueue.importFile.called).to.be.false;
    });
});