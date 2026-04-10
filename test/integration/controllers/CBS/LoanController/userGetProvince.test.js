const sinon = require('sinon');
const expect = require('chai').expect;

const LoanController = require('../../../../../api/controllers/CBS/LoanController');

describe('LoanController.userGetProvince', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  // Create mock request and response objects
  let req, res;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Create mock request object with required country parameter
    req = {
      body: {
        country: 'MM'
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
          GET_PROVINCE_PATH: { value: '/provinces' }
        }
      }
    });
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return province data when API call is successful', async () => {
    // Mock successful response from restApi.request
    const mockResponseData = {
      err: 0,
      data: [
        { id: 1, name: 'Yangon' },
        { id: 2, name: 'Mandalay' }
      ]
    };
    
    sandbox.stub(restApi, 'request').resolves(mockResponseData);
    
    // Call the function
    await LoanController.userGetProvince(req, res);
    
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
      mesage: 'Failed to retrieve province data'
    };
    
    sandbox.stub(restApi, 'request').resolves(mockErrorResponse);
    
    // Call the function
    await LoanController.userGetProvince(req, res);
    
    // Verify that res.error was called
    expect(res.error.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should handle exceptions and return server error', async () => {
    // Mock restApi.request to throw an exception
    sandbox.stub(restApi, 'request').rejects(new Error('Network error'));
    
    // Call the function
    await LoanController.userGetProvince(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
  });
});