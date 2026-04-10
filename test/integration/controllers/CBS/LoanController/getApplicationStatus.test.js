const sinon = require('sinon');
const expect = require('chai').expect;

const LoanController = require('../../../../../api/controllers/CBS/LoanController');

describe('LoanController.getApplicationStatus', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  // Create mock request and response objects
  let req, res;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Create mock request object with body and info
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
          APPLICATION_STATUS_PATH: { value: '/application/status' }
        }
      }
    });
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return application status when API call is successful', async () => {
    // Set up the request with required parameters
    req.body = {
      catalogCode: 'PERSONAL_LOAN'
    };
    
    // Mock successful response from restApi.request
    const mockResponseData = {
      err: 0,
      data: {
        status: 'PENDING',
        applicationId: 'APP123456',
        submittedDate: '2025-04-25T10:30:00Z',
        lastUpdated: '2025-04-25T14:15:00Z'
      }
    };
    
    sandbox.stub(restApi, 'request').resolves(mockResponseData);
    
    // Call the function
    await LoanController.getApplicationStatus(req, res);
    
    // Verify that res.ok was called with the correct data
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
    await LoanController.getApplicationStatus(req, res);
    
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
      catalogCode: 'INVALID_CODE'
    };
    
    // Mock error response from restApi.request
    const mockErrorResponse = {
      err: 1,
      message: 'Application not found'
    };
    
    sandbox.stub(restApi, 'request').resolves(mockErrorResponse);
    
    // Call the function
    await LoanController.getApplicationStatus(req, res);
    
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
      catalogCode: 'PERSONAL_LOAN'
    };
    
    // Mock restApi.request to throw an exception
    sandbox.stub(restApi, 'request').rejects(new Error('Network error'));
    
    // Call the function
    await LoanController.getApplicationStatus(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });
});