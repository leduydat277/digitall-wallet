const chai = require('chai');
const sinon = require('sinon');
const { ObjectId } = require('mongodb');
const { deactivateFunction } = require('../../../../api/controllers/CustomFunctionController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/CustomFunctionController/deactivateFunction.test.js

const expect = chai.expect;

describe('CustomFunctionController.deactivateFunction', function() {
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
        const activeFunction = {
            name: 'test-active-function',
            funcStr: 'function(input) { return input; }',
            type: CustomFunction.TYPE.CUSTOM,
            description: 'This is an active function for testing',
            status: constant.STATUS.ACTIVE
        };
        
        const result1 = await collection.insertOne(activeFunction);
        insertedIds.push(result1.insertedId.toString());
        
        // Function with pending status
        const pendingFunction = {
            name: 'test-pending-function',
            funcStr: 'function(input) { return input * 2; }',
            type: CustomFunction.TYPE.CUSTOM,
            description: 'This function has pending status',
            status: constant.STATUS.PENDING
        };
        
        const result2 = await collection.insertOne(pendingFunction);
        insertedIds.push(result2.insertedId.toString());
        
        // Function with inactive status
        const inactiveFunction = {
            name: 'test-inactive-function',
            funcStr: 'function(input) { return input; }',
            type: CustomFunction.TYPE.TNX_VAL,
            description: 'This function is already inactive',
            status: constant.STATUS.INACTIVE
        };
        
        const result3 = await collection.insertOne(inactiveFunction);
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
            
            await deactivateFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
            expect(redisPublishStub.called).to.be.false;
        });
        
        it('should return invalidParams when name is not a string', async function() {
            req.body = {
                name: 123 // Not a string
            };
            
            await deactivateFunction(req, res);
            
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(redisPublishStub.called).to.be.false;
        });
    });

    describe('Function validation', function() {
        it('should return notFound when function does not exist', async function() {
            req.body = {
                name: 'non-existent-function'
            };
            
            await deactivateFunction(req, res);
            
            expect(res.notFound.calledOnce).to.be.true;
            expect(redisPublishStub.called).to.be.false;
        });
        
        it('should deactivate an active function', async function() {
            req.body = {
                name: 'test-active-function'
            };
            
            await deactivateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-active-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.status).to.equal(constant.STATUS.INACTIVE);
            expect(updatedDoc.updatedBy).to.exist;
            expect(updatedDoc.updatedBy.id).to.equal(req.info.user.id);
            expect(updatedDoc.updatedBy.name).to.equal(req.info.user.name);
            expect(updatedDoc.updatedBy.roles).to.deep.equal(req.info.user.roles);
            expect(updatedDoc.updatedBy.client).to.equal(req.info.client.code);
            
            // Verify redis publish was called
            expect(redisPublishStub.calledOnce).to.be.true;
            expect(redisPublishStub.calledWith('CUSTOM_FUNCTION_INACTIVE', 'test-active-function')).to.be.true;
        });
        
        it('should deactivate a pending function', async function() {
            req.body = {
                name: 'test-pending-function'
            };
            
            await deactivateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-pending-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.status).to.equal(constant.STATUS.INACTIVE);
            
            // Verify redis publish was called
            expect(redisPublishStub.calledOnce).to.be.true;
            expect(redisPublishStub.calledWith('CUSTOM_FUNCTION_INACTIVE', 'test-pending-function')).to.be.true;
        });
        
        it('should handle already inactive functions gracefully', async function() {
            req.body = {
                name: 'test-inactive-function'
            };
            
            await deactivateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Document should still be inactive
            const updatedDoc = await collection.findOne({ name: 'test-inactive-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.status).to.equal(constant.STATUS.INACTIVE);
            
            // Redis should still be called
            expect(redisPublishStub.calledOnce).to.be.true;
            expect(redisPublishStub.calledWith('CUSTOM_FUNCTION_INACTIVE', 'test-inactive-function')).to.be.true;
        });
    });

    describe('Data object construction and function deactivation', function() {
        it('should properly construct data object with updatedBy info', async function() {
            req.body = {
                name: 'test-active-function'
            };
            
            await deactivateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify updatedBy fields in the document
            const updatedDoc = await collection.findOne({ name: 'test-active-function' });
            expect(updatedDoc.updatedBy).to.exist;
            expect(updatedDoc.updatedBy.id).to.equal(req.info.user.id);
            expect(updatedDoc.updatedBy.name).to.equal(req.info.user.name);
            expect(updatedDoc.updatedBy.roles).to.deep.equal(req.info.user.roles);
            expect(updatedDoc.updatedBy.client).to.equal(req.info.client.code);
        });
        
        it('should trim the function name before lookup', async function() {
            req.body = {
                name: '  test-active-function  ' // With whitespace
            };
            
            await deactivateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-active-function' });
            expect(updatedDoc.status).to.equal(constant.STATUS.INACTIVE);
            
            // Verify redis publish was called with the trimmed name
            expect(redisPublishStub.calledWith('CUSTOM_FUNCTION_INACTIVE', 'test-active-function')).to.be.true;
        });
        
        it('should handle different function types correctly', async function() {
            // Insert a service action function
            const srvActFunction = {
                name: 'test-srv-act-function',
                funcStr: 'function(input) { return {result: "action performed"}; }',
                type: CustomFunction.TYPE.SRV_ACT,
                description: 'Service action function',
                status: constant.STATUS.ACTIVE
            };
            
            const result = await collection.insertOne(srvActFunction);
            insertedIds.push(result.insertedId.toString());
            
            req.body = {
                name: 'test-srv-act-function'
            };
            
            await deactivateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-srv-act-function' });
            expect(updatedDoc.status).to.equal(constant.STATUS.INACTIVE);
            
            // Verify redis publish was called
            expect(redisPublishStub.calledWith('CUSTOM_FUNCTION_INACTIVE', 'test-srv-act-function')).to.be.true;
        });
    });

    describe('Error handling', function() {
        it('should handle database errors during findOne', async function() {
            req.body = {
                name: 'test-active-function'
            };
            
            // Simulate database error
            const dbError = new Error('Database connection failed');
            sandbox.stub(CustomFunction, 'findOne').throws(dbError);
            
            await deactivateFunction(req, res);
            
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.serverError.firstCall.args[0].message).to.equal(dbError.message);
            expect(redisPublishStub.called).to.be.false;
        });
        
        it('should handle database errors during updateOne', async function() {
            req.body = {
                name: 'test-active-function'
            };
            
            // Let findOne succeed but make updateOne fail
            const dbError = new Error('Update operation failed');
            sandbox.stub(CustomFunction, 'updateOne').throws(dbError);
            
            await deactivateFunction(req, res);
            
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.serverError.firstCall.args[0].message).to.equal(dbError.message);
            expect(redisPublishStub.called).to.be.false;
        });
        
        it('should handle errors during redis publish', async function() {
            req.body = {
                name: 'test-active-function'
            };
            
            // Make redis.publish throw an error
            redisPublishStub.throws(new Error('Redis connection failed'));
            
            await deactivateFunction(req, res);
            
            expect(res.serverError.calledOnce).to.be.true;
        });
    });
});