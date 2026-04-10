const sinon = require('sinon');
const expect = require('chai').expect;

const SavingsController = require('../../../../../api/controllers/CBS/SavingsController');

describe('SavingsController.getAccountOfCustomer', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  // Create mock request and response objects
  let req, res;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Create mock request object with required user info
    req = {
      info: {
        user: {
          id: 123,
          phone: '09123456789'
        }
      },
      body: {
        customer_type: 'C'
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
          BILLER_GET_LIST_FIXED_DEPOSIT: { value: 'http://api-endpoint/fixed-deposits' }
        }
      }
    });
    
    // Stub restApi.postBridge
    sandbox.stub(restApi, 'postBridge');
    
    // Stub CBS_SavingAccount.find
    sandbox.stub(CBS_SavingAccount, 'find');
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return deposit account data when API call is successful', async () => {
    // Mock successful response from restApi.postBridge
    const mockResponseData = {
      err: 0,
      data: {
        data: {
          items: [
            { account_number: 'ACC001', balance: '1000' },
            { account_number: 'ACC002', balance: '2000' }
          ]
        }
      }
    };
    
    // Mock CBS_SavingAccount.find response
    const mockDeposits = [
      { cbsAccountNumber: 'ACC001', estimateInterestRate: 5.5 },
      { cbsAccountNumber: 'ACC002', estimateInterestRate: 6.0 }
    ];
    
    restApi.postBridge.resolves(mockResponseData);
    CBS_SavingAccount.find.resolves(mockDeposits);
    
    // Call the function
    await SavingsController.getAccountOfCustomer(req, res);
    
    // Verify that restApi.postBridge was called
    expect(restApi.postBridge.calledOnce).to.be.true;
  
    // Verify that CBS_SavingAccount.find was called
    expect(CBS_SavingAccount.find.calledOnce).to.be.true;
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.error.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should use default customer_type when not provided', async () => {
    // Remove customer_type from request
    req.body = {};
    
    // Mock successful responses
    restApi.postBridge.resolves({
      err: 0,
      data: { data: { items: [] } }
    });
    CBS_SavingAccount.find.resolves([]);
    
    // Call the function
    await SavingsController.getAccountOfCustomer(req, res);
    
    // Verify that default customer_type was used
    expect(restApi.postBridge.calledOnce).to.be.true;
    expect(restApi.postBridge.firstCall.args[0].form).to.have.property('customer_type', 'C');
  });

  it('should return error when API returns error code', async () => {
    // Mock error response from restApi.postBridge
    const mockErrorResponse = {
      err: 1,
      message: 'Failed to retrieve fixed deposit data'
    };
    
    restApi.postBridge.resolves(mockErrorResponse);
    
    // Call the function
    await SavingsController.getAccountOfCustomer(req, res);
    
    // Verify that res.error was called
    expect(res.error.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should filter and calculate total amount correctly', async () => {
    // Mock API response with multiple accounts
    const mockResponseData = {
      err: 0,
      data: {
        data: {
          items: [
            { account_number: 'ACC001', balance: '1000' },
            { account_number: 'ACC002', balance: '2000' },
            { account_number: 'ACC003', balance: '3000' } // This one won't match any active account
          ]
        }
      }
    };
    
    // Mock active accounts (only 2 of 3 are active)
    const mockDeposits = [
      { cbsAccountNumber: 'ACC001', estimateInterestRate: 5.5 },
      { cbsAccountNumber: 'ACC002', estimateInterestRate: 6.0 }
    ];
    
    restApi.postBridge.resolves(mockResponseData);
    CBS_SavingAccount.find.resolves(mockDeposits);
    
    // Call the function
    await SavingsController.getAccountOfCustomer(req, res);
    
    // Verify the result includes correct total amount (1000 + 2000 = 3000)
    expect(res.ok.calledOnce).to.be.true;
    expect(res.ok.firstCall.args[0].data).to.have.property('totalAmount', 3000);
  });

  it('should handle exceptions and return server error', async () => {
    // Mock restApi.postBridge to throw an exception
    restApi.postBridge.rejects(new Error('Network error'));
    
    // Call the function
    await SavingsController.getAccountOfCustomer(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.error.called).to.be.false;
  });
});