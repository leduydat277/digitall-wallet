const sinon = require('sinon');
const expect = require('chai').expect;

// Importing the controller
const LoanController = require('../../../../../api/controllers/CBS/LoanController');

describe('LoanController.userGetLoanPurpose', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  // Create mock request and response objects
  let req, res;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Create mock request object
    req = {};
    
    // Create mock response object with spies
    res = {
      ok: sandbox.spy(),
      error: sandbox.spy(),
      serverError: sandbox.spy()
    };
    
    // Stub Config.data
    sandbox.stub(Config, 'data').value({
      BRIDGE: {
        subConfigs: {
          LOAN_INT_HOST: { value: 'http://loan-api.example.com' },
          GET_LOANPURPOSE_PATH: { value: '/loan/purposes' }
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

  it('should return loan purposes when API call is successful', async () => {
    // Mock successful response from restApi.request
    const mockResponseData = {
      errorCode: 0,
      metadata: [
        { id: 1, name: 'Home Renovation' },
        { id: 2, name: 'Education' },
        { id: 3, name: 'Vehicle Purchase' }
      ]
    };
    
    restApi.request.resolves(mockResponseData);
    
    // Call the function
    await LoanController.userGetLoanPurpose(req, res);
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should return error when API returns error code', async () => {
    // Mock error response from restApi.request
    const mockErrorResponse = {
      errorCode: 1,
      errorMsg: 'Failed to retrieve loan purposes'
    };
    
    restApi.request.resolves(mockErrorResponse);
    
    // Call the function
    await LoanController.userGetLoanPurpose(req, res);
    
    // Verify that res.error was called
    expect(res.error.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should handle exceptions and return server error', async () => {
    // Mock restApi.request to throw an exception
    restApi.request.rejects(new Error('Network error'));
    
    // Call the function
    await LoanController.userGetLoanPurpose(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
  });
});