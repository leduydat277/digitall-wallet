const sinon = require('sinon');
const expect = require('chai').expect;

const SavingsController = require('../../../../../api/controllers/CBS/SavingsController');

describe('SavingsController.detailDepositAccount', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  // Create mock request and response objects
  let req, res;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Create mock request object with required parameters
    req = {
      body: {
        accountNumber: 'ACC12345678'
      },
      info: {
        user: {
          id: 123,
          phone: '09123456789'
        }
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
          BILLER_DETAIL_DEPOSIT_ACCOUNT: { value: 'http://api-endpoint/deposit-account-details' }
        }
      }
    });
    
    // Stub restApi.postBridge
    sandbox.stub(restApi, 'postBridge');
    
    // Stub CBS_SavingAccount.validateFXAccount
    sandbox.stub(CBS_SavingAccount, 'validateFXAccount');
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return deposit account details when API call is successful', async () => {
    // Mock validateFXAccount to return true (valid account)
    CBS_SavingAccount.validateFXAccount.resolves(true);
    
    // Mock successful response from restApi.postBridge
    const mockResponseData = {
      err: 0,
      data: {
        data: {
          account_number: 'ACC12345678',
          balance: '5000',
          interest_rate: 5.5
        }
      }
    };
    
    restApi.postBridge.resolves(mockResponseData);
    
    // Call the function
    await SavingsController.detailDepositAccount(req, res);
    
    // Verify that validateFXAccount was called with the correct parameters
    expect(CBS_SavingAccount.validateFXAccount.calledOnce).to.be.true;
    expect(CBS_SavingAccount.validateFXAccount.firstCall.args[0]).to.equal('ACC12345678');
    
    // Verify that restApi.postBridge was called with the correct parameters
    expect(restApi.postBridge.calledOnce).to.be.true;
    expect(restApi.postBridge.firstCall.args[0]).to.have.property('url', 'http://api-endpoint/deposit-account-details');
    expect(restApi.postBridge.firstCall.args[0].form).to.have.property('account_number', 'ACC12345678');
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should return error when account number is invalid', async () => {
    // Mock validateFXAccount to return false (invalid account)
    CBS_SavingAccount.validateFXAccount.resolves(false);
    
    // Call the function
    await SavingsController.detailDepositAccount(req, res);
    
    // Verify that validateFXAccount was called
    expect(CBS_SavingAccount.validateFXAccount.calledOnce).to.be.true;
    
    // Verify that restApi.postBridge was not called
    expect(restApi.postBridge.called).to.be.false;
    
    // Verify that res.error was called with the correct message
    expect(res.error.calledOnce).to.be.true;
    expect(res.error.firstCall.args[0]).to.have.property('message', 'Invalid Account Number');
  });

  it('should return error when API returns error code', async () => {
    // Mock validateFXAccount to return true (valid account)
    CBS_SavingAccount.validateFXAccount.resolves(true);
    
    // Mock error response from restApi.postBridge
    const mockErrorResponse = {
      err: 1,
      message: 'Failed to retrieve account details'
    };
    
    restApi.postBridge.resolves(mockErrorResponse);
    
    // Call the function
    await SavingsController.detailDepositAccount(req, res);
    
    // Verify that restApi.postBridge was called
    expect(restApi.postBridge.calledOnce).to.be.true;
    
    // Verify that res.error was called
    expect(res.error.calledOnce).to.be.true;
  });

  it('should handle exceptions and return server error', async () => {
    // Mock validateFXAccount to throw an exception
    CBS_SavingAccount.validateFXAccount.rejects(new Error('Database error'));
    
    // Call the function
    await SavingsController.detailDepositAccount(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
  });
});