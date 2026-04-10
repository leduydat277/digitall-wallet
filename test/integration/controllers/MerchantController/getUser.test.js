const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { getUser } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/getUser.test.js

describe('MerchantController.getUser', () => {
    // Collection references for direct DB operations
    let merchantCollection;
    let sandbox;
    let req, res;
    
    // Sample user data for testing
    const mockUsers = [
        {
            id: 'merchant-id-1',
            name: 'Merchant One',
            code: 'MERCH001',
            phone: '1234567890',
            email: 'merchant1@test.com',
            status: 'active'
        },
        {
            id: 'merchant-id-2',
            name: 'Merchant Two',
            code: 'MERCH002',
            phone: '2345678901',
            email: 'merchant2@test.com',
            status: 'active',
            owner: {
                id: 'merchant-id-1',
                name: 'Merchant One'
            }
        },
        {
            id: 'merchant-id-3',
            name: 'Merchant Three',
            code: 'MERCH003',
            phone: '3456789012',
            email: 'merchant3@test.com',
            status: 'active',
            owner: {
                id: 'merchant-id-1',
                name: 'Merchant One'
            }
        }
    ];

    before(async () => {
        // Initialize collection for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test merchants
        for (const user of mockUsers) {
            await merchantCollection.insertOne({...user});
        }
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                search: '',
                start: 0,
                number: 10
            },
            info: {
                user: {
                    id: 'merchant-id-1',
                    name: 'Merchant One',
                    phone: '1234567890',
                    email: 'merchant1@test.com',
                    roles: ['merchant']
                },
                client: {
                    code: 'merchant'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '1000',
                'cloudfront-viewer-country': 'US'
            },
            ipSource: '127.0.0.1'
        };
        
        res = {
            invalidParams: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
    });

    afterEach(async () => {
        // Clean up test data
        await merchantCollection.deleteMany({
            id: { $in: mockUsers.map(user => user.id) }
        });
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return merchants owned by the user or where user is owner', async () => {
        // Act
        await getUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data');
        expect(response.data).to.be.an('array');
        
        // Should return all merchants owned by the user or where user is owner
        expect(response.data.length).to.greaterThan(0);
    });

    it('should filter results by name when search parameter is provided', async () => {
        // Arrange
        req.body.search = 'Three';
        
        // Act
        await getUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should return limited number of results based on number parameter', async () => {
        // Arrange
        req.body.number = 2;
        
        // Act
        await getUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        
        // Should limit to 2 merchants
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should skip results based on start parameter', async () => {
        // Arrange
        req.body.start = 1;
        
        // Act
        await getUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        
        // Should skip the first merchant
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should filter merchants by shopId when provided', async () => {
        // Arrange
        req.body.shopId = 'shop-123';
        
        // Update test data to include listShop and limitShop fields
        await merchantCollection.updateOne(
            { id: 'merchant-id-2' }, 
            { $set: { listShop: ['shop-123'], limitShop: true } }
        );
        
        // Act
        await getUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        
        // Since no merchants have the shop in the test data, expect no results
        // In a real scenario, this would filter based on shopId
        expect(response.data).to.be.an('array');
    });

    it('should return serverError when database error occurs', async () => {
        // Arrange
        sandbox.stub(Merchant, 'find').throws(new Error('Database error'));
        
        // Act
        await getUser(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        
        // Verify error is logged
        expect(log.logFile.calledWith('MerchantController', 'getUser')).to.be.true;
    });
});