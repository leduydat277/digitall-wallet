const sinon = require('sinon');
const expect = require('chai').expect;

// Importing the controller
const LoanController = require('../../../../../api/controllers/CBS/LoanController');

describe('LoanController.getLoanRepaymentSchedule', () => {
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
          LOAN_REPAYMENT_SCHEDULE_PATH: { value: '/loan/repayment/schedule' }
        }
      }
    });
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return loan repayment schedule when API call is successful', async () => {
    // Set up the request with required parameters
    req.body = {
      account_number: 'LOAN123456',
      due_date: '2025-05-15'
    };
    
    // Mock successful response from restApi.request
    const mockResponseData = {
      err: 0,
      data: [
        {
          payment_date: '2025-05-15',
          principal: 500,
          interest: 50,
          total_payment: 550
        },
        {
          payment_date: '2025-06-15',
          principal: 500,
          interest: 45,
          total_payment: 545
        }
      ]
    };
    
    sandbox.stub(restApi, 'request').resolves(mockResponseData);
    
    // Call the function
    await LoanController.getLoanRepaymentSchedule(req, res);
    
    // Verify that restApi.request was called
    expect(restApi.request.calledOnce).to.be.true;
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });

  it('should return invalidParams when account_number is missing', async () => {
    // Set up the request with missing account_number
    req.body = {
      due_date: '2025-05-15'
    };
    
    // Call the function
    await LoanController.getLoanRepaymentSchedule(req, res);
    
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
      account_number: 'INVALID_ACCOUNT',
      due_date: '2025-05-15'
    };
    
    // Mock error response from restApi.request
    const mockErrorResponse = {
      err: 1,
      message: 'Invalid account number'
    };
    
    sandbox.stub(restApi, 'request').resolves(mockErrorResponse);
    
    // Call the function
    await LoanController.getLoanRepaymentSchedule(req, res);
    
    // Verify that res.error was called with the correct message
    expect(res.error.calledOnce).to.be.true;
    expect(res.error.firstCall.args[0].message).to.equal('Invalid account number');
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });

  it('should handle exceptions and return server error', async () => {
    // Set up the request with required parameters
    req.body = {
      account_number: 'LOAN123456',
      due_date: '2025-05-15'
    };
    
    // Mock restApi.request to throw an exception
    sandbox.stub(restApi, 'request').rejects(new Error('Network error'));
    
    // Call the function
    await LoanController.getLoanRepaymentSchedule(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
    expect(res.invalidParams.called).to.be.false;
  });
});