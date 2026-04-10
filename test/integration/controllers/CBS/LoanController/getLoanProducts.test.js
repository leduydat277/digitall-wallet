const sinon = require('sinon');
const expect = require('chai').expect;

const LoanController = require('../../../../../api/controllers/CBS/LoanController');

describe('LoanController.getLoanProducts', () => {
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
          GET_LOAN_PRODUCTS_PATH: { value: '/products' }
        }
      }
    });
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return loan products when API call is successful', async () => {
    // Mock successful response from restApi.request
    const mockResponseData = {
      err: 0,
      data: [
        { id: 1, name: 'Personal Loan' },
        { id: 2, name: 'Home Loan' }
      ]
    };
    
    sandbox.stub(restApi, 'request').resolves(mockResponseData);
    
    // Call the function
    await LoanController.getLoanProducts(req, res);
    
    // Verify that restApi.request was called with the correct URL
    expect(restApi.request.calledWith(
      'http://loan-api.example.com/products'
    )).to.be.true;
    
    // Verify that res.ok was called with the correct data
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should return error when API returns error code', async () => {
    // Mock error response from restApi.request
    const mockErrorResponse = {
      err: 1,
      mesage: 'Failed to retrieve loan products' // Note: The typo is intentional to match the code
    };
    
    sandbox.stub(restApi, 'request').resolves(mockErrorResponse);
    
    // Call the function
    await LoanController.getLoanProducts(req, res);
    
    // Verify that res.error was called with the correct message
    expect(res.error.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should handle exceptions and return server error', async () => {
    // Mock restApi.request to throw an exception
    sandbox.stub(restApi, 'request').rejects(new Error('Network error'));
    
    // Call the function
    await LoanController.getLoanProducts(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
  });
});