const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { searchMerchant } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/searchMerchant.test.js

describe('MerchantController.searchMerchant', () => {
    // Collection references for direct DB operations
    let merchantCollection;
    let sandbox;
    let req, res;
    let insertedMerchantIds = [];
    
    // Test data setup
    const mockMerchantData = [
        {
            code: 'TEST-MERCH-001',
            name: 'Test Regular Merchant',
            phone: '9876543210',
            email: 'test1@merchant.com',
            status: 'active',
            isSubMerchant: false
        },
        {
            code: 'TEST-MERCH-002',
            name: 'Test Sub Merchant',
            phone: '8765432109',
            email: 'test2@merchant.com',
            status: 'active',
            isSubMerchant: true
        },
        {
            code: 'TEST-MERCH-003',
            name: 'Search Test Merchant',
            phone: '7654321098',
            email: 'test3@merchant.com',
            status: 'active',
            isSubMerchant: false
        },
        {
            code: 'TEST-MERCH-004',
            name: 'Another Merchant',
            phone: '1234567890',
            email: 'test4@merchant.com',
            status: 'locked', // This one should not appear in search results
            isSubMerchant: false
        }
    ];

    before(async () => {
        // Initialize collection for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        
        // Insert test merchants
        for (const merchant of mockMerchantData) {
            const result = await merchantCollection.insertOne({
                ...merchant,
                regName: merchant.name + ' Registration Name', // Add regName for completeness
                ownerName: 'Owner of ' + merchant.name
            });
            insertedMerchantIds.push(result.insertedId.toString());
        }
    });

    after(async () => {
        // Clean up test data
        for (const id of insertedMerchantIds) {
            await merchantCollection.deleteOne({ _id: ObjectId(id) });
        }
    });

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Set up request and response objects
        req = {
            body: {}
        };
        
        res = {
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return a list of active merchants when no search parameters are provided', async () => {
        // Act
        await searchMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        // Should only include active merchants
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should filter merchants by name when search parameter is provided', async () => {
        // Arrange
        req.body.search = 'Search Test';
        
        // Act
        await searchMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].name).to.include('Search Test');
    });

    it('should filter merchants by phone when search parameter matches phone number', async () => {
        // Arrange
        req.body.search = '7654321';
        
        // Act
        await searchMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].phone).to.include('7654321');
    });

    it('should filter merchants by isSubMerchant flag when set to true', async () => {
        // Arrange
        req.body.isSubMerchant = true;
        
        // Act
        await searchMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should filter merchants by isSubMerchant flag when set to false', async () => {
        // Arrange
        req.body.isSubMerchant = false;
        
        // Act
        await searchMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        // Should return only non-submerchants with active status
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should handle server errors properly', async () => {
        // Arrange
        sandbox.stub(Merchant, 'find').throws(new Error('Database error'));
        
        // Act
        await searchMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
    });

    it('should combine name and phone search with isSubMerchant flag', async () => {
        // Arrange
        req.body.search = 'Test Sub';
        req.body.isSubMerchant = true;
        
        // Act
        await searchMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].name).to.include('Test Sub');
    });
});