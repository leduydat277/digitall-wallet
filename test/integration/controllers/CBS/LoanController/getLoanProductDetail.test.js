const sinon = require('sinon');
const expect = require('chai').expect;

const LoanController = require('../../../../../api/controllers/CBS/LoanController');

describe('LoanController.getLoanProductDetail', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  // Create mock request and response objects
  let req, res;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Create mock request object with body
    req = {
      body: {}
    };
    
    // Create mock response object with spies
    res = {
      ok: sandbox.spy(),
      error: sandbox.spy(),
      serverError: sandbox.spy(),
      invalidParams: sandbox.spy()
    };
    
    // Stub Config.data
    sandbox.stub(Config, 'data').value({
      BRIDGE: {
        subConfigs: {
          LOAN_INT_HOST: { value: 'http://loan-api.example.com' },
          GET_LOAN_PRODUCT_DETAIL_PATH: { value: '/product/detail' }
        }
      }
    });
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return loan product detail when API call is successful', async () => {
    // Set up the request with required parameters
    req.body = {
      catalog_code: 'PERSONAL_LOAN'
    };
    
    // Mock successful response from restApi.request
    const mockResponseData = {
      err: 0,
      data: {
        id: 'PERSONAL_LOAN',
        name: 'Personal Loan',
        minAmount: 1000,
        maxAmount: 50000,
        terms: [12, 24, 36, 48]
      }
    };
    
    sandbox.stub(restApi, 'request').resolves(mockResponseData);
    
    // Call the function
    await LoanController.getLoanProductDetail(req, res);
    
    // Verify that restApi.request was called with the correct arguments
    expect(restApi.request.calledWith(
      'http://loan-api.example.com/product/detail',
      null,
      { catalog_code: 'PERSONAL_LOAN' }
    )).to.be.true;
    
    // Verify that res.ok was called with the correct data
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });

  it('should return invalidParams when catalog_code is missing', async () => {
    // Set up the request with missing required parameter
    req.body = {};
    
    // Call the function
    await LoanController.getLoanProductDetail(req, res);
    
    // Verify that res.invalidParams was called
    expect(res.invalidParams.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should return error when API returns error code', async () => {
    // Set up the request with required parameters
    req.body = {
      catalog_code: 'INVALID_CODE'
    };
    
    // Mock error response from restApi.request
    const mockErrorResponse = {
      err: 1,
      message: 'Product not found'
    };
    
    sandbox.stub(restApi, 'request').resolves(mockErrorResponse);
    
    // Call the function
    await LoanController.getLoanProductDetail(req, res);
    
    // Verify that res.error was called with the correct message
    expect(res.error.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });

  it('should handle exceptions and return server error', async () => {
    // Set up the request with required parameters
    req.body = {
      catalog_code: 'PERSONAL_LOAN'
    };
    
    // Mock restApi.request to throw an exception
    sandbox.stub(restApi, 'request').rejects(new Error('Network error'));
    
    // Call the function
    await LoanController.getLoanProductDetail(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });
});