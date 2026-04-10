const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { getTransactionSummary } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/getTransactionSummary.test.js

describe('MerchantController.getTransactionSummary', () => {
    // Collection references for direct DB operations
    let merchantCollection, transactionCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId, insertedSubMerchantId;
    let insertedTransactionIds = [];
    
    // Test data setup
    const merchantData = {
        code: 'TEST-MERCH-TRANS',
        name: 'Test Merchant for Transactions',
        phone: '9876543219',
        email: 'trans-test@merchant.com',
        status: 'active'
    };
    
    const subMerchantData = {
        code: 'TEST-SUB-MERCH-TRANS',
        name: 'Test Sub Merchant for Transactions',
        phone: '8765432109',
        email: 'sub-trans-test@merchant.com',
        status: 'active',
        isSubMerchant: true
    };

    // Sample transaction data
    const createTransactionData = (merchantId, subMerchantId) => {
        return [
            {
                code: 'TRANS-001',
                service: 'payment',
                status: 'done',
                sender: {
                    id: merchantId,
                    name: merchantData.name,
                    phone: merchantData.phone
                },
                receiver: {
                    id: 'some-other-id',
                    name: 'Some Other Merchant',
                    phone: '1234567890'
                },
                processedBy: {
                    id: subMerchantId,
                    name: subMerchantData.name
                },
                amount: 100,
                processedAt: new Date()
            },
            {
                code: 'TRANS-002',
                service: 'transfer',
                status: 'done',
                sender: {
                    id: 'some-other-id',
                    name: 'Some Other Merchant',
                    phone: '1234567890'
                },
                receiver: {
                    id: merchantId,
                    name: merchantData.name,
                    phone: merchantData.phone
                },
                processedBy: {
                    id: subMerchantId,
                    name: subMerchantData.name
                },
                amount: 200,
                processedAt: moment().subtract(1, 'days').toDate()
            },
            {
                code: 'TRANS-003',
                service: 'payment',
                status: 'pending',
                sender: {
                    id: merchantId,
                    name: merchantData.name,
                    phone: merchantData.phone
                },
                receiver: {
                    id: 'some-third-id',
                    name: 'Third Merchant',
                    phone: '3456789012'
                },
                processedBy: {
                    id: subMerchantId,
                    name: subMerchantData.name
                },
                amount: 300,
                processedAt: moment().subtract(5, 'days').toDate()
            }
        ];
    };

    before(async () => {
        // Initialize collections for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        transactionCollection = await Transaction.getDatastore().manager.collection(Transaction.tableName);
        
        // Insert test merchants
        const merchantResult = await merchantCollection.insertOne(merchantData);
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Set the owner for sub-merchant
        subMerchantData.owner = {
            id: insertedMerchantId,
            name: merchantData.name,
            phone: merchantData.phone
        };
        
        const subMerchantResult = await merchantCollection.insertOne(subMerchantData);
        insertedSubMerchantId = subMerchantResult.insertedId.toString();
        
        // Insert sample transactions
        const transactionDataArray = createTransactionData(insertedMerchantId, insertedSubMerchantId);
        for (const transaction of transactionDataArray) {
            const result = await transactionCollection.insertOne(transaction);
            insertedTransactionIds.push(result.insertedId.toString());
        }
    });

    after(async () => {
        // Clean up test data
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        
        if (insertedSubMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedSubMerchantId) });
        }
        
        for (const id of insertedTransactionIds) {
            await transactionCollection.deleteOne({ _id: ObjectId(id) });
        }
    });

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Setup request and response objects
        req = {
            id: 'test-req-id',
            body: {
                id: insertedMerchantId,
                skip: 0,
                limit: 10
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100'
            },
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            badRequest: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock common.getDateTimeFormat if needed
        sandbox.stub(log, 'logFile').returns();
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return badRequest when id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return transactions for a merchant', async () => {
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        
        expect(response.data[0]).to.have.property('code');
        expect(response.data[0]).to.have.property('service');
        expect(response.data[0]).to.have.property('status');
        expect(response.data[0]).to.have.property('sender');
        expect(response.data[0]).to.have.property('receiver');
    });

    it('should return transactions for a sub-merchant', async () => {
        // Arrange
        req.body.id = insertedSubMerchantId;
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        
        // Check if transactions are correctly linked to the sub-merchant
        response.data.forEach(transaction => {
            expect(transaction.processedBy.id).to.equal(insertedSubMerchantId);
        });
    });

    it('should filter transactions by date range', async () => {
        // Arrange
        req.body.startDate = moment().subtract(2, 'days').format('YYYY-MM-DD');
        req.body.endDate = moment().format('YYYY-MM-DD');
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        
        // Should only include transactions processed within the date range
        response.data.forEach(transaction => {
            const processedDate = moment(transaction.processedAt);
            expect(processedDate.isAfter(moment(req.body.startDate))).to.be.true;
            expect(processedDate.isBefore(moment(req.body.endDate).add(1, 'days'))).to.be.true;
        });
    });

    it('should filter transactions by service type', async () => {
        // Arrange
        req.body.service = 'payment';
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        
        // Should only include payment transactions
        response.data.forEach(transaction => {
            expect(transaction.service).to.equal('payment');
        });
    });

    it('should filter transactions by status', async () => {
        // Arrange
        req.body.status = 'done';
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        
        // Should only include done transactions
        response.data.forEach(transaction => {
            expect(transaction.status).to.equal('done');
        });
    });

    it('should filter transactions by code', async () => {
        // Arrange
        req.body.code = 'TRANS-001';
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        expect(response.data.length).to.equal(1);
        expect(response.data[0].code).to.equal('TRANS-001');
    });

    it('should filter transactions by sender phone', async () => {
        // Arrange
        req.body.sender = merchantData.phone;
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        
        // Should only include transactions where sender phone matches
        response.data.forEach(transaction => {
            expect(transaction.sender.phone).to.equal(merchantData.phone);
        });
    });

    it('should filter transactions by receiver phone', async () => {
        // Arrange
        req.body.receiver = '1234567890';
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        
        // Should only include transactions where receiver phone matches
        response.data.forEach(transaction => {
            expect(transaction.receiver.phone).to.equal('1234567890');
        });
    });

    it('should support pagination with skip and limit', async () => {
        // Arrange
        req.body.skip = 1;
        req.body.limit = 1;
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        expect(response.data.length).to.equal(1); // Should only return 1 transaction
    });

    it('should handle server errors properly', async () => {
        // Arrange
        sandbox.stub(Transaction, 'count').throws(new Error('Database error'));
        
        // Act
        await getTransactionSummary(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
    });
});