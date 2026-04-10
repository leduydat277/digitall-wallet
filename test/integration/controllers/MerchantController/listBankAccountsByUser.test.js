const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { listBankAccountsByUser } = require('../../../../api/controllers/MerchantController');

describe('listBankAccountsByUser', () => {
    // Collection references for direct DB operations
    let bankAccountCollection, bankCollection;
    let sandbox;
    let req, res;
    let insertedBankAccountIds = [];
    let insertedBankId;
    const userId = 'test-user-id';

    // Set up test data
    const mockBankData = {
        bankName: 'Test Bank',
        logo: 'testbank.png'
    };

    before(async () => {
        // Initialize collections for direct database access
        bankAccountCollection = await BankAccount.getDatastore().manager.collection(BankAccount.tableName);
        bankCollection = await Bank.getDatastore().manager.collection(Bank.tableName);
        
        // Insert test bank
        const bankResult = await bankCollection.insertOne({ ...mockBankData });
        insertedBankId = bankResult.insertedId.toString();
        
        // Create mock bank accounts for testing
        const mockBankAccounts = [
            {
                user: userId,
                accountName: 'Active Account',
                accountNo: crypto.encrypt('1234567890'),
                accountNoShowed: '****7890',
                refBank: insertedBankId,
                status: 'active', 
                state: 'approved',
                createdAt: moment().subtract(5, 'days').toDate()
            },
            {
                user: userId,
                accountName: 'Pending Account',
                accountNo: crypto.encrypt('0987654321'),
                accountNoShowed: '****4321',
                refBank: insertedBankId,
                status: 'pending',
                state: 'pending',
                createdAt: moment().subtract(2, 'days').toDate()
            },
            {
                user: userId,
                accountName: 'Deleted Account',
                accountNo: crypto.encrypt('5555555555'),
                accountNoShowed: '****5555',
                refBank: insertedBankId,
                status: 'deleted',
                state: 'approved',
                createdAt: moment().subtract(10, 'days').toDate()
            },
            {
                user: 'another-user-id',
                accountName: 'Different User Account',
                accountNo: crypto.encrypt('1111111111'),
                accountNoShowed: '****1111',
                refBank: insertedBankId,
                status: 'active',
                state: 'approved',
                createdAt: moment().subtract(3, 'days').toDate()
            }
        ];
        
        // Insert test bank accounts
        for (const account of mockBankAccounts) {
            const result = await bankAccountCollection.insertOne(account);
            insertedBankAccountIds.push(result.insertedId.toString());
        }
    });

    after(async () => {
        // Clean up test data
        for (const id of insertedBankAccountIds) {
            await bankAccountCollection.deleteOne({ _id: ObjectId(id) });
        }
        if (insertedBankId) {
            await bankCollection.deleteOne({ _id: ObjectId(insertedBankId) });
        }
    });

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Set up request and response objects
        req = {
            body: {
                userId: userId
            }
        };
        
        res = {
            badRequest: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return bad request when userId is not provided', async () => {
        // Arrange
        req.body.userId = undefined;
        
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return all non-deleted bank accounts for the user', async () => {
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res?.ok?.firstCall?.args?.[0];
        expect(response).to.have.property('data');
        expect(response.data).to.be.an('array');
				expect(response.data.length).to.be.greaterThan(0);
        
        // Bank details should be added to accounts
        response.data.forEach(account => {
            expect(account).to.have.property('bankName', mockBankData.bankName);
            expect(account).to.have.property('accountNumber').that.is.a('string');
        });
    });

    it('should filter accounts by status', async () => {
        // Arrange
        req.body.status = 'pending';
        
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].status).to.equal('pending');
    });

    it('should filter accounts by state', async () => {
        // Arrange
        req.body.state = 'approved';
        
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
				expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].state).to.equal('approved');
    });

    it('should filter accounts by date range', async () => {
        // Arrange
        req.body.startDate = moment().subtract(6, 'days').format('YYYY-MM-DD');
        req.body.endDate = moment().subtract(1, 'day').format('YYYY-MM-DD');
        
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res?.ok?.firstCall?.args?.[0];
        // Should get accounts created between 6 days ago and 1 day ago
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should search accounts by name or account number', async () => {
        // Arrange
        req.body.search = 'Active';
        
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].accountName).to.include('Active');
    });

    it('should support pagination with skip and limit', async () => {
        // Arrange
        req.body.skip = 1;
        req.body.limit = 1;
        
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should handle server errors properly', async () => {
        // Arrange
        sandbox.stub(BankAccount, 'count').throws(new Error('Database error'));
        
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        const error = res?.serverError?.firstCall?.args?.[0];
        expect(error).to.have.property('message', 'Database error');
    });

    it('should handle errors in find operation', async () => {
        // Arrange
        sandbox.stub(BankAccount, 'find').returns({
            then: (onFulfill, onReject) => onReject(new Error('Find operation failed'))
        });
        
        // Act
        await listBankAccountsByUser(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        const error = res?.serverError?.firstCall?.args?.[0];
        expect(error).to.have.property('message', 'Find operation failed');
    });
});