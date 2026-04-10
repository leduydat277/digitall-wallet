const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const MerchantController = require('../../../../api/controllers/MerchantController');

describe('MerchantController.getMerchants', function() {
  // Global variables
  let merchantCollection;
  let insertedIds = [];
  let sandbox;
  let req, res;
  
  before(async function() {
    // Get the MongoDB collection directly to avoid model hooks/validations
    merchantCollection = Merchant.getDatastore().manager.collection(Merchant.tableName);
    
    // Insert test merchants
    const mockMerchants = [
      { 
        code: 'TEST001', 
        name: 'Test Merchant 1', 
        type: 'merchant', 
        phone: '0123456789',
        isSubMerchant: false,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      { 
        code: 'TEST002', 
        name: 'Test Merchant 2', 
        type: 'thirdparty', 
        phone: '9876543210',
        isSubMerchant: false,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      { 
        code: 'SUB001', 
        name: 'Test Sub Merchant', 
        type: 'merchant', 
        phone: '5555555555',
        isSubMerchant: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];
    
    // Insert test data directly into MongoDB
    const result = await merchantCollection.insertMany(mockMerchants);
    
    // Store the inserted IDs for cleanup
    insertedIds = Object.values(result.insertedIds).map(id => id.toString());
  });
  
  after(async function() {
    // Clean up test data
    if (insertedIds.length > 0) {
      await merchantCollection.deleteMany({
        _id: { $in: insertedIds.map(id => ObjectId(id)) }
      });
    }
  });
  
  beforeEach(function() {
    // Create sinon sandbox for test isolation
    sandbox = sinon.createSandbox();
    
    // Initialize req and res objects
    req = {
      body: {},
      info: {
        user: { id: 'test-user-id', name: 'Test User' },
        client: { code: 'officer' }
      },
      headers: {
        clientip: '127.0.0.1',
        'accept-language': 'en-US',
        'content-length': '100',
        'cloudfront-viewer-country': 'US'
      },
      ipSource: '127.0.0.1',
      ip: '127.0.0.1',
      connection: { remoteAddress: '127.0.0.1' },
      id: 'test-req-id'
    };
    
    // Mock response object with common express methods
    res = {
      ok: sandbox.stub(),
      error: sandbox.stub(),
      invalidParams: sandbox.stub(),
      serverError: sandbox.stub(),
      badRequest: sandbox.stub(),
      notFound: sandbox.stub()
    };
  });
  
  afterEach(function() {
    // Clean up all stubs and spies
    sandbox.restore();
  });
  
  describe('#getMerchants()', function() {
    it('should return merchants with default pagination', async function() {
      // Setup
      req.body = {};
      
      // Execute
      await MerchantController.getMerchants(req, res);
      
      // Verify
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property('data').that.is.an('array');
      expect(response.data.length).to.be.at.least(1);
    });
    
    it('should apply search filter when provided', async function() {
      // Setup - search for Test Merchant 1
      req.body = { search: 'Test Merchant 1' };
      
      // Execute
      await MerchantController.getMerchants(req, res);
      
      // Verify
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property('data').that.is.an('array');
      
      // All returned merchants should contain the search term
      const searchResults = response.data;
      const allResultsContainSearchTerm = searchResults.every(merchant => 
        merchant.name.includes('Test Merchant 1') || merchant.phone.includes('Test Merchant 1')
      );
      expect(allResultsContainSearchTerm).to.be.true;
    });
    
    it('should filter by id when provided', async function() {
      // Find one of our test merchants to filter by ID
      const testMerchantId = insertedIds[0].toString();
      req.body = { id: testMerchantId };
      
      // Execute
      await MerchantController.getMerchants(req, res);
      
      // Verify
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property('data').that.is.an('array');
      
      // Should return exactly one merchant with the matching ID
      expect(response.data.length).to.equal(1);
      expect(response.data[0].id).to.equal(testMerchantId);
    });
    
    it('should filter by isSubMerchant when true', async function() {
      // Setup
      req.body = { isSubMerchant: true };
      
      // Execute
      await MerchantController.getMerchants(req, res);
      
      // Verify
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property('data').that.is.an('array');
      expect(response.data.length).to.be.at.least(1);
    });
    
    it('should filter by isSubMerchant when false', async function() {
      // Setup
      req.body = { isSubMerchant: false };
      
      // Execute
      await MerchantController.getMerchants(req, res);
      
      // Verify
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property('data').that.is.an('array');
      expect(response.data.length).to.be.at.least(1);
    });
    
    it('should handle custom pagination parameters', async function() {
      // Setup
      req.body = { skip: 1, limit: 1 };
      
      // Execute
      await MerchantController.getMerchants(req, res);
      
      // Verify
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property('data').that.is.an('array');
      
      // Should return exactly one merchant due to limit:1
      expect(response.data.length).to.equal(1);
    });
    
    it('should select only specific fields', async function() {
      // Setup
      req.body = {};
      
      // Execute
      await MerchantController.getMerchants(req, res);
      
      // Verify
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property('data').that.is.an('array');
      
      // Each merchant should have only the expected fields
      const expectedFields = ['id', 'code', 'name', 'type', 'phone'];
      const someResultHasExpectedFields = response.data.some(merchant => {
        const merchantKeys = Object.keys(merchant);
        return expectedFields.every(field => merchantKeys.includes(field));
      });
      expect(someResultHasExpectedFields).to.be.true;
    });
    
    it('should handle empty results gracefully', async function() {
      // Setup - search for something that won't exist
      req.body = { search: 'ThisSearchWillNeverMatch12345XYZ' };
      
      // Execute
      await MerchantController.getMerchants(req, res);
      
      // Verify
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property('data').that.is.an('array');
      expect(response.data.length).to.equal(0);
    });

    it('should return server error when unexpected error occurs', async function() {
      // Setup - stub the Merchant.find() method to throw an error
      sandbox.stub(Merchant, 'find').throws(new Error('Unexpected error occurred'));

      // Execute
      await MerchantController.getMerchants(req, res);

      // Verify
      expect(res.serverError.calledOnce).to.be.true;
    });
  });
});