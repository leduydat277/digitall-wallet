const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { findSubMerchants } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/findSubMerchants.test.js

describe('MerchantController.findSubMerchants', () => {
    // Collection references for direct DB operations
    let merchantCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId, insertedSubMerchantIds = [];
    
    // Test data setup
    const ownerId = 'owner-merchant-id';
    const ownerName = 'Owner Merchant';
    
    const mockSubMerchants = [
        {
            code: 'SUB-MERCH-1',
            name: 'Test Sub Merchant 1',
            phone: '1122334455',
            email: 'sub1@example.com',
            status: 'active',
            isSubMerchant: true,
            owner: {
                id: ownerId,
                name: ownerName
            }
        },
        {
            code: 'SUB-MERCH-2',
            name: 'Test Sub Merchant 2',
            phone: '2233445566',
            email: 'sub2@example.com',
            status: 'pending',
            isSubMerchant: true,
            owner: {
                id: ownerId,
                name: ownerName
            }
        },
        {
            code: 'SUB-MERCH-3',
            name: 'Different Sub Merchant',
            phone: '3344556677',
            email: 'different@example.com',
            status: 'active',
            isSubMerchant: true,
            owner: {
                id: ownerId,
                name: ownerName
            }
        }
    ];

    before(async () => {
        // Initialize collection for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        
        // Insert test sub-merchants
        for (const subMerchant of mockSubMerchants) {
            const result = await merchantCollection.insertOne(subMerchant);
            insertedSubMerchantIds.push(result.insertedId.toString());
        }
    });

    after(async () => {
        // Clean up test data
        for (const id of insertedSubMerchantIds) {
            await merchantCollection.deleteOne({ _id: ObjectId(id) });
        }
    });

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Set up request and response objects
        req = {
            body: {
                skip: 0,
                limit: 10
            },
            info: {
                user: {
                    id: ownerId,
                    name: ownerName,
                    merchant: { id: ownerId }
                }
            }
        };
        
        res = {
            ok: sandbox.spy(),
            badRequest: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return sub-merchants for the specified merchant', async () => {
        // Act
        await findSubMerchants(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data').that.is.an('array');
        expect(response.data.length).to.be.greaterThan(0);
        
        response.data.forEach(merchant => {
            expect(merchant.owner.id).to.equal(ownerId);
            expect(merchant.isSubMerchant).to.be.true;
        });
    });

    it('should filter sub-merchants by name', async () => {
        // Arrange
        req.body.name = 'Different';
        
        // Act
        await findSubMerchants(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].name).to.include('Different');
    });

    it('should filter sub-merchants by phone', async () => {
        // Arrange
        req.body.phone = '334455';
        
        // Act
        await findSubMerchants(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].phone).to.include('334455');
    });

    it('should filter sub-merchants by email', async () => {
        // Arrange
        req.body.email = 'sub2@';
        
        // Act
        await findSubMerchants(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].email).to.include('sub2@');
    });

    it('should filter sub-merchants by code', async () => {
        // Arrange
        req.body.code = 'SUB-MERCH-1';
        
        // Act
        await findSubMerchants(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].code).to.equal('SUB-MERCH-1');
    });

    it('should filter sub-merchants by status array', async () => {
        // Arrange
        req.body.status = JSON.stringify(['pending']); // Test status as string (will be parsed)
        
        // Act
        await findSubMerchants(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].status).to.equal('pending');
    });

    it('should support pagination', async () => {
        // Arrange
        req.body.skip = 1;
        req.body.limit = 1;
        
        // Act
        await findSubMerchants(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        const response = res.ok.firstCall.args[0];
        expect(response.data.length).to.equal(1); // Just one item due to limit
        expect(response.count).to.be.greaterThan(1); // Total count should be more than 1
    });

    it('should handle error properly', async () => {
        // Arrange
        sandbox.stub(Merchant, 'count').throws(new Error('Database error'));
        
        // Act
        await findSubMerchants(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

});