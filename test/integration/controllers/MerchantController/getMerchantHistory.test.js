const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { getMerchantHistory } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.getMerchantHistory', () => {
    // Collection references for direct DB operations
    let merchantCollection, merchantHistoryCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId, insertedHistoryIds = [];
    
    // Test data
    const merchantPhone = '9876543210';
    const mockMerchantData = {
        code: 'TEST-MERCH-999',
        name: 'Test Merchant for History',
        phone: merchantPhone,
        email: 'history-test@merchant.com',
        status: 'active'
    };
    
    // History records to be inserted
    const historyRecords = [
        {
            action: 'CREATE',
            refId: null, // Will be set after merchant creation
            createdBy: { 
                id: 'user-123',
                name: 'Test User',
                roles: ['admin']
            },
            createdAt: moment().subtract(30, 'days').toDate()
        },
        {
            action: 'UPDATE',
            refId: null, // Will be set after merchant creation
            createdBy: { 
                id: 'user-456',
                name: 'Another User',
                roles: ['officer']
            },
            createdAt: moment().subtract(15, 'days').toDate()
        },
        {
            action: 'CHANGE_STATUS',
            refId: null, // Will be set after merchant creation
            createdBy: { 
                id: 'user-789',
                name: 'Status Changer',
                roles: ['admin']
            },
            createdAt: moment().subtract(5, 'days').toDate()
        }
    ];

    before(async () => {
        // Initialize collections for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        merchantHistoryCollection = await MerchantHistory.getDatastore().manager.collection(MerchantHistory.tableName);
        
        // Insert test merchant
        const merchantResult = await merchantCollection.insertOne({ ...mockMerchantData });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Update refId in history records with the actual merchant ID
        historyRecords.forEach(record => {
            record.refId = insertedMerchantId;
        });
        
        // Insert history records
        for (const record of historyRecords) {
            const result = await merchantHistoryCollection.insertOne({ ...record });
            insertedHistoryIds.push(result.insertedId.toString());
        }
    });

    after(async () => {
        // Clean up test data
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        for (const id of insertedHistoryIds) {
            await merchantHistoryCollection.deleteOne({ _id: ObjectId(id) });
        }
    });

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Setup request and response objects
        req = {
            body: {
                id: insertedMerchantId
            }
        };
        
        res = {
            invalidParams: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };

        // Stub log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return invalidParams when id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await getMerchantHistory(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return invalidParams when merchant is not found', async () => {
        // Arrange
        req.body.id = new ObjectId().toString();
        
        // Act
        await getMerchantHistory(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return merchant history with default date range', async () => {
        // Act
        await getMerchantHistory(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data');
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.greaterThan(0); // At least one record
    });

    it('should filter history by custom date range', async () => {
        // Arrange
        req.body.startDate = moment().subtract(20, 'days').format('YYYY-MM-DD');
        req.body.endDate = moment().subtract(1, 'day').format('YYYY-MM-DD');
        
        // Act
        await getMerchantHistory(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data');
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.greaterThan(0); // At least one record
    });
    
    it('should support pagination with skip and limit', async () => {
        // Arrange
        req.body.skip = 1;
        req.body.limit = 1;
        
        // Act
        await getMerchantHistory(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.equal(1);
    });

    it('should handle server errors gracefully', async () => {
        // Arrange
        sandbox.stub(MerchantHistory, 'count').throws(new Error('Database error'));
        
        // Act
        await getMerchantHistory(req, res);
        
        // Assert
        expect(res.ok.called).to.be.false;
        expect(log.logFile.calledWith('MerchantController', 'getMerchantHistory')).to.be.true;
    });
});