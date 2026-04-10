const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { updateMerchantFee } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/updateMerchantFee.test.js

describe('MerchantController.updateMerchantFee', () => {
    // Collection references for direct DB operations
    let merchantCollection, merchantHistoryCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId;

    // Test data setup
    const officerId = 'test-officer-id';
    const officerName = 'Test Officer';
    const officerRoles = ['admin', 'officer'];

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
        // Initialize collections for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        merchantHistoryCollection = await MerchantHistory.getDatastore().manager.collection(MerchantHistory.tableName);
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
                id: insertedMerchantId,
                fee: {
                    fixed: 1.0,
                    percentage: 2.0,
                    max: 200,
                    type: Fee.TYPE.STANDARD
                }
            },
            info: {
                user: {
                    id: officerId,
                    name: officerName,
                    roles: officerRoles,
                    email: 'officer@test.com',
                    phone: '1234567890'
                },
                client: {
                    code: 'admin'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '1000',
                'cloudfront-viewer-country': 'US'
            },
            ipSource: '127.0.0.1',
            ip: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            invalidParams: sandbox.spy(),
            ok: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Mock expression parse/evaluate for testing advanced fee calculations
        sandbox.stub(expression, 'parse').returns({
            evaluate: sandbox.stub().returns(10)
        });
        
        // Mock Merchant.recordMerchantHistory
        sandbox.stub(Merchant, 'recordMerchantHistory').resolves();
    });

    afterEach(async () => {
        // Clean up test data
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        
        // Remove any merchant history records created during tests
        await merchantHistoryCollection.deleteMany({ refId: insertedMerchantId });
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should update merchant fee with standard type successfully', async () => {
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify the merchant was updated with the new fee
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.fee).to.exist;
        expect(updatedMerchant.fee.fixed).to.equal(1.0);
        expect(updatedMerchant.fee.percentage).to.equal(2.0);
        expect(updatedMerchant.fee.max).to.equal(200);
        expect(updatedMerchant.fee.type).to.equal(Fee.TYPE.STANDARD);
        expect(updatedMerchant.fee.value).to.equal('percentage * amount + fixed');
        
        // Verify merchant history was recorded
        expect(Merchant.recordMerchantHistory.calledOnce).to.be.true;
        const historyCallArgs = Merchant.recordMerchantHistory.firstCall.args;
        expect(historyCallArgs[0].id).to.equal(insertedMerchantId);
        expect(historyCallArgs[1].id).to.equal(officerId);
        expect(historyCallArgs[1].name).to.equal(officerName);
        expect(historyCallArgs[1].roles).to.deep.equal(officerRoles);
        expect(historyCallArgs[2]).to.equal(MerchantHistory.ACTION.UPDATE);
    });

    it('should update merchant fee with advanced type successfully', async () => {
        // Arrange
        req.body.fee = {
            fixed: 0,
            percentage: 0,
            max: 300,
            type: Fee.TYPE.ADVANCE,
            value: 'amount * 0.03 + 0.5'
        };
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify the merchant was updated with the new fee
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.fee).to.exist;
        expect(updatedMerchant.fee.fixed).to.equal(0);
        expect(updatedMerchant.fee.percentage).to.equal(0);
        expect(updatedMerchant.fee.max).to.equal(300);
        expect(updatedMerchant.fee.type).to.equal(Fee.TYPE.ADVANCE);
        expect(updatedMerchant.fee.value).to.equal('amount * 0.03 + 0.5');
    });

    it('should return invalidParams when id is not provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams for invalid max value in standard fee', async () => {
        // Arrange
        req.body.fee = {
            fixed: 1.0,
            percentage: 2.0,
            max: "invalid-max", // Should be a number
            type: Fee.TYPE.STANDARD
        };
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams for invalid fixed value in standard fee', async () => {
        // Arrange
        req.body.fee = {
            fixed: "invalid-fixed", // Should be a number
            percentage: 2.0,
            max: 200,
            type: Fee.TYPE.STANDARD
        };
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams for invalid percentage value in standard fee', async () => {
        // Arrange
        req.body.fee = {
            fixed: 1.0,
            percentage: "invalid-percentage", // Should be a number
            max: 200,
            type: Fee.TYPE.STANDARD
        };
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams when advanced fee is missing value property', async () => {
        // Arrange
        req.body.fee = {
            fixed: 0,
            percentage: 0,
            max: 300,
            type: Fee.TYPE.ADVANCE
            // Missing value property
        };
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams when advanced fee has invalid max value', async () => {
        // Arrange
        req.body.fee = {
            fixed: 0,
            percentage: 0,
            max: "invalid-max", // Should be a number
            type: Fee.TYPE.ADVANCE,
            value: 'amount * 0.03 + 0.5'
        };
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams when advanced fee has invalid expression', async () => {
        // Arrange
        req.body.fee = {
            fixed: 0,
            percentage: 0,
            max: 300,
            type: Fee.TYPE.ADVANCE,
            value: 'invalid expression'
        };
        
        // Cause expression.parse().evaluate() to throw an error
        expression.parse.restore();
        sandbox.stub(expression, 'parse').returns({
            evaluate: sandbox.stub().throws(new Error('Invalid expression'))
        });
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return invalidParams when fee type is invalid', async () => {
        // Arrange
        req.body.fee = {
            fixed: 1.0,
            percentage: 2.0,
            max: 200,
            type: 'invalid-type'
        };
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should successfully clear fee when fee is not provided', async () => {
        // Arrange
        req.body.fee = undefined;
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify the merchant fee was cleared
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.fee).to.deep.equal({});
    });

    it('should successfully clear fee when fee.type is not provided', async () => {
        // Arrange
        req.body.fee = {
            fixed: 1.0,
            percentage: 2.0,
            max: 200
            // No type
        };
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify the merchant fee was cleared
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.fee).to.deep.equal({});
    });

    it('should return serverError when database error occurs', async () => {
        // Arrange
        sandbox.stub(Merchant, 'update').throws(new Error('Database error'));
        
        // Act
        await updateMerchantFee(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        
        // Verify error is logged
        expect(log.logFile.calledWith('MerchantController', ' updateMerchantFee', 'Database error')).to.be.true;
    });
});