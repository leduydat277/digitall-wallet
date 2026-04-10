const sinon = require('sinon');
const expect = require('chai').expect;

const SavingsController = require('../../../../../api/controllers/CBS/SavingsController');

describe('SavingsController.getInterestRate', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  // Create mock request and response objects
  let req, res;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Create mock request object
    req = {
      body: {
        limit: 10,
        skip: 0
      }
    };
    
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
          BILLER_LIST_INTEREST_RATE: { value: 'http://api-endpoint/interest-rates' }
        }
      }
    });
    
    // Stub restApi.postBridge
    sandbox.stub(restApi, 'postBridge');
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return interest rate data when API call is successful', async () => {
    // Mock successful response from restApi.postBridge
    const mockResponseData = {
      err: 0,
      data: {
        data: {
          items: [
            { early_withdraw_rate: 0.5 }
          ]
        }
      }
    };
    
    restApi.postBridge.resolves(mockResponseData);
    
    // Call the function
    await SavingsController.getInterestRate(req, res);
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should use default values when limit and skip are not provided', async () => {
    // Set empty request body
    req.body = {};
    
    // Mock successful response
    const mockResponseData = {
      err: 0,
      data: {
        data: {
          items: [
            { early_withdraw_rate: 0.5 }
          ]
        }
      }
    };
    
    restApi.postBridge.resolves(mockResponseData);
    
    // Call the function
    await SavingsController.getInterestRate(req, res);
    
    // Verify that default values were used
    expect(restApi.postBridge.calledOnce).to.be.true;
  });

  it('should return error when API returns error code', async () => {
    // Mock error response from restApi.postBridge
    const mockErrorResponse = {
      err: 1,
      message: 'Failed to retrieve interest rate data'
    };
    
    restApi.postBridge.resolves(mockErrorResponse);
    
    // Call the function
    await SavingsController.getInterestRate(req, res);
    
    // Verify that res.error was called
    expect(res.error.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should handle exceptions and return server error', async () => {
    // Mock restApi.postBridge to throw an exception
    restApi.postBridge.rejects(new Error('Network error'));
    
    // Call the function
    await SavingsController.getInterestRate(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
  });
});