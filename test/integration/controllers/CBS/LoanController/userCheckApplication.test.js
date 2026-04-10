const sinon = require('sinon');
const expect = require('chai').expect;

// Importing the controller
const LoanController = require('../../../../../api/controllers/CBS/LoanController');

describe('LoanController.userCheckApplication', () => {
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
          CHECK_APPLICATION_PATH: { value: '/application/check' }
        }
      }
    });

    // Stub restApi.request
    sandbox.stub(restApi, 'request');
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return application data when API call is successful', async () => {
    // Set up the request with required parameters
    req.body = {
      catalogCode: 'PERSONAL_LOAN'
    };
    
    // Mock successful response from restApi.request
    const mockResponseData = {
      err: 0,
      metadata: {
        applicationId: 'APP789',
        status: 'PENDING',
        submittedDate: '2025-04-24T10:15:00Z',
        amount: 5000,
        term: 12
      }
    };
    
    restApi.request.resolves(mockResponseData);
    
    // Call the function
    await LoanController.userCheckApplication(req, res);
    
    // Verify that restApi.request was called
    expect(restApi.request.calledOnce).to.be.true;
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });

  it('should return error when API returns error code', async () => {
    // Set up the request with required parameters
    req.body = {
      catalogCode: 'INVALID_PRODUCT'
    };
    
    // Mock error response from restApi.request
    const mockErrorResponse = {
      err: 1,
      errorMsg: 'Application not found'
    };
    
    restApi.request.resolves(mockErrorResponse);
    
    // Call the function
    await LoanController.userCheckApplication(req, res);
    
    // Verify that restApi.request was called
    expect(restApi.request.calledOnce).to.be.true;
    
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
    restApi.request.rejects(new Error('Network error'));
    
    // Call the function
    await LoanController.userCheckApplication(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });
});