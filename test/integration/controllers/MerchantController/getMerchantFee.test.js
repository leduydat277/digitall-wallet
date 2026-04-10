const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { getMerchantFee } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/getMerchantFee.test.js

describe('MerchantController.getMerchantFee', () => {
    // Collection reference for direct DB operations
    let merchantCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId;
    
    // Test data setup
    const mockMerchantData = {
        code: 'TEST-MERCH-FEE',
        name: 'Test Fee Merchant',
        phone: '9876543210',
        email: 'fee@merchant.com',
        status: 'active',
        fee: {
            fixed: 0.5,
            percentage: 1.5,
            max: 100,
            type: 'standard',
            value: 'percentage * amount + fixed'
        }
    };

    before(async () => {
        // Initialize collection for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test merchant with fee configuration
        const merchantResult = await merchantCollection.insertOne({
            ...mockMerchantData
        });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                id: insertedMerchantId
            },
            info: {
                user: {
                    id: 'test-officer-id',
                    name: 'Test Officer',
                    roles: ['admin']
                },
                client: {
                    code: 'admin'
                }
            }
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
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return merchant fee data when id is provided', async () => {
        // Act
        await getMerchantFee(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data');
        expect(response.data).to.have.property('id', insertedMerchantId);
        expect(response.data).to.have.property('code', mockMerchantData.code);
        expect(response.data).to.have.property('phone', mockMerchantData.phone);
        expect(response.data).to.have.property('name', mockMerchantData.name);
        expect(response.data).to.have.property('fee');
        
        // Validate fee structure
        expect(response.data.fee).to.have.property('fixed', mockMerchantData.fee.fixed);
        expect(response.data.fee).to.have.property('percentage', mockMerchantData.fee.percentage);
        expect(response.data.fee).to.have.property('max', mockMerchantData.fee.max);
        expect(response.data.fee).to.have.property('type', mockMerchantData.fee.type);
        expect(response.data.fee).to.have.property('value', mockMerchantData.fee.value);
    });

    it('should return invalidParams when id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await getMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return serverError when database error occurs', async () => {
        // Arrange
        sandbox.stub(Merchant, 'findOne').throws(new Error('Database error'));
        
        // Act
        await getMerchantFee(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        
        // Verify that the error is logged
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('MerchantController');
        expect(log.logFile.firstCall.args[1]).to.equal(' getMerchantFee');
        expect(log.logFile.firstCall.args[2]).to.equal('Database error');
    });
});