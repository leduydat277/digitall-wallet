const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { downloadQRCode } = require('../../../../api/controllers/MerchantController');

// filepath: /home/tuanna/Workspace/jits/wallet/digital-wallet-backend/test/integration/controllers/MerchantController/downloadQRCode.test.js

describe('MerchantController.downloadQRCode', () => {
    // Collection references for direct DB access
    let merchantCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId;
    
    // Mock data
    const mockMerchant = {
        code: 'TEST-MERCHANT',
        name: 'Test QR Merchant',
        phone: '9876543210',
        email: 'merchant@test.com',
        status: 'active',
        qrcodeImage: ''
    };
    
    const mockOfficer = {
        id: 'test-officer-id',
        name: 'Test Officer',
        phone: '1122334455',
        email: 'officer@test.com',
        roles: ['admin']
    };
    
    const mockQRLocation = 'https://s3-bucket.amazonaws.com/qrcodes/merchant-qrcode-123456.png';
    
    // Mock QR generation result
    const mockQRGenerationResult = {
        all: {
            Location: mockQRLocation,
            Bucket: 's3-bucket',
            Key: 'qrcodes/merchant-qrcode-123456.png'
        }
    };

    before(async () => {
        // Initialize collection for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test merchant
        const merchantResult = await merchantCollection.insertOne({
            ...mockMerchant
        });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                merchantId: insertedMerchantId
            },
            info: {
                user: mockOfficer,
                client: {
                    code: 'admin'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '500',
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
            notFound: sandbox.spy(),
            ok: sandbox.spy(),
            badRequest: sandbox.spy(),
            serverError: sandbox.spy()
        };
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Mock common.getInfoUserLog
        sandbox.stub(common, 'getInfoUserLog').returns({
            id: mockOfficer.id,
            name: mockOfficer.name,
            email: mockOfficer.email,
            roles: mockOfficer.roles
        });
        
        // Mock Merchant.generateQRImage
        sandbox.stub(Merchant, 'generateQRImage').resolves(mockQRGenerationResult);
    });

    afterEach(async () => {
        // Clean up test data
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should generate and save QR code successfully', async () => {
        // Act
        await downloadQRCode(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify Merchant.generateQRImage was called with correct merchant
        expect(Merchant.generateQRImage.calledOnce).to.be.true;
        const generateArg = Merchant.generateQRImage.firstCall.args[0];
        expect(generateArg).to.have.property('merchant');
        expect(generateArg.merchant.id).to.equal(insertedMerchantId);
        
        // Verify the QR code URL was returned in the response
        const response = res.ok.firstCall.args[0];
        expect(response).to.have.property('data', mockQRLocation);
        
        // Verify the merchant record was updated with the QR code URL
        const updatedMerchant = await merchantCollection.findOne({ _id: ObjectId(insertedMerchantId) });
        expect(updatedMerchant.qrcodeImage).to.equal(mockQRLocation);
        
        // Verify audit log was created
        expect(log.logFile.calledWith('officer', 'downloadQRCode', 'SUCCESS')).to.be.true;
    });

    it('should return invalidParams when merchantId is not provided', async () => {
        // Arrange
        req.body.merchantId = undefined;
        
        // Act
        await downloadQRCode(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify Merchant.generateQRImage was not called
        expect(Merchant.generateQRImage.called).to.be.false;
    });

    it('should return notFound when merchant does not exist', async () => {
        // Arrange
        req.body.merchantId = new ObjectId().toString(); // Non-existent ID
        
        // Act
        await downloadQRCode(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.badRequest.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify Merchant.generateQRImage was not called
        expect(Merchant.generateQRImage.called).to.be.false;
    });

    it('should return badRequest when QR generation fails', async () => {
        // Arrange
        Merchant.generateQRImage.resolves({ all: null }); // Failed QR generation
        
        // Act
        await downloadQRCode(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return badRequest when QR generation returns incomplete result', async () => {
        // Arrange
        Merchant.generateQRImage.resolves({ all: { } }); // No Location property
        
        // Act
        await downloadQRCode(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return serverError when database error occurs', async () => {
        // Arrange
        Merchant.generateQRImage.rejects(new Error('Database connection error'));
        
        // Act
        await downloadQRCode(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.badRequest.called).to.be.false;
        
        // Verify error was logged
        expect(log.logFile.calledWith('MerchantController', 'downloadQRCode', 'error')).to.be.true;
    });

    it('should handle QR generation failure without throwing error', async () => {
        // Arrange - QR generation returns something but without proper structure
        Merchant.generateQRImage.resolves({});
        
        // Act
        await downloadQRCode(req, res);
        
        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});