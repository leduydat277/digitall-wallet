const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { getListImport } = require('../../../../api/controllers/MerchantController');
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/getListImport.test.js

describe('MerchantController.getListImport', () => {
    let taskQueueCollection;
    let sandbox;
    let req, res;
    let insertedTaskIds = [];
    
    // Test data setup
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';
    const officerEmail = 'officer@test.com';
    const officerPhone = '1234567890';
    
    // Sample task queue items
    const mockTaskQueueItems = [
        {
            type: 'file',
            models: 'merchant',
            status: 'completed',
            funcName: 'importMerchant',
            uploadFor: 'merchant',
            fileName: 'merchants_import_1.xlsx',
            createdAt: new Date(Date.now() - 86400000), // 1 day ago
            meta: {
                fileName: 'merchants_import_1.xlsx',
                totalRecords: 20,
                successRecords: 18,
                errorRecords: 2
            }
        },
        {
            type: 'file',
            models: 'merchant',
            status: 'failed',
            funcName: 'importMerchant',
            uploadFor: 'merchant',
            fileName: 'merchants_import_2.xlsx',
            createdAt: new Date(Date.now() - 43200000), // 12 hours ago
            meta: {
                fileName: 'merchants_import_2.xlsx',
                totalRecords: 15,
                successRecords: 0,
                errorRecords: 15,
                error: 'Invalid file format'
            }
        },
        {
            type: 'file',
            models: 'merchant',
            status: 'pending',
            funcName: 'importMerchant',
            uploadFor: 'merchant',
            fileName: 'merchants_import_3.xlsx',
            createdAt: new Date(), // Current time
            meta: {
                fileName: 'merchants_import_3.xlsx'
            }
        }
    ];

    before(async () => {
        // Initialize collections for direct database access
        taskQueueCollection = await TaskQueue.getDatastore().manager.collection(TaskQueue.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test task queue items
        insertedTaskIds = [];
        for (const task of mockTaskQueueItems) {
            const result = await taskQueueCollection.insertOne({...task});
            insertedTaskIds.push(result.insertedId.toString());
        }
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                skip: 0,
                limit: 10,
                text: ''
            },
            info: {
                user: {
                    id: officerId,
                    name: officerName,
                    email: officerEmail,
                    phone: officerPhone,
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
        
        // Mock dependencies
        sandbox.stub(log, 'logFile').returns();
        sandbox.stub(common, 'getInfoUserLog').returns({
            id: officerId,
            name: officerName,
            email: officerEmail,
            roles: ['admin']
        });
        
        // Mock TaskQueue.getListImport to pass through to the real implementation
        sandbox.stub(TaskQueue, 'getListImport').callsFake(async (params) => {
            const { skip, limit, text, type, models } = params;
            
            let filter = {
                type: type,
                models: models
            };
            
            if (text) {
                filter.fileName = { $regex: text, $options: 'i' };
            }
            
            const total = await taskQueueCollection.countDocuments(filter);
            const items = await taskQueueCollection
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip || 0)
                .limit(limit || 10)
                .toArray();
                
            return {
                data: items.map(item => ({
                    ...item,
                    id: item._id.toString()
                })),
                count: total
            };
        });
    });

    afterEach(async () => {
        // Clean up test data
        for (const id of insertedTaskIds) {
            await taskQueueCollection.deleteOne({ _id: ObjectId(id) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return task queue data successfully', async () => {
        // Act
        await getListImport(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data');
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.greaterThan(0);    
    });

    it('should filter results based on text search', async () => {
        // Arrange
        req.body.text = 'import_2';
        
        // Act
        await getListImport(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.length(1); // Only the matching task
        expect(response.data[0].fileName).to.equal('merchants_import_2.xlsx');
        expect(response.count).to.equal(1);
    });

    it('should paginate results correctly', async () => {
        // Arrange
        req.body.skip = 1;
        req.body.limit = 1;
        
        // Act
        await getListImport(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.length(1); // One item due to limit
    });

    it('should return serverError when database error occurs', async () => {
        // Arrange
        TaskQueue.getListImport.restore();
        sandbox.stub(TaskQueue, 'getListImport').rejects(new Error('Database connection error'));
        
        // Act
        await getListImport(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        
        // Verify error is logged
        expect(log.logFile.calledWith('MerchantController', 'getListImport')).to.be.true;
    });

    it('should handle advanced queries with complex parameters', async () => {
        // Arrange - Add multiple parameters
        req.body = {
            skip: 0,
            limit: 5,
            text: 'import',
            sortBy: 'createdAt',
            sortDirection: 'desc'
        };
        
        // Act
        await getListImport(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('array');
        expect(response.count).to.be.a('number');
    });
});