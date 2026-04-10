const chai = require('chai');
const sinon = require('sinon');
const { ObjectId } = require('mongodb');
const { testFunction } = require('../../../../api/controllers/CustomFunctionController');
// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/controllers/CustomFunctionController/testFunction.test.js

const expect = chai.expect;

describe('testFunction', function() {
  let sandbox;
  let req, res;
  let insertedIds = [];
  let db, collection;

  before(async function() {
    // Get MongoDB native connection
    db = CustomFunction.getDatastore().manager;
    collection = db.collection(CustomFunction.tableName);
    
    // Insert test custom functions directly using MongoDB driver
    const customFunctionData = [
      {
        name: 'testAddFunction',
        type: 'custom',
        description: 'Test function for adding numbers',
        funcStr: 'function(input) { return { sum: input.a + input.b }; }',
        status: 'active',
        updatedBy: {}
      },
      {
        name: 'testMultiplyFunction',
        type: 'custom',
        description: 'Test function for multiplying numbers',
        funcStr: 'function(input) { return { product: input.a * input.b }; }',
        status: 'active',
        updatedBy: {}
      },
      {
        name: 'testThrowErrorFunction',
        type: 'custom',
        description: 'Test function that throws an error',
        funcStr: 'function(input) { throw new Error("Test error"); }',
        status: 'active',
        updatedBy: {}
      },
      {
        name: 'testArrayParamsFunction',
        type: 'custom',
        description: 'Test function with array parameters',
        funcStr: 'function(a, b, c) { return { params: [a, b, c], sum: a + b + c }; }',
        status: 'active',
        updatedBy: {}
      }
    ];
    
    // Insert test data
    const result = await collection.insertMany(customFunctionData);
    insertedIds = Object.values(result.insertedIds).map(id => id.toString());
  });

  after(async function() {
    // Clean up test data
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
      notFound: sandbox.stub().returns({ status: 404 })
    };
  });

  afterEach(function() {
    sandbox.restore();
  });

  describe('Input Validation', function() {
    it('should return badRequest when funcStr is missing', async function() {
      req.body = {
        expectedOutput: [{ field: 'value', operator: '==', value: 10 }]
      };
      
      await testFunction(req, res);
      
      expect(res.badRequest.calledOnce).to.be.true;
    });
    
    it('should return badRequest when expectedOutput is missing', async function() {
      req.body = {
        funcStr: 'function(input) { return input; }'
      };
      
      await testFunction(req, res);
      
      expect(res.badRequest.calledOnce).to.be.true;
    });
  });

  describe('CustomFunction.testFunction', function() {
    it('should successfully execute a simple function with object input', async function() {
      req.body = {
        funcStr: 'function(input) { return { value: input.a + input.b }; }',
        input: { a: 5, b: 3 },
        expectedOutput: [{ field: 'value', operator: '==', value: 8 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.err).to.equal(respCode.SUCCESS.err);
      expect(response.output).to.have.property('value', 8);
    });
    
    it('should handle array input parameters correctly', async function() {
      req.body = {
        funcStr: 'function(a, b, c) { return { sum: a + b + c }; }',
        input: [1, 2, 3],
        expectedOutput: [{ field: 'sum', operator: '==', value: 6 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.output).to.have.property('sum', 6);
    });
    
    it('should handle errors in function execution', async function() {
      req.body = {
        funcStr: 'function(input) { throw new Error("Test error"); }',
        input: { a: 5 },
        expectedOutput: [{ field: 'value', operator: '==', value: 10 }]
      };
      
      await testFunction(req, res);
      
      expect(res.error.calledOnce).to.be.true;
      const response = res.error.firstCall.args[0];
      expect(response.err).to.equal(respCode.BAD_REQUEST.err);
      expect(response.message).to.include('Test error');
    });
    
    it('should handle async functions correctly', async function() {
      req.body = {
        funcStr: 'async function(input) { return { asyncValue: await Promise.resolve(input.value * 2) }; }',
        input: { value: 5 },
        expectedOutput: [{ field: 'asyncValue', operator: '==', value: 10 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.output).to.have.property('asyncValue', 10);
    });
  });

  describe('CustomFunction.validateOutput', function() {
    it('should validate equality (==) correctly', async function() {
      req.body = {
        funcStr: 'function(input) { return { value: input.value }; }',
        input: { value: 10 },
        expectedOutput: [{ field: 'value', operator: '==', value: 10 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should validate inequality (!=) correctly', async function() {
      req.body = {
        funcStr: 'function(input) { return { value: input.value }; }',
        input: { value: 10 },
        expectedOutput: [{ field: 'value', operator: '!=', value: 5 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should validate greater than (>) correctly', async function() {
      req.body = {
        funcStr: 'function(input) { return { value: input.value }; }',
        input: { value: 10 },
        expectedOutput: [{ field: 'value', operator: '>', value: 5 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should validate less than (<) correctly', async function() {
      req.body = {
        funcStr: 'function(input) { return { value: input.value }; }',
        input: { value: 10 },
        expectedOutput: [{ field: 'value', operator: '<', value: 15 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should validate greater than or equal (>=) correctly', async function() {
      req.body = {
        funcStr: 'function(input) { return { value: input.value }; }',
        input: { value: 10 },
        expectedOutput: [{ field: 'value', operator: '>=', value: 10 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should validate less than or equal (<=) correctly', async function() {
      req.body = {
        funcStr: 'function(input) { return { value: input.value }; }',
        input: { value: 10 },
        expectedOutput: [{ field: 'value', operator: '<=', value: 10 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should validate nested properties correctly', async function() {
      req.body = {
        funcStr: 'function(input) { return { user: { name: "John", age: 30 } }; }',
        input: {},
        expectedOutput: [{ field: 'user.age', operator: '==', value: 30 }]
      };
      
      await testFunction(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should return error when validation fails', async function() {
      req.body = {
        funcStr: 'function(input) { return { value: 5 }; }',
        input: {},
        expectedOutput: [{ field: 'value', operator: '==', value: 10 }]
      };
      
      await testFunction(req, res);
      
      expect(res.error.calledOnce).to.be.true;
      const response = res.error.firstCall.args[0];
      expect(response.err).to.equal(400);
      expect(response.message).to.include('Result is not match with expected');
    });
    
    it('should return error when one of multiple conditions fails', async function() {
      req.body = {
        funcStr: 'function(input) { return { name: "John", age: 30, isAdmin: false }; }',
        input: {},
        expectedOutput: [
          { field: 'name', operator: '==', value: 'John' },
          { field: 'age', operator: '<', value: 25 }, // This will fail
          { field: 'isAdmin', operator: '==', value: false }
        ]
      };
      
      await testFunction(req, res);
      
      expect(res.error.calledOnce).to.be.true;
    });
    
    it('should handle expression parsing errors', async function() {
      // Mock the expression.parse to throw an error
      const originalParse = expression.parse;
      expression.parse = sandbox.stub().throws(new Error('Expression parsing error'));
      
      req.body = {
        funcStr: 'function(input) { return { value: 10 }; }',
        input: {},
        expectedOutput: [{ field: 'value', operator: '==', value: 10 }]
      };
      
      await testFunction(req, res);
      
      expect(res.error.calledOnce).to.be.true;
      const response = res.error.firstCall.args[0];
      expect(response.err).to.equal(respCode.INTERNAL_SERVER_ERROR.err);
      
      // Restore the original method
      expression.parse = originalParse;
    });
  });
});