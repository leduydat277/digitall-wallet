const chai = require('chai');
const sinon = require('sinon');
const { ObjectId } = require('mongodb');
const { createFunction } = require('../../../../api/controllers/CustomFunctionController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/controllers/CustomFunctionController/createFunction.test.js

const expect = chai.expect;

describe('CustomFunctionController.createFunction', function() {
    let sandbox;
    let req, res;
    // Store inserted document IDs for cleanup
    let insertedIds = [];
    let db, collection;

    before(async function() {
        // Get MongoDB native connection
        db = CustomFunction.getDatastore().manager;
        collection = db.collection(CustomFunction.tableName);
    });

    beforeEach(function() {
        sandbox = sinon.createSandbox();
        
        // Set up request object
        req = {
            body: {},
            info: {
                user: {
                    id: 'user123',
                    name: 'Test User',
                    roles: ['admin'],
                    email: 'test@example.com',
                    code: 'USR001'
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
            notFound: sandbox.stub().returns({ status: 404 })
        };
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
        it('should return invalidParams when name is missing', async function() {
            req.body = {
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.invalidParams.calledOnce).to.be.true;
        });
        
        it('should return invalidParams when funcStr is missing', async function() {
            req.body = {
                name: 'testFunction',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.invalidParams.calledOnce).to.be.true;
        });
        
        it('should return badRequest when name is not a string', async function() {
            req.body = {
                name: 123,
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when name format is invalid', async function() {
            req.body = {
                name: 'InvalidName!',  // Contains invalid character
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when name starts with uppercase letter', async function() {
            req.body = {
                name: 'TestFunction',  // Starts with uppercase
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when name is too short', async function() {
            req.body = {
                name: 'ab',  // Less than 3 characters
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when name is too long', async function() {
            req.body = {
                name: 'a' + 'b'.repeat(63),  // More than 63 characters
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when type is invalid', async function() {
            req.body = {
                name: 'testFunction',
                funcStr: 'function(input) { return input; }',
                type: 'invalid_type',  // Invalid type
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when description is not a string', async function() {
            req.body = {
                name: 'testFunction',
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 123  // Not a string
            };
            
            await createFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when funcStr is not a string', async function() {
            req.body = {
                name: 'testFunction',
                funcStr: 123,  // Not a string
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
    });

    describe('Database operations', function() {
        it('should return error when function name already exists', async function() {
            // First, insert a test document directly using MongoDB
            const testDoc = {
                name: 'existingFunction',
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Existing function',
                status: constant.STATUS.PENDING
            };
            
            const result = await collection.insertOne(testDoc);
            insertedIds.push(result.insertedId.toString());
            
            // Now try to create a function with the same name
            req.body = {
                name: 'existingFunction',
                funcStr: 'function(input) { return input * 2; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.error.calledOnce).to.be.true;
            const response = res.error.firstCall.args[0];
            expect(response).to.equal(respCode.EXISTED_DATA);
        });
        
        it('should successfully create a function and return it', async function() {
            req.body = {
                name: 'successFunction',
                funcStr: 'function(input) { return input; }',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function'
            };
            
            await createFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the function was inserted correctly
            const insertedDoc = await collection.findOne({ name: 'successFunction' });
            expect(insertedDoc).to.exist;
            expect(insertedDoc.name).to.equal('successFunction');
            expect(insertedDoc.funcStr).to.equal('function(input) { return input; }');
            expect(insertedDoc.type).to.equal(CustomFunction.TYPE.CUSTOM);
            expect(insertedDoc.description).to.equal('Test function');
            expect(insertedDoc.status).to.equal(constant.STATUS.PENDING);
            
            // Add to insertedIds for cleanup
            insertedIds.push(insertedDoc._id.toString());
            
            // Check that the response contains the inserted document
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.exist;
            expect(response.data.name).to.equal('successFunction');
        });
        
        it('should successfully create a function with only required fields', async function() {
            req.body = {
                name: 'minimalFunction',
                funcStr: 'function(input) { return input; }'
            };
            
            await createFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the function was inserted correctly
            const insertedDoc = await collection.findOne({ name: 'minimalFunction' });
            expect(insertedDoc).to.exist;
            expect(insertedDoc.name).to.equal('minimalFunction');
            expect(insertedDoc.funcStr).to.equal('function(input) { return input; }');
            expect(insertedDoc.status).to.equal(constant.STATUS.PENDING);
            
            // Add to insertedIds for cleanup
            insertedIds.push(insertedDoc._id.toString());
        });
        
        it('should successfully create a transaction validation function', async function() {
            req.body = {
                name: 'txnValidation',
                funcStr: 'function(input) { return true; }',
                type: CustomFunction.TYPE.TNX_VAL,
                description: 'Transaction validation function'
            };
            
            await createFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the function was inserted correctly
            const insertedDoc = await collection.findOne({ name: 'txnValidation' });
            expect(insertedDoc).to.exist;
            expect(insertedDoc.type).to.equal(CustomFunction.TYPE.TNX_VAL);
            
            // Add to insertedIds for cleanup
            insertedIds.push(insertedDoc._id.toString());
        });
        
        it('should successfully create a service action function', async function() {
            req.body = {
                name: 'serviceAction',
                funcStr: 'function(input) { return { action: "performed" }; }',
                type: CustomFunction.TYPE.SRV_ACT,
                description: 'Service action function'
            };
            
            await createFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Verify the function was inserted correctly
            const insertedDoc = await collection.findOne({ name: 'serviceAction' });
            expect(insertedDoc).to.exist;
            expect(insertedDoc.type).to.equal(CustomFunction.TYPE.SRV_ACT);
            
            // Add to insertedIds for cleanup
            insertedIds.push(insertedDoc._id.toString());
        });
    });
});