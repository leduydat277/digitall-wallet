const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { listSubMerchant } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.listSubMerchant', () => {
    // Collection references for direct DB operations
    let merchantCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId;
    let insertedSubMerchantIds = [];
    
    // Test data setup
    const mockMerchantData = {
        code: 'TEST-OWNER-MERCH',
        name: 'Test Owner Merchant',
        phone: '9988776655',
        email: 'owner@merchant.com',
        status: 'active',
        state: 'active'
    };
    
    // Sub merchant test data
    const mockSubMerchants = [
        {
            code: 'TEST-SUB-MERCH-1',
            name: 'Test Sub Merchant 1',
            phone: '1122334455',
            email: 'sub1@merchant.com',
            status: 'active',
            state: 'active',
            regName: 'Test Sub 1 Registration Name'
        },
        {
            code: 'TEST-SUB-MERCH-2',
            name: 'Test Sub Merchant 2',
            phone: '2233445566',
            email: 'sub2@merchant.com',
            status: 'pending',
            state: 'pending',
            regName: 'Test Sub 2 Registration Name'
        },
        {
            code: 'TEST-SUB-MERCH-3',
            name: 'Test Sub Merchant 3',
            phone: '3344556677',
            email: 'sub3@merchant.com',
            status: 'locked',
            state: 'locked',
            regName: 'Test Sub 3 Registration Name'
        }
    ];

    before(async () => {
        // Initialize collection for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        
        // Insert test owner merchant
        const merchantResult = await merchantCollection.insertOne({
            ...mockMerchantData
        });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Insert sub merchant test records with owner reference
        for (const subMerchant of mockSubMerchants) {
            const result = await merchantCollection.insertOne({
                ...subMerchant,
                owner: {
                    id: insertedMerchantId,
                    name: mockMerchantData.name,
                    phone: mockMerchantData.phone
                }
            });
            insertedSubMerchantIds.push(result.insertedId.toString());
        }
    });

    after(async () => {
        // Clean up test data
        for (const id of insertedSubMerchantIds) {
            await merchantCollection.deleteOne({ _id: ObjectId(id) });
        }
        
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
    });

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Set up request and response objects
        req = {
            body: {
                merchantId: insertedMerchantId,
                start: 0,
                number: 10
            }
        };
        
        res = {
            badRequest: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return all sub merchants for the specified merchant', async () => {
        // Act
        await listSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.serverError.called).to.be.false;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('total', 3); // All 3 sub merchants
        expect(response).to.have.property('data').that.is.an('array');
        expect(response.data.length).to.equal(3);
        
        // Verify the returned sub merchants have the correct owner
        response.data.forEach(subMerchant => {
            expect(subMerchant.owner).to.have.property('id', insertedMerchantId);
        });
    });

    it('should filter sub merchants by phone', async () => {
        // Arrange
        req.body.phone = '1122';
        
        // Act
        await listSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.total).to.equal(1);
        expect(response.data.length).to.equal(1);
        expect(response.data[0].phone).to.include('1122');
    });

    it('should filter sub merchants by name', async () => {
        // Arrange
        req.body.name = 'Sub Merchant 2';
        
        // Act
        await listSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.total).to.equal(1);
        expect(response.data.length).to.equal(1);
        expect(response.data[0].name).to.include('Sub Merchant 2');
    });

    it('should filter sub merchants by regName', async () => {
        // Arrange
        req.body.name = 'Registration Name';
        
        // Act
        await listSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.total).to.equal(3); // All 3 have "Registration Name" in their regName
        expect(response.data.length).to.equal(3);
    });

    it('should filter sub merchants by status', async () => {
        // Arrange
        req.body.status = ['active'];
        
        // Act
        await listSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.total).to.equal(1);
        expect(response.data.length).to.equal(1);
        expect(response.data[0].status).to.equal('active');
    });

    it('should support pagination with start and number', async () => {
        // Arrange
        req.body.start = 1;
        req.body.number = 1;
        
        // Act
        await listSubMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.total).to.equal(3); // Total count is still 3
        expect(response.data.length).to.equal(1); // But only one record returned
    });

    it('should handle server errors properly', async () => {
        // Arrange
        sandbox.stub(Merchant, 'count').throws(new Error('Database error'));
        
        // Act
        await listSubMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
        
        // Verify the error was logged
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('MerchantController');
        expect(log.logFile.firstCall.args[1]).to.equal(' listSubMerchant');
    });
});