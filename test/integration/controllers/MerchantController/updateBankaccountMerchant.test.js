const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { updateBankaccountMerchant } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.updateBankaccountMerchant', () => {
    // Collection references for direct DB operations
    let merchantCollection, authCollection, bankCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId, insertedAuthId, insertedBankId;
    
    // Test data setup
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';
    const officerRoles = ['admin', 'officer'];
    
    const mockMerchantData = {
        code: 'TEST-MERCH-789',
        name: 'Test Merchant For Bank Update',
        phone: '9876543212',
        email: 'test-bank@merchant.com',
        status: 'pending',
        state: 'pending'
    };
    
    const mockBankData = {
        bankName: 'Test Bank',
        bankCode: 'TSTB',
        logo: 'test-bank-logo.png'
    };

    before(async () => {
        // Initialize collections for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        authCollection = await Auth.getDatastore().manager.collection(Auth.tableName);
        bankCollection = await Bank.getDatastore().manager.collection(Bank.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test bank
        const bankResult = await bankCollection.insertOne({
            ...mockBankData
        });
        insertedBankId = bankResult.insertedId.toString();
        
        // Insert test merchant
        const merchantResult = await merchantCollection.insertOne({
            ...mockMerchantData
        });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Insert associated auth record
        const authResult = await authCollection.insertOne({
            user: insertedMerchantId,
            client: 'merchant',
            status: 'pending'
        });
        insertedAuthId = authResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                merchant: {
                    id: insertedMerchantId
                },
                bankAccount: {
                    accountName: 'Test Account Name',
                    accountNumber: '9876543210123456',
                    bank: {
                        id: insertedBankId
                    }
                }
            },
            info: {
                user: {
                    id: officerId,
                    name: officerName,
                    roles: officerRoles
                },
                client: {
                    code: 'admin'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'cloudfront-viewer-country': 'US'
            },
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            badRequest: sandbox.spy(),
            error: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock crypto.encrypt to return a predictable value
        sandbox.stub(crypto, 'encrypt').returns('encrypted-account-number');
        
        // Mock pubsub.publish
        sandbox.stub(pubsub, 'publish').resolves();
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Mock common.getInfoUserLog
        sandbox.stub(common, 'getInfoUserLog').returns({
            id: officerId,
            name: officerName,
            roles: officerRoles
        });
    });

    afterEach(async () => {
        // Clean up all test data
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        if (insertedAuthId) {
            await authCollection.deleteOne({ _id: ObjectId(insertedAuthId) });
        }
        if (insertedBankId) {
            await bankCollection.deleteOne({ _id: ObjectId(insertedBankId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return badRequest when merchant is not provided', async () => {
        // Arrange
        req.body.merchant = undefined;
        
        // Act
        await updateBankaccountMerchant(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return badRequest when bankAccount is not provided', async () => {
        // Arrange
        req.body.bankAccount = undefined;
        
        // Act
        await updateBankaccountMerchant(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should successfully update merchant bank account', async () => {
        // Act
        await updateBankaccountMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify that merchant bank account was updated
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.status).to.equal(Merchant.STATUS.ACTIVE);
        expect(updatedMerchant.accountName).to.equal('Test Account Name');
        expect(updatedMerchant.accountNumber).to.equal('encrypted-account-number');
        expect(updatedMerchant.refBank).to.equal(insertedBankId);
        expect(updatedMerchant.activatedBy).to.have.property('id', officerId);
        expect(updatedMerchant.activatedBy).to.have.property('name', officerName);
        expect(updatedMerchant).to.have.property('statusChangedAt');
        
        // Verify that auth was updated
        const updatedAuth = await authCollection.findOne({ user: insertedMerchantId });
        expect(updatedAuth.status).to.equal(Auth.STATUS.ACTIVE);
        
        // Verify pubsub was called
        expect(pubsub.publish.calledTwice).to.be.true;
        expect(pubsub.publish.firstCall.args[0]).to.equal('MERCHANT_ACTIVATED');
        expect(pubsub.publish.secondCall.args[0]).to.equal('MERCHANT_NEW_ACTIVATED');
        expect(pubsub.publish.firstCall.args[1]).to.have.property('merchant');
        expect(pubsub.publish.firstCall.args[1].merchant).to.have.property('id', insertedMerchantId);
        
        // Verify logging occurred
        expect(log.logFile.calledWith('officer', 'updateBankaccountMerchant', 'SUCCESS')).to.be.true;
    });

    it('should handle server errors properly', async () => {
        // Arrange
        sandbox.restore(); // Remove existing stubs
        sandbox.stub(Merchant, 'update').throws(new Error('Database error'));
        sandbox.stub(log, 'logFile').returns();
        
        // Act
        await updateBankaccountMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
    });
});