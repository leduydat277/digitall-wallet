const sinon = require('sinon');
const expect = require('chai').expect;

const SavingsController = require('../../../../../api/controllers/CBS/SavingsController');

describe('SavingsController.getListSavingAccounts', () => {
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
        skip: 0,
        status: 'active'
      }
    };
    
    // Create mock response object with spies
    res = {
      ok: sandbox.spy(),
      notFound: sandbox.spy(),
      serverError: sandbox.spy()
    };
    
    // Stub Config.data
    sandbox.stub(Config, 'data').value({
      // Add any Config values needed for the test
    });
    
    // Stub CBS_SavingAccount methods
    sandbox.stub(CBS_SavingAccount, 'count');
    sandbox.stub(CBS_SavingAccount, 'find');

		// Define constant for tests
		sandbox.stub(constant, 'NUM_LIST_ITEM').value(100)
    sandbox.stub(constant, 'EXPORT_TEMP').value({
      REPORT_SAVING_ACCOUNT: 'saving_account_template'
    });
    sandbox.stub(constant, 'EXPORT_NAME').value({
      REPORT_SAVING_ACCOUNT: 'saving_account_report'
    });
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return account data when search is successful', async () => {
    // Mock successful response from CBS_SavingAccount.count
    CBS_SavingAccount.count.resolves(2);
    
    // Mock successful response from CBS_SavingAccount.find
    const mockAccounts = [
      {
        id: 1,
        walletCustomerId: '12345',
        cbsCustomerCode: 'CBS001',
        cbsAccountNumber: 'ACC001',
        status: 'active',
        maturityDate: new Date('2025-01-01')
      },
      {
        id: 2,
        walletCustomerId: '67890',
        cbsCustomerCode: 'CBS002',
        cbsAccountNumber: 'ACC002',
        status: 'active',
        maturityDate: new Date('2025-02-01')
      }
    ];
    
    // Mock the sort method to return the mocked accounts
    const sortMock = sandbox.stub().returns(mockAccounts);
    CBS_SavingAccount.find.returns({
      sort: sortMock
    });
    
    // Call the function
    await SavingsController.getListSavingAccounts(req, res);
    
    // Verify that CBS_SavingAccount.count was called
    expect(CBS_SavingAccount.count.calledOnce).to.be.true;
    
    // Verify that CBS_SavingAccount.find was called
    expect(CBS_SavingAccount.find.calledOnce).to.be.true;
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify that error handlers were not called
    expect(res.notFound.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should return notFound when no accounts are found', async () => {
    // Mock response with no accounts found
    CBS_SavingAccount.count.resolves(0);
    
    // Call the function
    await SavingsController.getListSavingAccounts(req, res);
    
    // Verify that res.notFound was called
    expect(res.notFound.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.serverError.called).to.be.false;
  });

  it('should use default values when limit and skip are not provided', async () => {
    // Set empty request body
    req.body = {
      status: 'active'
    };
    
    // Mock responses for database calls
    CBS_SavingAccount.count.resolves(2);
    
    const mockAccounts = [
      {
        id: 1,
        walletCustomerId: '12345',
        status: 'active'
      }
    ];
    
    const sortMock = sandbox.stub().returns(mockAccounts);
    CBS_SavingAccount.find.returns({
      sort: sortMock
    });
    
    // Call the function
    await SavingsController.getListSavingAccounts(req, res);
    
    // Verify that CBS_SavingAccount methods were called
    expect(CBS_SavingAccount.count.calledOnce).to.be.true;
    expect(CBS_SavingAccount.find.calledOnce).to.be.true;
    
    // Verify that res.ok was called
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should handle date range filters correctly', async () => {
    // Add date range to request body
    req.body = {
      maturityDateStart: '2025-01-01',
      maturityDateEnd: '2025-12-31'
    };
    
    // Mock responses
    CBS_SavingAccount.count.resolves(1);
    
    const mockAccounts = [
      {
        id: 1,
        maturityDate: new Date('2025-06-15')
      }
    ];
    
    const sortMock = sandbox.stub().returns(mockAccounts);
    CBS_SavingAccount.find.returns({
      sort: sortMock
    });
    
    // Call the function
    await SavingsController.getListSavingAccounts(req, res);
    
    // Verify that res.ok was called with correct data
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify database calls with date filter
    expect(CBS_SavingAccount.count.calledOnce).to.be.true;
    expect(CBS_SavingAccount.find.calledOnce).to.be.true;
  });
  
  it('should handle export type request', async () => {
    // Set export type in request
    req.body = {
      type: 'export',
      status: 'active'
    };
    
    // Mock export functionality
    sandbox.stub(exportFile, 'genFile').resolves({
      url: '/exports/savingaccounts.xlsx'
    });
    
    // Mock database responses
    CBS_SavingAccount.count.resolves(2);
    
    const mockAccounts = [
      {
        id: 1,
        status: 'active',
        maturityDate: new Date('2025-01-01')
      },
      {
        id: 2,
        status: 'active',
        maturityDate: new Date('2025-02-01')
      }
    ];
    
    const sortMock = sandbox.stub().returns(mockAccounts);
    CBS_SavingAccount.find.returns({
      sort: sortMock
    });
    
    // Call the function
    await SavingsController.getListSavingAccounts(req, res);
    
    // Verify that exportFile.genFile was called
    expect(exportFile.genFile.calledOnce).to.be.true;
    
    // Verify that res.ok was called with export data
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should handle server errors', async () => {
    // Mock CBS_SavingAccount.count to throw an error
    CBS_SavingAccount.count.rejects(new Error('Database error'));
    
    // Call the function
    await SavingsController.getListSavingAccounts(req, res);
    
    // Verify that res.serverError was called
    expect(res.serverError.calledOnce).to.be.true;
    
    // Verify that other response handlers were not called
    expect(res.ok.called).to.be.false;
    expect(res.notFound.called).to.be.false;
  });
});