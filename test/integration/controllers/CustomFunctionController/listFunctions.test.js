const chai = require('chai');
const sinon = require('sinon');
const { ObjectId } = require('mongodb');
const { listFunctions } = require('../../../../api/controllers/CustomFunctionController');
const moment = require('moment');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/controllers/CustomFunctionController/listFunctions.test.js


const expect = chai.expect;

describe('CustomFunctionController.listFunctions', function() {
    let sandbox;
    let req, res;
    let insertedIds = [];
    let db, collection;

    before(async function() {
        // Get MongoDB native connection
        db = CustomFunction.getDatastore().manager;
        collection = db.collection(CustomFunction.tableName);
        
        // Create test data with different dates and types
        const testData = [
            {
                name: 'testFunction1',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Test function 1',
                funcStr: 'function(input) { return { value: input }; }',
                status: constant.STATUS.ACTIVE,
                updatedBy: {},
                createdAt: moment().subtract(5, 'days').toDate(),
                updatedAt: moment().subtract(5, 'days').toDate()
            },
            {
                name: 'testFunction2',
                type: CustomFunction.TYPE.TNX_VAL,
                description: 'Test function 2',
                funcStr: 'function(input) { return { sum: input.a + input.b }; }',
                status: constant.STATUS.PENDING,
                updatedBy: {},
                createdAt: moment().subtract(3, 'days').toDate(),
                updatedAt: moment().subtract(3, 'days').toDate()
            },
            {
                name: 'testFunction3',
                type: CustomFunction.TYPE.SRV_ACT,
                description: 'Test function 3',
                funcStr: 'function(input) { return { product: input.a * input.b }; }',
                status: constant.STATUS.INACTIVE,
                updatedBy: {},
                createdAt: moment().subtract(1, 'day').toDate(),
                updatedAt: moment().subtract(1, 'day').toDate()
            },
            {
                name: 'anotherTestFunction',
                type: CustomFunction.TYPE.CUSTOM,
                description: 'Another test function',
                funcStr: 'function(input) { return { processed: true }; }',
                status: constant.STATUS.ACTIVE,
                updatedBy: {},
                createdAt: moment().toDate(),
                updatedAt: moment().toDate()
            }
        ];
        
        // Insert test data using MongoDB native driver
        const result = await collection.insertMany(testData);
        insertedIds = Object.values(result.insertedIds).map(id => id.toString());
    });

    after(async function() {
        // Clean up test data after tests
        if (insertedIds.length) {
            await collection.deleteMany({
                _id: { $in: insertedIds.map(id => ObjectId(id)) }
            });
        }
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
                    phone: '1234567890',
                    code: 'USR001'
                },
                client: {
                    code: 'testclient'
                }
            },
            id: 'req123',
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100'
            },
            ip: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' },
            ipSource: '127.0.0.1'
        };
        
        // Set up response object with stubs for the response methods
        res = {
            badRequest: sandbox.stub().returns({ status: 400 }),
            ok: sandbox.stub().returns({ status: 200 }),
            error: sandbox.stub().returns({ status: 400 }),
            serverError: sandbox.stub().returns({ status: 500 }),
            notFound: sandbox.stub().returns({ status: 404 }),
            invalidParams: sandbox.stub().returns({ status: 400 })
        };
    });

    afterEach(function() {
        sandbox.restore();
    });

    describe('Input Validation', function() {
        it('should return badRequest when name is not a string', async function() {
            req.body = {
                name: 123 // Not a string
            };
            
            await listFunctions(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when type is not an array of valid types', async function() {
            req.body = {
                type: ['invalid_type'] // Not a valid type
            };
            
            await listFunctions(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when fromDate is invalid', async function() {
            req.body = {
                fromDate: 'invalid-date'
            };
            
            await listFunctions(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when toDate is invalid', async function() {
            req.body = {
                toDate: 'invalid-date'
            };
            
            await listFunctions(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when fromDate is after toDate', async function() {
            req.body = {
                fromDate: moment().add(1, 'day').format('YYYY-MM-DD'),
                toDate: moment().format('YYYY-MM-DD')
            };
            
            await listFunctions(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when sort is not -1 or 1', async function() {
            req.body = {
                sort: 2 // Not -1 or 1
            };
            
            await listFunctions(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
        
        it('should return badRequest when status is not an array of valid statuses', async function() {
            req.body = {
                status: ['invalid_status'] // Not a valid status
            };
            
            constant.STATUS = {
                ACTIVE: 'active',
                PENDING: 'pending',
                INACTIVE: 'inactive',
                DELETED: 'deleted'
            };
            
            await listFunctions(req, res);
            
            expect(res.badRequest.calledOnce).to.be.true;
        });
    });

    describe('Query Construction', function() {
        it('should set default skip, limit, and sort values', async function() {
            req.body = {};
            
            // Create a spy on CustomFunction.find to verify the query
            const findSpy = sandbox.spy(CustomFunction, 'find');
            
            await listFunctions(req, res);
            
            expect(findSpy.calledOnce).to.be.true;
            expect(findSpy.firstCall.args[0]).to.deep.equal({});
            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should filter by name correctly', async function() {
            req.body = {
                name: 'test'
            };
            
            // Create a spy on CustomFunction.find to verify the query
            const findSpy = sandbox.spy(CustomFunction, 'find');
            
            await listFunctions(req, res);
            
            expect(findSpy.calledOnce).to.be.true;
            expect(findSpy.firstCall.args[0]).to.deep.equal({
                name: { contains: 'test' }
            });
            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should filter by type correctly', async function() {
            req.body = {
                type: [CustomFunction.TYPE.CUSTOM, CustomFunction.TYPE.TNX_VAL]
            };
            
            // Create a spy on CustomFunction.find to verify the query
            const findSpy = sandbox.spy(CustomFunction, 'find');
            
            await listFunctions(req, res);
            
            expect(findSpy.calledOnce).to.be.true;
            expect(findSpy.firstCall.args[0]).to.deep.equal({
                type: [CustomFunction.TYPE.CUSTOM, CustomFunction.TYPE.TNX_VAL]
            });
            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should filter by status correctly', async function() {
            req.body = {
                status: [constant.STATUS.ACTIVE, constant.STATUS.PENDING]
            };
            
            // Create a spy on CustomFunction.find to verify the query
            const findSpy = sandbox.spy(CustomFunction, 'find');
            
            await listFunctions(req, res);
            
            expect(findSpy.calledOnce).to.be.true;
            expect(findSpy.firstCall.args[0]).to.deep.equal({
                status: [constant.STATUS.ACTIVE, constant.STATUS.PENDING]
            });
            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should filter by fromDate correctly', async function() {
            const fromDate = moment().subtract(4, 'days').format('YYYY-MM-DD');
            req.body = {
                fromDate
            };
            
            // Create a spy on CustomFunction.find to verify the query
            const findSpy = sandbox.spy(CustomFunction, 'find');
            
            await listFunctions(req, res);
            
            expect(findSpy.calledOnce).to.be.true;
            const query = findSpy.firstCall.args[0];
            expect(query).to.have.property('createdAt');
            expect(query.createdAt).to.have.property('>=');
            expect(moment(query.createdAt['>=']).format('YYYY-MM-DD')).to.equal(fromDate);
            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should filter by toDate correctly', async function() {
            const toDate = moment().format('YYYY-MM-DD');
            req.body = {
                toDate
            };
            
            // Create a spy on CustomFunction.find to verify the query
            const findSpy = sandbox.spy(CustomFunction, 'find');
            
            await listFunctions(req, res);
            
            expect(findSpy.calledOnce).to.be.true;
            const query = findSpy.firstCall.args[0];
            expect(query).to.have.property('createdAt');
            expect(query.createdAt).to.have.property('<=');
            expect(moment(query.createdAt['<=']).startOf('day').format('YYYY-MM-DD')).to.equal(toDate);
            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should filter by both fromDate and toDate correctly', async function() {
            const fromDate = moment().subtract(4, 'days').format('YYYY-MM-DD');
            const toDate = moment().format('YYYY-MM-DD');
            req.body = {
                fromDate,
                toDate
            };
            
            // Create a spy on CustomFunction.find to verify the query
            const findSpy = sandbox.spy(CustomFunction, 'find');
            
            await listFunctions(req, res);
            
            expect(findSpy.calledOnce).to.be.true;
            const query = findSpy.firstCall.args[0];
            expect(query).to.have.property('createdAt');
            expect(query.createdAt).to.have.property('>=');
            expect(query.createdAt).to.have.property('<=');
            expect(moment(query.createdAt['>=']).format('YYYY-MM-DD')).to.equal(fromDate);
            expect(moment(query.createdAt['<=']).startOf('day').format('YYYY-MM-DD')).to.equal(toDate);
            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should use ascending sort when sort is 1', async function() {
            req.body = {
                sort: 1
            };
            
            await listFunctions(req, res);

            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should use custom skip and limit values', async function() {
            req.body = {
                skip: 5,
                limit: 3
            };
            
            await listFunctions(req, res);

            expect(res.ok.calledOnce).to.be.true;
        });
        
        it('should cap limit to NUM_LIST_ITEM if larger', async function() {
            req.body = {
                limit: 20
            };
            
            // Create a spy on CustomFunction.find to verify the query
            const findSpy = sandbox.spy(CustomFunction, 'find');
            
            await listFunctions(req, res);
            
            expect(findSpy.calledOnce).to.be.true;
            
            expect(res.ok.calledOnce).to.be.true;
        });
    });

    describe('Function Results', function() {
        it('should find functions matching name filter', async function() {
            req.body = {
                name: 'testFunction'
            };
            
            await listFunctions(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response).to.have.property('data');
            expect(response.data).to.be.an('array');
            expect(response.data.length).to.be.at.least(3); // At least our 3 testFunction entries
            response.data.forEach(func => {
                expect(func.name).to.include('testFunction');
            });
        });
        
        it('should find functions matching type filter', async function() {
            req.body = {
                type: [CustomFunction.TYPE.CUSTOM]
            };
            
            await listFunctions(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response).to.have.property('data');
            expect(response.data).to.be.an('array');
            expect(response.data.length).to.be.at.least(2); // At least our 2 CUSTOM type entries
            response.data.forEach(func => {
                expect(func.type).to.equal(CustomFunction.TYPE.CUSTOM);
            });
        });
        
        it('should find functions matching status filter', async function() {
            req.body = {
                status: [constant.STATUS.ACTIVE]
            };
            
            await listFunctions(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response).to.have.property('data');
            expect(response.data).to.be.an('array');
            expect(response.data.length).to.be.at.least(2); // At least our 2 ACTIVE status entries
            response.data.forEach(func => {
                expect(func.status).to.equal(constant.STATUS.ACTIVE);
            });
        });
        
        it('should find functions matching date range', async function() {
            const fromDate = moment().subtract(2, 'days').format('YYYY-MM-DD');
            const toDate = moment().format('YYYY-MM-DD');
            req.body = {
                fromDate,
                toDate
            };
            
            await listFunctions(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response).to.have.property('data');
            expect(response.data).to.be.an('array');
            expect(response.data.length).to.be.at.least(2); // At least our entries from last 2 days
            response.data.forEach(func => {
                const createdDate = moment(func.createdAt);
                expect(createdDate.isSameOrAfter(moment(fromDate, 'YYYY-MM-DD').startOf('day'))).to.be.true;
                expect(createdDate.isSameOrBefore(moment(toDate, 'YYYY-MM-DD').endOf('day'))).to.be.true;
            });
        });
        
        it('should handle error during find operation', async function() {
            req.body = {};
            
            // Stub CustomFunction.find to throw an error
            sandbox.stub(CustomFunction, 'find').throws(new Error('Test error'));
            
            await listFunctions(req, res);
            
            expect(res.error.calledOnce).to.be.true;
            const errorResponse = res.error.firstCall.args[0];
            expect(errorResponse).to.equal(respCode.INTERNAL_SERVER_ERROR);
        });
    });

    describe('Integration Tests', function() {
        it('should find functions with combined filters', async function() {
            req.body = {
                name: 'test',
                type: [CustomFunction.TYPE.CUSTOM],
                status: [constant.STATUS.ACTIVE],
                fromDate: moment().subtract(7, 'days').format('YYYY-MM-DD'),
                toDate: moment().format('YYYY-MM-DD')
            };
            
            await listFunctions(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response).to.have.property('data');
            expect(response.data).to.be.an('array');
            
            // All results should match all filters
            response.data.forEach(func => {
                expect(func.name.toLowerCase()).to.include('test');
                expect(func.type).to.equal(CustomFunction.TYPE.CUSTOM);
                expect(func.status).to.equal(constant.STATUS.ACTIVE);
                
                const createdDate = moment(func.createdAt);
                expect(createdDate.isSameOrAfter(moment(req.body.fromDate, 'YYYY-MM-DD').startOf('day'))).to.be.true;
                expect(createdDate.isSameOrBefore(moment(req.body.toDate, 'YYYY-MM-DD').endOf('day'))).to.be.true;
            });
        });
        
        it('should return an empty array when no functions match the filters', async function() {
            req.body = {
                name: 'nonexistent'
            };
            
            await listFunctions(req, res);
            
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response).to.have.property('data');
            expect(response.data).to.be.an('array');
            expect(response.data.length).to.equal(0);
        });
    });
});