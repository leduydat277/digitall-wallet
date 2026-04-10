const sinon = require('sinon');
const expect = require('chai').expect;

const SavingsController = require('../../../../../api/controllers/CBS/SavingsController');

describe('SavingsController.estimateInterestRate', () => {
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
        catalog_code: 'SAVINGS001',
        current_balance: 1000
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
          BILLER_ESTIMATE_INTEREST_RATE: { value: 'http://api-endpoint/estimate-interest' }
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

  it('should return estimated interest rate when API call is successful', async () => {
    // Mock successful response from restApi.postBridge
    const mockResponseData = {
      err: 0,
      data: {
        data: {
          estimated_interest: 50,
          interest_rate: 5
        }
      }
    };
    
    restApi.postBridge.resolves(mockResponseData);
    
    // Call the function
    await SavingsController.estimateInterestRate(req, res);
    
    // Verify that restApi.postBridge was called with correct parameters
    expect(restApi.postBridge.calledOnce).to.be.true;
    expect(restApi.postBridge.getCall(0).args[0].form.catalog_code).to.equal('SAVINGS001');
    expect(restApi.postBridge.getCall(0).args[0].form.current_balance).to.equal(1000);
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should return error when missing required parameters', async () => {
    // Set request body with missing parameters
    req.body = {
      catalog_code: 'SAVINGS001'
      // missing current_balance
    };
    
    // Call the function
    await SavingsController.estimateInterestRate(req, res);
    
    // Verify that res.error was called
    expect(res.error.calledOnce).to.be.true;
    
    // Verify that other handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
    expect(restApi.postBridge.called).to.be.false;
    
    // Test with another missing parameter
    req.body = {
      current_balance: 1000
      // missing catalog_code
    };
    
    // Reset spies
    res.error.resetHistory();
    
    // Call the function again
    await SavingsController.estimateInterestRate(req, res);
    
    // Verify that res.error was called
    expect(res.error.calledOnce).to.be.true;
  });

  it('should return error when API returns error code', async () => {
    // Mock error response from restApi.postBridge
    const mockErrorResponse = {
      err: 1,
      message: 'Failed to estimate interest rate'
    };
    
    restApi.postBridge.resolves(mockErrorResponse);
    
    // Call the function
    await SavingsController.estimateInterestRate(req, res);
    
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
    await SavingsController.estimateInterestRate(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
  });
});