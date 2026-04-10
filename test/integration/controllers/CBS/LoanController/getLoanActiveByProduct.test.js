const sinon = require('sinon');
const expect = require('chai').expect;

// Importing the controller
const LoanController = require('../../../../../api/controllers/CBS/LoanController');

describe('LoanController.getLoanActiveByProduct', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  // Create mock request and response objects
  let req, res;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Create mock request object with body and user info
    req = {
      body: {},
      info: {
        user: {
          phone: '09123456789'
        }
      }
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
          ACTIVATED_LOAN_PATH: { value: '/loan/active' }
        }
      }
    });
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return active loans when API call is successful', async () => {
    // Set up the request with required parameters
    req.body = {
      catalogCode: 'PERSONAL_LOAN'
    };
    
    // Mock successful response from restApi.request
    const mockResponseData = {
      err: 0,
      data: {
        loanId: 'LOAN789',
        accountNumber: 'ACC123456',
        amount: 10000,
        remainingAmount: 8500,
        nextPaymentDate: '2025-05-20'
      }
    };
    
    sandbox.stub(restApi, 'request').resolves(mockResponseData);
    
    // Call the function
    await LoanController.getLoanActiveByProduct(req, res);
    
    // Verify that restApi.request was called
    expect(restApi.request.calledOnce).to.be.true;
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });

  it('should return invalidParams when catalogCode is missing', async () => {
    // Set up the request with missing catalogCode
    req.body = {};
    
    // Call the function
    await LoanController.getLoanActiveByProduct(req, res);
    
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
      catalogCode: 'INVALID_PRODUCT'
    };
    
    // Mock error response from restApi.request
    const mockErrorResponse = {
      err: 1,
      errorMsg: 'No active loans found for this product'
    };
    
    sandbox.stub(restApi, 'request').resolves(mockErrorResponse);
    
    // Call the function
    await LoanController.getLoanActiveByProduct(req, res);
    
    // Verify that res.error was called
    expect(res.error.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });

  it('should handle exceptions and return server error', async () => {
    // Set up the request with required parameters
    req.body = {
      catalogCode: 'PERSONAL_LOAN'
    };
    
    // Mock restApi.request to throw an exception
    sandbox.stub(restApi, 'request').rejects(new Error('Network error'));
    
    // Call the function
    await LoanController.getLoanActiveByProduct(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });
});