const chai = require('chai');
const sinon = require('sinon');
const { ObjectId } = require('mongodb');
const { activateFunction } = require('../../../../api/controllers/CustomFunctionController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/controllers/CustomFunctionController/activateFunction.test.js

const expect = chai.expect;

describe('CustomFunctionController.activateFunction', function() {
    let sandbox;
    let req, res;
    let insertedIds = [];
    let db, collection;
    let redisPublishStub;

    before(async function() {
        // Get MongoDB native connection
        db = CustomFunction.getDatastore().manager;
        collection = db.collection(CustomFunction.tableName);
    });

    beforeEach(async function() {
        sandbox = sinon.createSandbox();
        
        // Stub redis.publish
        redisPublishStub = sandbox.stub(redis, 'publish');
        
        // Set up request object
        req = {
            body: {},
            info: {
                user: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin'],
                    client: 'testclient'
                },
                client: {
                    code: 'testclient'
                }
            }
        };
        
        // Set up response object with stubs for the response methods
        res = {
            badRequest: sandbox.stub().returns({ status: 400 }),
            invalidParams: sandbox.stub().returns({ status: 400 }),
            ok: sandbox.stub().returns({ status: 200 }),
            error: sandbox.stub().returns({ status: 400 }),
            serverError: sandbox.stub().returns({ status: 500 }),
            notFound: sandbox.stub().returns({ status: 404 }),
            forbidden: sandbox.stub().returns({ status: 403 })
        };

        // Insert test documents
        const pendingFunction = {
            name: 'test-pending-function',
            funcStr: 'function(input) { return input; }',
            type: CustomFunction.TYPE.CUSTOM,
            description: 'This is a pending function for testing',
            status: constant.STATUS.PENDING
        };
        
        const result1 = await collection.insertOne(pendingFunction);
        insertedIds.push(result1.insertedId.toString());
        
        // Function with empty funcStr (should fail validation)
        const invalidFunction = {
            name: 'test-invalid-function',
            funcStr: '',
            type: CustomFunction.TYPE.CUSTOM,
            description: 'This function has an empty funcStr',
            status: constant.STATUS.PENDING
        };
        
        const result2 = await collection.insertOne(invalidFunction);
        insertedIds.push(result2.insertedId.toString());
        
        // Function with invalid type
        const invalidTypeFunction = {
            name: 'test-invalid-type-function',
            funcStr: 'function(input) { return input; }',
            type: 'INVALID_TYPE',
            description: 'This function has an invalid type',
            status: constant.STATUS.PENDING
        };
        
        const result3 = await collection.insertOne(invalidTypeFunction);
        insertedIds.push(result3.insertedId.toString());
    });

    afterEach(async function() {
        sandbox.restore();
        
        // Clean up any documents created during the test
        if (insertedIds.length) {
            await collection.deleteMany({
                _id: { $in: insertedIds.map(id => ObjectId(id)) }
            });
            insertedIds = []; // Reset the array
        }
    });

    describe('Input validation', function() {
        it('should return badRequest when name is missing', async function() {
            req.body = {}; // No name provided
            
            await activateFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
            expect(redisPublishStub.called).to.be.false;
        });
        
        it('should return invalidParams when name is not a string', async function() {
            req.body = {
                name: 123 // Not a string
            };
            
            await activateFunction(req, res);
            
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(redisPublishStub.called).to.be.false;
        });
    });

    describe('Function validation', function() {
        it('should return notFound when function does not exist', async function() {
            req.body = {
                name: 'non-existent-function'
            };
            
            await activateFunction(req, res);
            
            expect(res.notFound.calledOnce).to.be.true;
            expect(redisPublishStub.called).to.be.false;
        });
        
        it('should return badRequest when function has empty funcStr', async function() {
            req.body = {
                name: 'test-invalid-function'
            };
            
            await activateFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
            expect(redisPublishStub.called).to.be.false;
            
            // Verify the function was not updated
            const unchangedDoc = await collection.findOne({ name: 'test-invalid-function' });
            expect(unchangedDoc.status).to.equal(constant.STATUS.PENDING);
        });
        
        it('should return badRequest when function has invalid type', async function() {
            req.body = {
                name: 'test-invalid-type-function'
            };
            
            await activateFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
            expect(redisPublishStub.called).to.be.false;
            
            // Verify the function was not updated
            const unchangedDoc = await collection.findOne({ name: 'test-invalid-type-function' });
            expect(unchangedDoc.status).to.equal(constant.STATUS.PENDING);
        });
    });

    describe('Data object construction and function activation', function() {
        it('should properly construct data object and activate function', async function() {
            req.body = {
                name: 'test-pending-function'
            };
            
            await activateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-pending-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.status).to.equal(constant.STATUS.ACTIVE);
            expect(updatedDoc.updatedBy).to.exist;
            expect(updatedDoc.updatedBy.id).to.equal(req.info.user.id);
            expect(updatedDoc.updatedBy.name).to.equal(req.info.user.name);
            expect(updatedDoc.updatedBy.roles).to.deep.equal(req.info.user.roles);
            expect(updatedDoc.updatedBy.client).to.equal(req.info.client.code);
            
            // Verify redis publish was called
            expect(redisPublishStub.calledOnce).to.be.true;
            expect(redisPublishStub.calledWith('CUSTOM_FUNCTION_ACTIVE', 'test-pending-function')).to.be.true;
        });
        
        it('should trim the function name before lookup', async function() {
            req.body = {
                name: '  test-pending-function  ' // With whitespace
            };
            
            await activateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-pending-function' });
            expect(updatedDoc.status).to.equal(constant.STATUS.ACTIVE);
            
            // Verify redis publish was called with the trimmed name
            expect(redisPublishStub.calledWith('CUSTOM_FUNCTION_ACTIVE', 'test-pending-function')).to.be.true;
        });
        
        it('should handle different function types correctly', async function() {
            // Insert a transaction validation function
            const txnValFunction = {
                name: 'test-txn-val-function',
                funcStr: 'function(input) { return true; }',
                type: CustomFunction.TYPE.TNX_VAL,
                description: 'Transaction validation function',
                status: constant.STATUS.PENDING
            };
            
            const result = await collection.insertOne(txnValFunction);
            insertedIds.push(result.insertedId.toString());
            
            req.body = {
                name: 'test-txn-val-function'
            };
            
            await activateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-txn-val-function' });
            expect(updatedDoc.status).to.equal(constant.STATUS.ACTIVE);
            
            // Verify redis publish was called
            expect(redisPublishStub.calledWith('CUSTOM_FUNCTION_ACTIVE', 'test-txn-val-function')).to.be.true;
        });
    });

    describe('Error handling', function() {
        it('should handle database errors during findOne', async function() {
            req.body = {
                name: 'test-pending-function'
            };
            
            // Simulate database error
            const dbError = new Error('Database connection failed');
            sandbox.stub(CustomFunction, 'findOne').throws(dbError);
            
            await activateFunction(req, res);
            
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.serverError.firstCall.args[0].message).to.equal(dbError.message);
            expect(redisPublishStub.called).to.be.false;
        });
        
        it('should handle database errors during updateOne', async function() {
            req.body = {
                name: 'test-pending-function'
            };
            
            // Let findOne succeed but make updateOne fail
            const dbError = new Error('Update operation failed');
            sandbox.stub(CustomFunction, 'updateOne').throws(dbError);
            
            await activateFunction(req, res);
            
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.serverError.firstCall.args[0].message).to.equal(dbError.message);
            expect(redisPublishStub.called).to.be.false;
        });
        
        it('should handle errors during redis publish', async function() {
            req.body = {
                name: 'test-pending-function'
            };
            
            // Make redis.publish throw an error
            redisPublishStub.throws(new Error('Redis connection failed'));
            
            await activateFunction(req, res);
            
            expect(res.serverError.calledOnce).to.be.true;
        });
    });
});