const sinon = require('sinon');
const expect = require('chai').expect;

describe('CBS_SavingAccount.validateFXAccount', () => {
  // Create a sandbox for stubbing
  let sandbox;
  
  beforeEach(() => {
    // Initialize sandbox
    sandbox = sinon.createSandbox();
    
    // Stub CBS_SavingAccount.find method
    sandbox.stub(CBS_SavingAccount, 'find');
    
    // Stub log.logFile to prevent actual logging during tests
    sandbox.stub(log, 'logFile');
  });
  
  afterEach(() => {
    // Restore all stubbed methods
    sandbox.restore();
  });

  it('should return false if accountNumber is not provided', async () => {
    // Test with missing accountNumber
    const result = await CBS_SavingAccount.validateFXAccount(null, { phone: '123456789' });
    
    // Check expected behavior
    expect(result).to.be.false;
    expect(CBS_SavingAccount.find.called).to.be.false;
  });

  it('should return false if user.phone is not provided', async () => {
    // Test with missing phone
    const result = await CBS_SavingAccount.validateFXAccount('ACC123', { });
    
    // Check expected behavior
    expect(result).to.be.false;
    expect(CBS_SavingAccount.find.called).to.be.false;
  });

  it('should return true when account is found', async () => {
    // Mock successful response from find()
    CBS_SavingAccount.find.returns({
			limit: sandbox.stub().returns([{ status: 'active' }])
		});
    
    // Test parameters
    const accountNumber = 'ACC123';
    const user = { phone: '123456789' };
    
    // Call the function
    const result = await CBS_SavingAccount.validateFXAccount(accountNumber, user);
    
    // Check expected behavior
    expect(result).to.be.true;
    expect(CBS_SavingAccount.find.calledOnce).to.be.true;
  });

  it('should return false when account is not found', async () => {
    // Mock empty response from find()
    CBS_SavingAccount.find.returns({
			limit: sandbox.stub().returns([]),
		});
    
    // Test parameters
    const accountNumber = 'ACC123';
    const user = { phone: '123456789' };
    
    // Call the function
    const result = await CBS_SavingAccount.validateFXAccount(accountNumber, user);
    
    // Check expected behavior
    expect(result).to.be.false;
    expect(CBS_SavingAccount.find.calledOnce).to.be.true;
  });

  it('should handle errors and log them properly', async () => {
    // Mock error from find()
    const error = new Error('Database error');
    CBS_SavingAccount.find.throws(error);
    
    // Test parameters
    const accountNumber = 'ACC123';
    const user = { phone: '123456789' };
    
    // Call the function
    await CBS_SavingAccount.validateFXAccount(accountNumber, user);

    // Verify error was logged
    expect(log.logFile.calledWith('CBS_SavingAccount', 'validateFXAccount', 'error', error.stack)).to.be.true;
  });
});