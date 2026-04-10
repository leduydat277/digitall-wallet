const chai = require('chai');
const sinon = require('sinon');
const { ObjectId } = require('mongodb');
const { updateFunction } = require('../../../../api/controllers/CustomFunctionController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/controllers/CustomFunctionController/updateFunction.test.js

const expect = chai.expect;

describe('CustomFunctionController.updateFunction', function() {
    let sandbox;
    let req, res;
    let insertedIds = [];
    let db, collection;
    let pendingFunction, activeFunction;

    before(async function() {
        // Get MongoDB native connection
        db = CustomFunction.getDatastore().manager;
        collection = db.collection(CustomFunction.tableName);
    });

    beforeEach(async function() {
        sandbox = sinon.createSandbox();
        
        // Set up request object
        req = {
            body: {},
            info: {
                user: {
                    id: 'test-user-id',
                    name: 'Test User',
                    roles: ['admin'],
                    email: 'test@example.com'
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

        // Insert test document with PENDING status
        pendingFunction = {
            name: 'test-pending-function',
            funcStr: 'function(input) { return input; }',
            type: CustomFunction.TYPE.CUSTOM,
            description: 'This is a pending function for testing',
            status: constant.STATUS.PENDING
        };
        
        const pendingResult = await collection.insertOne(pendingFunction);
        insertedIds.push(pendingResult.insertedId.toString());
        
        // Insert test document with ACTIVE status that should not be updateable
        activeFunction = {
            name: 'test-active-function',
            funcStr: 'function(input) { return input * 2; }',
            type: CustomFunction.TYPE.CUSTOM,
            description: 'This is an active function that should not be updated',
            status: constant.STATUS.ACTIVE
        };
        
        const activeResult = await collection.insertOne(activeFunction);
        insertedIds.push(activeResult.insertedId.toString());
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
                description: 'Updated description',
                funcStr: 'function(input) { return input * 3; }'
            };
            
            await updateFunction(req, res);
            
            expect(res.invalidParams.calledOnce).to.be.true;
        });
        
        it('should return badRequest when name is not a string', async function() {
            req.body = {
                name: 123, // Not a string
                description: 'Updated description'
            };
            
            await updateFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when description is not a string', async function() {
            req.body = {
                name: 'test-pending-function',
                description: 123 // Not a string
            };
            
            await updateFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when funcStr is not a string', async function() {
            req.body = {
                name: 'test-pending-function',
                funcStr: 123 // Not a string
            };
            
            await updateFunction(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
    });

    describe('Function existence and status checks', function() {
        it('should return notFound when function does not exist', async function() {
            req.body = {
                name: 'non-existing-function',
                description: 'This function does not exist'
            };
            
            await updateFunction(req, res);
            
            expect(res.notFound.calledOnce).to.be.true;
        });
        
        it('should return forbidden when trying to update an active function', async function() {
            req.body = {
                name: 'test-active-function',
                description: 'Attempting to update an active function'
            };
            
            await updateFunction(req, res);
            
            expect(res.forbidden.calledOnce).to.be.true;
            expect(res.forbidden.firstCall.args[0].message).to.equal('You can not update active function.');
        });
    });

    describe('Data object construction and updates', function() {
        it('should properly construct data object with only updatedBy when no fields to update', async function() {
            req.body = {
                name: 'test-pending-function'
            };
            
            await updateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Check the document was updated with just the updatedBy field
            const updatedDoc = await collection.findOne({ name: 'test-pending-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.updatedBy).to.exist;
            expect(updatedDoc.updatedBy.id).to.equal(req.info.user.id);
            expect(updatedDoc.updatedBy.name).to.equal(req.info.user.name);
            expect(updatedDoc.updatedBy.roles).to.deep.equal(req.info.user.roles);
            expect(updatedDoc.updatedBy.email).to.equal(req.info.user.email);
            expect(updatedDoc.updatedBy.client).to.equal(req.info.client.code);
            
            // Original fields should be unchanged
            expect(updatedDoc.description).to.equal(pendingFunction.description);
            expect(updatedDoc.funcStr).to.equal(pendingFunction.funcStr);
        });
        
        it('should update description only', async function() {
            const newDescription = 'This is an updated description';
            req.body = {
                name: 'test-pending-function',
                description: newDescription
            };
            
            await updateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Check the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-pending-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.description).to.equal(newDescription);
            expect(updatedDoc.funcStr).to.equal(pendingFunction.funcStr); // Unchanged
            expect(updatedDoc.updatedBy).to.exist;
        });
        
        it('should update funcStr only', async function() {
            const newFuncStr = 'function(input) { return input * 10; }';
            req.body = {
                name: 'test-pending-function',
                funcStr: newFuncStr
            };
            
            await updateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Check the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-pending-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.funcStr).to.equal(newFuncStr);
            expect(updatedDoc.description).to.equal(pendingFunction.description); // Unchanged
            expect(updatedDoc.updatedBy).to.exist;
        });
        
        it('should update both description and funcStr', async function() {
            const newDescription = 'Both fields updated';
            const newFuncStr = 'function(input) { return input + " modified"; }';
            req.body = {
                name: 'test-pending-function',
                description: newDescription,
                funcStr: newFuncStr
            };
            
            await updateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Check the document was updated correctly
            const updatedDoc = await collection.findOne({ name: 'test-pending-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.description).to.equal(newDescription);
            expect(updatedDoc.funcStr).to.equal(newFuncStr);
            expect(updatedDoc.updatedBy).to.exist;
        });
        
        it('should maintain original type and status during update', async function() {
            req.body = {
                name: 'test-pending-function',
                description: 'Updated description'
            };
            
            await updateFunction(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            
            // Check that type and status remain unchanged
            const updatedDoc = await collection.findOne({ name: 'test-pending-function' });
            expect(updatedDoc).to.exist;
            expect(updatedDoc.type).to.equal(pendingFunction.type); // Type should be unchanged
            expect(updatedDoc.status).to.equal(constant.STATUS.PENDING); // Status should be unchanged
        });
    });

    describe('Error handling', function() {
        it('should handle database errors gracefully', async function() {
            req.body = {
                name: 'test-pending-function',
                description: 'Updated description'
            };
            
            // Simulate a database error by stubbing CustomFunction.findOne
            const dbError = new Error('Database connection failed');
            sandbox.stub(CustomFunction, 'findOne').throws(dbError);
            
            await updateFunction(req, res);
            
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.serverError.firstCall.args[0].message).to.equal(dbError.message);
        });
        
        it('should handle database errors during update', async function() {
            req.body = {
                name: 'test-pending-function',
                description: 'Updated description'
            };
            
            // Let findOne succeed but make updateOne fail
            const dbError = new Error('Update operation failed');
            sandbox.stub(CustomFunction, 'updateOne').throws(dbError);
            
            await updateFunction(req, res);
            
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.serverError.firstCall.args[0].message).to.equal(dbError.message);
        });
    });
});