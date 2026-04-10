const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const mailController = require('../../../../api/controllers/Core/MailController');
const { resetPassword } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.resetPassword', () => {
    // Collection references for direct DB operations
    let merchantCollection, authCollection;
    let sandbox;
    let req, res;
    let insertedMerchantId, insertedAuthId;
    
    // Test data setup
    const testPhone = '9876543212';
    const testEmail = 'test-reset-pwd@merchant.com';
    const testCode = 'MERCH-TEST-123';

    const mockMerchantData = {
        code: testCode,
        name: 'Test Merchant for Password Reset',
        phone: testPhone,
        email: testEmail,
        status: 'active'
    };

    const mockAuthData = {
        phone: testPhone,
        client: 'merchant',
        status: 'active',
        password: 'oldHashedPassword'
    };
    
    before(async () => {
        // Initialize collections for direct database access
        merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
        authCollection = await Auth.getDatastore().manager.collection(Auth.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Insert test merchant record
        const merchantResult = await merchantCollection.insertOne({
            ...mockMerchantData
        });
        insertedMerchantId = merchantResult.insertedId.toString();
        
        // Insert associated auth record
        mockAuthData.user = insertedMerchantId;
        const authResult = await authCollection.insertOne({
            ...mockAuthData
        });
        insertedAuthId = authResult.insertedId.toString();
        
        // Mock Config data needed by resetPassword
        sandbox.stub(Config, 'data').value({
            PASSWORD_SETTING: {
                subConfigs: {
                    PASSWORD_MERCHANT_RULE: { value: '^[A-Z][a-z]+[0-9]{4}$' },
                    PASS_TEMPORARY_TIME_EXPIRE_CUSTOMER: { value: 3 }
                }
            },
            AMAZONE_S3: {
                subConfigs: {
                    LINK_STATIC: { value: 'https://test-bucket.s3.amazonaws.com/' }
                }
            }
        });
        
        // Mock crypto functions
        sandbox.stub(crypto, 'GenerateSignature').returns('newChecksumValue');
        
        // Mock auth.hashPassword
        sandbox.stub(auth, 'hashPassword').returns('newHashedPassword');
        
        // Mock mailController.sendPassword
        sandbox.stub(mailController, 'sendPassword').resolves();
        
        // Mock log.logFile to prevent actual logging
        sandbox.stub(log, 'logFile').returns();
        
        // Set up request and response objects
        req = {
            id: 'test-request-id',
            body: {
                user: insertedMerchantId
            },
            info: {
                user: {
                    id: 'test-officer-id',
                    name: 'Test Officer',
                    roles: ['admin', 'officer']
                },
                client: {
                    code: 'admin'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'cloudfront-viewer-country': 'US',
                'x-forwarded-for': '127.0.0.1'
            },
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        res = {
            invalidParams: sandbox.spy(),
            notFound: sandbox.spy(),
            ok: sandbox.spy(),
            error: sandbox.spy(),
            serverError: sandbox.spy()
        };
    });

    afterEach(async () => {
        // Clean up test data
        if (insertedMerchantId) {
            await merchantCollection.deleteOne({ _id: ObjectId(insertedMerchantId) });
        }
        if (insertedAuthId) {
            await authCollection.deleteOne({ _id: ObjectId(insertedAuthId) });
        }
        
        // Clear all stubs
        sandbox.restore();
    });

    it('should return invalidParams if user is not provided', async () => {
        // Arrange
        req.body.user = undefined;
        
        // Act
        await resetPassword(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return notFound if merchant does not exist', async () => {
        // Arrange
        req.body.user = 'non-existent-merchant-id';
        
        // Act
        await resetPassword(req, res);
        
        // Assert
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });
    
    it('should successfully reset password and send email', async () => {
        // Act
        await resetPassword(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;
        expect(res.notFound.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.serverError.called).to.be.false;
        
        // Verify Auth was updated correctly
        const updatedAuth = await authCollection.findOne({ user: insertedMerchantId });
        expect(updatedAuth.password).to.equal('newHashedPassword');
        expect(updatedAuth.askChangePwd).to.be.true;
        expect(updatedAuth.checksum).to.equal('newChecksumValue');
        expect(updatedAuth).to.have.property('expiredAt');
        expect(updatedAuth).to.have.property('securityQuestion');
        expect(updatedAuth).to.have.property('changedSecurityQuestionAt');
        
        // Verify email was sent
        expect(mailController.sendPassword.calledOnce).to.be.true;
        const emailParams = mailController.sendPassword.firstCall.args[0];
        expect(emailParams.client).to.equal('merchant');
        expect(emailParams.user.id).to.equal(insertedMerchantId);
    });
    
    it('should return error when Auth update fails', async () => {
        // Arrange
        sandbox.restore(); // Remove previous stubs
        sandbox.stub(Auth, 'update').returns([]);
        sandbox.stub(log, 'logFile').returns();
        
        // Act
        await resetPassword(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.serverError.called).to.be.false;
    });

    it('should return serverError when exception occurs', async () => {
        // Arrange
        sandbox.restore(); // Remove previous stubs
        sandbox.stub(Auth, 'findOne').throws(new Error('Database connection error'));
        sandbox.stub(log, 'logFile').returns();
        
        // Act
        await resetPassword(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
    });
});