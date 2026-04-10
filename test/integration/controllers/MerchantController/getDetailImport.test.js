const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { getDetailImport } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/getDetailImport.test.js

describe('MerchantController.getDetailImport', () => {
    let sandbox;
    let req, res;
    let taskQueueCollection;
    let insertedTaskId;
    
    // Mock data
    const mockTaskData = {
        funcName: 'importMerchant',
        models: 'merchant',
        status: 'completed',
        meta: {
            fileName: 'merchant_import.xlsx',
            totalRecords: 100,
            successRecords: 95,
            errorRecords: 5,
            errors: [
                { row: 5, message: 'Invalid phone number format' },
                { row: 10, message: 'Missing required field "name"' },
                { row: 15, message: 'Duplicate code' },
                { row: 20, message: 'Invalid email format' },
                { row: 25, message: 'Phone number already exists' }
            ]
        },
        createdAt: new Date(),
        type: 'file',
        uploadFor: 'merchant'
    };
    
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';

    before(async () => {
        // Initialize collections for direct database access
        taskQueueCollection = await TaskQueue.getDatastore().manager.collection(TaskQueue.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test task data
        const taskResult = await taskQueueCollection.insertOne({...mockTaskData});
        insertedTaskId = taskResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                parent: insertedTaskId,
                // These will be set by the function under test
                models: undefined,
                exportClient: undefined
            },
            info: {
                user: {
                    id: officerId,
                    name: officerName,
                    roles: ['admin']
                },
                client: {
                    code: 'admin'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '500',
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
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Mock TaskQueue.getDetailImport
        sandbox.stub(TaskQueue, 'getDetailImport').callsFake(async (req, res) => {
            // Verify the required params were set
            if (!req.body.models || !req.body.exportClient) {
                return res.invalidParams();
            }
            
            const taskId = req.body.parent;
            const task = await taskQueueCollection.findOne({ _id: ObjectId(taskId) });
            
            if (!task) {
                return res.invalidParams();
            }
            
            return res.ok({
                data: {
                    id: task._id.toString(),
                    fileName: task.meta.fileName,
                    status: task.status,
                    totalRecords: task.meta.totalRecords,
                    successRecords: task.meta.successRecords,
                    errorRecords: task.meta.errorRecords,
                    errors: task.meta.errors
                }
            });
        });
    });

    afterEach(async () => {
        // Clean up test data
        if (insertedTaskId) {
            await taskQueueCollection.deleteOne({ _id: ObjectId(insertedTaskId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return task details successfully', async () => {
        // Act
        await getDetailImport(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify TaskQueue.getDetailImport was called with correct parameters
        expect(TaskQueue.getDetailImport.calledOnce).to.be.true;
        
        // Verify req.body was modified to include required fields
        expect(req.body.models).to.equal('merchant');
        expect(req.body.exportClient).to.equal('MERCHANT');
    });

    it('should return invalidParams when parent ID is not provided', async () => {
        // Arrange
        req.body.parent = undefined;
        
        // Act
        await getDetailImport(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify TaskQueue.getDetailImport was not called
        expect(TaskQueue.getDetailImport.called).to.be.false;
    });

    it('should return serverError when a database error occurs', async () => {
        // Arrange
        TaskQueue.getDetailImport.rejects(new Error('Database connection error'));
        
        // Act
        await getDetailImport(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        
        // Verify error was logged
        expect(log.logFile.calledWith('MerchantController', 'getDetailImport')).to.be.true;
        
        // Verify log received the error stack
        const logArgs = log.logFile.firstCall.args;
        expect(logArgs[2]).to.include('Database connection error');
    });
});