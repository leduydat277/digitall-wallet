const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const moment = require('moment');
const { listPocketsByUser } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.listPocketsByUser', () => {
    // Collection references for direct DB operations
    let pocketCollection;
    let sandbox;
    let req, res;
    let insertedPocketIds = [];
    const userId = 'test-user-id';
    const clientCode = 'merchant';
    
    // Test data
    const mockPockets = [
        {
            user: userId,
            client: clientCode,
            phone: '1234567890',
            name: 'Default Pocket',
            category: 'main',
            type: 'default',
            isDefault: true,
            balance: 1000,
            suspend: false,
            currency: 'USD',
            status: 'active',
            transDate: new Date(),
            createdAt: moment().subtract(5, 'days').toDate()
        },
        {
            user: userId,
            client: clientCode,
            phone: '1234567890',
            name: 'Secondary Pocket',
            category: 'savings',
            type: 'standard',
            isDefault: false,
            balance: 500,
            suspend: false,
            currency: 'USD',
            status: 'active',
            transDate: new Date(),
            createdAt: moment().subtract(2, 'days').toDate()
        },
        {
            user: userId,
            client: clientCode,
            phone: '1234567890',
            name: 'Pending Pocket',
            category: 'bonus',
            type: 'bonus',
            isDefault: false,
            balance: 200,
            suspend: false,
            currency: 'USD',
            status: 'pending',
            transDate: new Date(),
            createdAt: moment().subtract(1, 'day').toDate()
        },
        {
            user: 'another-user-id',
            client: clientCode,
            phone: '9876543210',
            name: 'Another User Pocket',
            category: 'main',
            type: 'default',
            isDefault: true,
            balance: 800,
            suspend: false,
            currency: 'USD',
            status: 'active',
            transDate: new Date(),
            createdAt: moment().subtract(3, 'days').toDate()
        }
    ];

    before(async () => {
        // Initialize collection for direct database access
        pocketCollection = await Pocket.getDatastore().manager.collection(Pocket.tableName);
        
        // Insert test pocket records
        for (const pocket of mockPockets) {
            const result = await pocketCollection.insertOne({ ...pocket });
            insertedPocketIds.push(result.insertedId.toString());
        }
    });

    after(async () => {
        // Clean up test data
        for (const id of insertedPocketIds) {
            await pocketCollection.deleteOne({ _id: ObjectId(id) });
        }
    });

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Set up request and response objects
        req = {
            body: {
                userId: userId,
                client: clientCode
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
        await listPocketsByUser(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return all pockets for the user and client', async () => {
        // Act
        await listPocketsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res?.ok?.firstCall?.args?.[0];
        expect(response).to.have.property('data');
        expect(response.data).to.be.an('array');
        expect(response.data.length).to.be.greaterThan(0);

        // Verify all returned pockets belong to our user
        response.data.forEach(pocket => {
            expect(pocket.user).to.equal(userId);
            expect(pocket.client).to.equal(clientCode);
            expect(pocket.balance).to.be.a('number'); // Verify balance is converted to Number
        });
    });

    it('should filter pockets by status', async () => {
        // Arrange
        req.body.status = 'pending';
        
        // Act
        await listPocketsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res?.ok?.firstCall?.args?.[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.data[0].status).to.equal('pending');
        expect(response.count).to.be.greaterThan(0);
    });

    it('should filter pockets by date range', async () => {
        // Arrange
        req.body.startDate = moment().subtract(3, 'days').format('YYYY-MM-DD');
        req.body.endDate = moment().subtract(1, 'day').format('YYYY-MM-DD');
        
        // Act
        await listPocketsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res?.ok?.firstCall?.args?.[0];
        // Should return pockets created between 3 days ago and 1 day ago (inclusive)
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should support pagination with skip and limit', async () => {
        // Arrange
        req.body.skip = 1;
        req.body.limit = 1;
        
        // Act
        await listPocketsByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res?.ok?.firstCall?.args?.[0];
        expect(response.data.length).to.be.greaterThan(0);
        expect(response.count).to.be.greaterThan(0);
    });

    it('should handle errors properly', async () => {
        // Arrange
        sandbox.stub(Pocket, 'count').throws(new Error('Database error'));
        
        // Act
        await listPocketsByUser(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        const error = res.serverError.firstCall.args[0];
        expect(error).to.have.property('message', 'Database error');
    });
});