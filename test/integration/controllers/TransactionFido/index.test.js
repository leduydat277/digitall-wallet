const assert = require("assert");
const sinon = require("sinon");
const moment = require("moment");
const UserController = require("../../../../api/controllers/UserController");
const { expect } = require("chai");

describe("Device", () => {
  describe("Device.updateDeviceV1", () => {
    let testUser, testDevice, testClient;

    before(async () => {
      // Setup test data
      testClient = "customer";

      testUser = await User.create({
        code: "DEVICE_TEST_USER",
        name: "Device Test User",
        phone: "0123456789",
        email: "devicetest@example.com",
        gender: "Male",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        address: "Test Address",
        province: { code: "001", name: "Test Province" },
        country: { code: "VN", name: "Vietnam" },
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: { id: "SYSTEM", name: "System" },
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "device-test-123",
        client: testClient,
        user: {
          id: testUser.id,
          code: testUser.code,
          phone: testUser.phone,
          name: testUser.name,
          client: testClient,
        },
        status: Device.STATUS.PENDING,
        state: Device.STATE.UNAUTHORIZED,
        os: "android",
        osVersion: "11.0",
        browser: "chrome",
        browserVersion: "96.0",
        firebaseToken: "device-test-token",
        deviceName: "Device Test",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            user: {
              id: testUser.id,
              code: testUser.code,
              phone: testUser.phone,
              name: testUser.name,
              client: testClient,
            },
            deviceId: "device-test-123",
            client: testClient,
            status: Device.STATUS.PENDING,
            state: Device.STATE.UNAUTHORIZED,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup stubs for functions not being tested
      sinon.stub(log, "logFile").returns();
    });

    after(async () => {
      // Cleanup test data
      await User.destroy({ id: testUser.id });
      await Device.destroy({ deviceId: testDevice.deviceId });

      // Restore stubs
      sinon.restore();
    });

    describe("Existing Device Updates", () => {
      it("should update existing device successfully", async () => {
        // Act
        const updatedDevice = await Device.updateDeviceV1(
          testUser,
          "new-firebase-token",
          testClient,
          testDevice.deviceId
        );

        // Assert
        assert.strictEqual(updatedDevice.firebaseToken, "new-firebase-token");
        assert.strictEqual(updatedDevice.user.id, testUser.id);

        // Verify database was updated
        const deviceInDb = await Device.findOne({
          deviceId: testDevice.deviceId,
        });
        assert.strictEqual(deviceInDb.firebaseToken, "new-firebase-token");
      });

      it("should set status to PENDING when user ID different", async () => {
        // Arrange
        const differentUser = await User.create({
          code: "DIFFERENT_USER",
          name: "Different User",
          phone: "9876543210",
          email: "different@example.com",
          gender: "Male",
          client: testClient,
          status: "active",
          state: "released",
          type: "retail",
          channel: "customer",
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: { id: "SYSTEM", name: "System" },
        }).fetch();

        // Act
        const updatedDevice = await Device.updateDeviceV1(
          differentUser,
          "different-token",
          testClient,
          testDevice.deviceId
        );

        // Assert
        assert.strictEqual(updatedDevice.status, Device.STATUS.PENDING);
        assert.strictEqual(updatedDevice.state, Device.STATE.UNAUTHORIZED);
        assert.strictEqual(updatedDevice.user.id, differentUser.id);

        // Cleanup
        await User.destroy({ id: differentUser.id });
      });
    });

    describe("New Device Creation", () => {
      it("should create new device when not found", async () => {
        // Arrange
        const newDeviceId = "new-device-" + Date.now();

        // Act
        const newDevice = await Device.updateDeviceV1(
          testUser,
          "new-device-token",
          testClient,
          newDeviceId
        );

        // Assert
        assert.strictEqual(newDevice.deviceId, newDeviceId);
        assert.strictEqual(newDevice.user.id, testUser.id);
        assert.strictEqual(newDevice.firebaseToken, "new-device-token");

        // Verify database has the new device
        const deviceInDb = await Device.findOne({ deviceId: newDeviceId });
        assert.strictEqual(deviceInDb.deviceId, newDeviceId);

        // Cleanup
        await Device.destroy({ deviceId: newDeviceId });
      });
    });

    describe("Phone Validation", () => {
      let originalCheckPhoneTest;

      before(() => {
        // Save the original function
        originalCheckPhoneTest = auth.checkPhoneTest;
        // Create a stub for testing
        sinon.stub(auth, "checkPhoneTest");
      });

      after(() => {
        // Restore the original function
        auth.checkPhoneTest = originalCheckPhoneTest;
      });

      it("should set ACTIVE status for test phone", async () => {
        // Arrange
        auth.checkPhoneTest.returns(true);
        const testPhoneDeviceId = "test-phone-device-" + Date.now();

        // Act
        const device = await Device.updateDeviceV1(
          testUser,
          "test-phone-token",
          testClient,
          testPhoneDeviceId
        );

        // Assert
        assert.strictEqual(device.status, Device.STATUS.ACTIVE);

        // Cleanup
        await Device.destroy({ deviceId: testPhoneDeviceId });
      });

      it("should set PENDING status for non-test phone", async () => {
        // Arrange
        auth.checkPhoneTest.returns(false);
        const nonTestPhoneDeviceId = "non-test-phone-device-" + Date.now();

        // Act
        const device = await Device.updateDeviceV1(
          testUser,
          "non-test-phone-token",
          testClient,
          nonTestPhoneDeviceId
        );

        // Assert
        assert.strictEqual(device.status, Device.STATUS.PENDING);

        // Cleanup
        await Device.destroy({ deviceId: nonTestPhoneDeviceId });
      });
    });

    describe("Error Handling", () => {
      it("should handle invalid device ID gracefully", async () => {
        // Act
        const result = await Device.updateDeviceV1(
          testUser,
          "error-token",
          testClient,
          null
        );
        expect(result).to.be.an("object");
      });
    });

    describe("Business User Cases", () => {
      it("should handle business user correctly", async () => {
        // Arrange
        const businessUser = await User.create({
          code: "BUSINESS_USER",
          name: "Business User",
          phone: "1122334455",
          email: "business@example.com",
          gender: "Male",
          client: testClient,
          status: "active",
          state: "released",
          type: "Corporate", // Business user
          channel: "customer",
          address: "Business Address",
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: { id: "SYSTEM", name: "System" },
          ownerInfo: {
            name: "Owner Name",
            idNo: "123456789",
          },
        }).fetch();

        const businessDeviceId = "business-device-" + Date.now();

        // Act
        const businessDevice = await Device.updateDeviceV1(
          businessUser,
          "business-token",
          testClient,
          businessDeviceId
        );

        // Assert
        assert.strictEqual(businessDevice.user.id, businessUser.id);
        assert.strictEqual(businessDevice.deviceId, businessDeviceId);

        // Cleanup
        await User.destroy({ id: businessUser.id });
        await Device.destroy({ deviceId: businessDeviceId });
      });
    });
  });
});

describe("UserController", () => {
  describe("UserController.registerInfoV5", () => {
    let testUser, testClient, testDevice, testOffer, testReq, testRes;

    before(async () => {
      // Setup test data
      testClient = {
        code: "customer",
      };

      // Create test user with status 'init'
      testUser = await User.create({
        code: "REG_TEST_USER",
        name: "Register Test User",
        phone: "0123456789",
        email: "regtest@example.com",
        gender: "Male",
        client: testClient.code,
        status: "init", // Important for this test
        state: "released",
        type: "retail",
        channel: "customer",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "reg-test-device-" + Date.now(),
        client: testClient.code,
        user: {
          id: testUser.id,
          code: testUser.code,
          phone: testUser.phone,
          name: testUser.name,
          client: testClient.code,
        },
        status: Device.STATUS.PENDING,
        state: Device.STATE.UNAUTHORIZED,
        os: "android",
        osVersion: "11.0",
        firebaseToken: "reg-test-token",
        deviceName: "Register Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: "test-checksum",
      }).fetch();

      // Create test offer using proper OfferFactory model
      testOffer = await OfferFactory.create({
        code: "TEST_OFFER_" + Date.now(),
        name: "Test Offer",
        desc: "Test Offer Description",
        role: "subscriber",
        maxPrimPocket: 1,
        primPocketConfig: {
          VND: { min: 0, max: 1000000000, settlement: 0, n: 1 },
        },
        max2ndPocket: 1,
        secondaryPocketConfig: {
          USD: { min: 0, max: 10000, settlement: 0, n: 1 },
        },
        maxNumCard: 1,
        maxNumBankAccount: 1,
        services: [],
        status: 1, // Active
        conditions: [],
        associating: "||",
        createdBy: { id: "SYSTEM", name: "System" },
        level: 1,
        version: 1,
        note: "Created for testing",
        client: testClient.code,
      }).fetch();

      // Setup stubs
      sinon.stub(validateData, "validateGender").returns("Male");
      sinon.stub(validateData, "validateStringName").returns("TEST USER NAME");
      sinon
        .stub(validateData, "validateBirth")
        .resolves({ status: false, data: new Date("1990-01-01") });
      sinon.stub(validateData, "validateUniqueKYC").resolves(true);
      sinon.stub(auth, "checkPhone").resolves(true);
      sinon.stub(auth, "commonPassword").returns(false);
      sinon.stub(auth, "checkPasswordStrength_v1").returns(true);
      sinon
        .stub(User, "createPasswordV2")
        .resolves({ err: 200, auth: { id: "test-auth-id" } });
      sinon.stub(OfferFactory, "findOfferUser").resolves(testOffer);
      sinon
        .stub(UserController, "automaticallyUpdateKycV2")
        .resolves({ err: 200 });
      sinon.stub(Pocket, "createPrimaryPocket").resolves({});
      sinon.stub(CustomerStatistic, "handleCustomerCreated").resolves({});
      sinon.stub(User, "destroyToken").resolves({});
      sinon
        .stub(User, "createToken")
        .resolves({ token: "test-token", refreshToken: "test-refresh-token" });
      sinon.stub(crypto, "GenerateSignature").returns("new-checksum");
      sinon
        .stub(common, "filterPublicFields")
        .returns({ id: testUser.id, name: "TEST USER NAME" });
      sinon.stub(log, "logFile").returns();
      sinon.stub(pubsub, "publish").returns();

      // Create model stubs
      const mockUpdateOne = sinon.stub().returns({
        id: testUser.id,
        name: "TEST USER NAME",
        status: "active",
      });

      const mockFindOne = sinon.stub().resolves(testUser);

      sails.models = {
        [testClient.code]: {
          findOne: mockFindOne,
          updateOne: mockUpdateOne,
          STATUS: { ACTIVE: "active" },
        },
      };

      // Create test request and response
      testReq = {
        body: {
          phone: testUser.phone,
          deviceId: testDevice.deviceId,
          firebaseToken: "new-firebase-token",
          mpin: "123456",
          name: "Test User Name",
          gender: "Male",
          birth: "1990-01-01",
          address: "Test Address",
          kycType: "NRIC",
          nric: {
            number: "123456789",
            issueDate: "2020-01-01",
            expiryDate: "2030-01-01",
          },
          passportInfo: {
            number: "P123456",
            issueDate: "2020-01-01",
            expiryDate: "2030-01-01",
          },
        },
        info: {
          user: testUser,
          client: testClient,
        },
        ipSource: "127.0.0.1",
      };

      testRes = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };
    });

    after(async () => {
      // Cleanup test data
      await User.destroy({ id: testUser.id });
      await Device.destroy({ deviceId: testDevice.deviceId });
      await OfferFactory.destroy({ id: testOffer.id });

      // Restore stubs
      sinon.restore();
      delete sails.models;
    });

    beforeEach(() => {
      // Reset spies before each test
      testRes.invalidParams.resetHistory();
      testRes.error.resetHistory();
      testRes.ok.resetHistory();
      testRes.serverError.resetHistory();
    });

    it("should successfully register user info", async () => {
      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(testRes.ok.calledOnce);
      assert(User.createPasswordV2.calledOnce);
      assert(OfferFactory.findOfferUser.calledOnce);
      assert(Pocket.createPrimaryPocket.calledOnce);
      assert(CustomerStatistic.handleCustomerCreated.calledOnce);
      assert(User.destroyToken.calledOnce);
      assert(User.createToken.calledOnce);
      assert(crypto.GenerateSignature.called);
      assert(pubsub.publish.calledOnce);

      // Check if ok response includes profile and token info
      const okArgs = testRes.ok.getCall(0).args[0];
      assert(okArgs.profile);
    });

    it("should return error when required fields are missing", async () => {
      // Arrange
      const incompleteReq = {
        ...testReq,
        body: {
          ...testReq.body,
          mpin: null, // Missing required field
        },
      };

      // Act
      await UserController.registerInfoV5(incompleteReq, testRes);

      // Assert
      assert(testRes.invalidParams.calledOnce);
    });

    it("should return error when KYC already exists", async () => {
      // Arrange
      validateData.validateUniqueKYC.resolves(false);

      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(testRes.error.calledOnce);
      const errorCall = testRes.error.getCall(0);
      assert.strictEqual(errorCall.args[0].err, respCode.ERR_EXISTED_KYC.err);

      // Reset stub for other tests
      validateData.validateUniqueKYC.resolves(true);
    });

    it("should return error when phone format is invalid", async () => {
      // Arrange
      auth.checkPhone.resolves(false);

      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(testRes.error.calledOnce);
      const errorCall = testRes.error.getCall(0);
      assert.strictEqual(errorCall.args[0].err, respCode.ERR_FORMAT_PHONE.err);

      // Reset stub for other tests
      auth.checkPhone.resolves(true);
    });

    it("should return error when password is common", async () => {
      // Arrange
      auth.commonPassword.returns(true);

      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(testRes.error.calledOnce);
      const errorCall = testRes.error.getCall(0);
      assert.strictEqual(
        errorCall.args[0].err,
        respCode.ERR_COMMON_PASSWORD.err
      );

      // Reset stub for other tests
      auth.commonPassword.returns(false);
    });

    it("should return error when password strength is weak", async () => {
      // Arrange
      auth.checkPasswordStrength_v1.returns(false);

      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(testRes.error.calledOnce);
      const errorCall = testRes.error.getCall(0);
      assert.strictEqual(
        errorCall.args[0].err,
        respCode.ERR_FORMAT_PASSWORD.err
      );

      // Reset stub for other tests
      auth.checkPasswordStrength_v1.returns(true);
    });

    it("should return error when birth date format is invalid", async () => {
      // Arrange
      validateData.validateBirth.resolves({ status: true, data: null });

      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(testRes.error.calledOnce);
      const errorCall = testRes.error.getCall(0);
      assert.strictEqual(
        errorCall.args[0].err,
        respCode.WRONG_FORMAT_BIRTH.err
      );

      // Reset stub for other tests
      validateData.validateBirth.resolves({
        status: false,
        data: new Date("1990-01-01"),
      });
    });

    it("should return error when offer not found", async () => {
      // Arrange
      OfferFactory.findOfferUser.resolves(null);

      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(testRes.serverError.calledOnce);
      assert(log.logFile.called);

      // Reset stub for other tests
      OfferFactory.findOfferUser.resolves(testOffer);
    });

    it("should handle password creation errors", async () => {
      // Arrange
      User.createPasswordV2.resolves({ err: 500, msg: "Password error" });

      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(testRes.error.calledOnce);

      // Reset stub for other tests
      User.createPasswordV2.resolves({
        err: 200,
        auth: { id: "test-auth-id" },
      });
    });

    it("should handle device update errors", async () => {
      // Arrange
      const deviceError = new Error("Device update error");
      Device.update = sinon.stub().rejects(deviceError);
      log.logFile.resetHistory();

      // Act
      await UserController.registerInfoV5(testReq, testRes);

      // Assert
      assert(log.logFile.called);
      assert(testRes.serverError.calledOnce);

      // Reset stub
      Device.update = sinon.stub().resolves([]);
    });
  });
});

describe('UserController', () => {
  describe('UserController.registerPasscode', () => {
    let testUser, testClient, testDevice, testReq, testRes;

    before(async () => {
      // Setup test data
      testClient = {
        code: "customer"
      };

      // Create test user
      testUser = await User.create({
        code: "PASS_TEST_USER",
        name: "Passcode Test User",
        phone: "0123456789",
        email: "passtest@example.com",
        gender: "Male",
        client: testClient.code,
        status: 'active',
        state: "released",
        type: "retail",
        channel: "customer",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "pass-test-device-" + Date.now(),
        client: testClient.code,
        user: {
          id: testUser.id,
          code: testUser.code,
          phone: testUser.phone,
          name: testUser.name,
          client: testClient.code,
        },
        status: constant.STATUS.ACTIVE,
        state: Device.STATE.AUTHORIZED,
        os: "android",
        osVersion: "11.0",
        firebaseToken: "pass-test-token",
        deviceName: "Passcode Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: "test-checksum",
      }).fetch();

      // Setup stubs
      sinon.stub(Device, 'getDatastore').returns({
        manager: {
          collection: sinon.stub().returns({
            updateOne: sinon.stub().resolves({ modifiedCount: 1 })
          })
        }
      });
      sinon.stub(Token, 'update').resolves({});

      sinon.stub(common, 'filterPublicFields').returns({
        id: testUser.id,
        name: 'Passcode Test User'
      });

      // Create test request and response
      testReq = {
        body: {
          privateKey: "-----BEGIN PRIVATE KEY-----\nMIIEvwIBADANBgkqhkG9w0BAQEFAASCBKkwggSlAgEAAoIBAQDSHYuPtmyoFkDG\n-----END PRIVATE KEY-----",
          deviceId: testDevice.deviceId
        },
        info: {
          user: testUser,
          client: testClient
        },
        ipSource: "127.0.0.1"
      };

      testRes = {
        badRequest: sinon.spy(),
        forbidden: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy()
      };
    });

    after(async () => {
      // Cleanup test data
      await User.destroy({ id: testUser.id });
      await Device.destroy({ deviceId: testDevice.deviceId });

      // Restore stubs
      sinon.restore();
    });

    beforeEach(() => {
      // Reset spies and stubs before each test
      testRes.badRequest.resetHistory();
      testRes.forbidden.resetHistory();
      testRes.ok.resetHistory();
      testRes.serverError.resetHistory();

      // Default stub for Device.findOne

    });


    afterEach(async () => {
      sinon.restore();
    });

    it('should successfully register passcode and return tokens', async () => {
      // Act 
      sinon.stub(Device, "findOne").returns({
        deviceId: testDevice.deviceId,
        status: constant.STATUS.ACTIVE,
        user: {
          id: testUser.id
        }
      })
      await UserController.registerPasscode(testReq, testRes);

      // Assert
      assert(Device.findOne.calledOnce);
      assert(Token.update.calledOnce);
      assert(testRes.ok.calledOnce);

      // Check that the response includes profile and token info
      const okArgs = testRes.ok.getCall(0).args[0];
      assert(okArgs.profile);
      assert(okArgs.token);
      assert(okArgs.refreshToken);
    });

    it('should return badRequest when privateKey is missing', async () => {
      // Arrange
      const badReq = {
        ...testReq,
        body: {
          ...testReq.body,
          privateKey: null
        }
      };

      // Act
      await UserController.registerPasscode(badReq, testRes);

      // Assert
      assert(testRes.badRequest.calledOnce);
    });

    it('should return badRequest when deviceId is missing', async () => {
      // Arrange
      const badReq = {
        ...testReq,
        body: {
          ...testReq.body,
          deviceId: null
        }
      };

      // Act
      await UserController.registerPasscode(badReq, testRes);

      // Assert
      assert(testRes.badRequest.calledOnce);
    });

    it('should return forbidden when device not found', async () => {
      // Arrange
      sinon.stub(Device, "findOne").returns(null)
      // Act
      await UserController.registerPasscode(testReq, testRes);

      // Assert
      assert(testRes.forbidden.calledOnce);
      assert(!Token.update.called);
    });

    it('should return forbidden when device status is not active', async () => {
      // Arrange
      sinon.stub(Device, "findOne").returns({
        deviceId: testDevice.deviceId,
        status: constant.STATUS.PENDING,
        user: {
          id: testUser.id
        }
      })

      // Act
      await UserController.registerPasscode(testReq, testRes);

      // Assert
      assert(testRes.forbidden.calledOnce);
      assert(!Token.update.called);
    });

    it('should return forbidden when device user ID does not match request user ID', async () => {
      // Arrange
      sinon.stub(Device, "findOne").returns({
        deviceId: testDevice.deviceId,
        status: constant.STATUS.ACTIVE,
        user: {
          id: 'different-user-id'
        }
      })
      // Act
      await UserController.registerPasscode(testReq, testRes);

      // Assert
      assert(testRes.forbidden.calledOnce);
      assert(!Token.update.called);
    });
  });
});

describe('ServiceConfig', () => {
  describe('validateTxtSig', () => {
    let testUser, testDevice, testTransaction, testSignature;
    let mockDecryptedData;

    before(function () {
      // Setup test data
      testUser = {
        id: 'TEST_USER',
        phone: '0123456789'
      };

      testDevice = {
        deviceId: 'test-device-123',
        user: {
          id: testUser.id,
          privateKey: 'mock-private-key'
        },
        status: 'active'
      };

      testTransaction = {
        id: 'TRANS_001',
        outputMessage: {
          AMOUNT: 1000000
        }
      };

      // Mock decrypted signature data
      mockDecryptedData = {
        amount: 1000000,
        transRefId: 'TRANS_001',
        deviceId: 'test-device-123',
        phone: '0123456789',
        timestamp: moment().format()
      };

      testSignature = 'mock-base64-signature';

      // Setup stubs
      sinon.stub(Device, 'findOne');
      sinon.stub(crypto, 'privateDecrypt');
    });

    beforeEach(() => {
      // Reset stubs trước mỗi test
      Device.findOne.resetHistory();
      crypto.privateDecrypt.resetHistory();

      // Default responses
      Device.findOne.resolves(testDevice);
      crypto.privateDecrypt.returns(JSON.stringify(mockDecryptedData));
    });

    after(() => {
      sinon.restore();
    });

    it('should validate signature successfully', async () => {
      // Arrange
      const opts = {
        transaction: testTransaction,
        user: testUser,
        signature: testSignature,
        deviceId: testDevice.deviceId,
        acceptedClockSkew: 60
      };

      // Act
      const result = await ServiceConfig.validateTxtSig(opts);

      // Assert
      assert(Device.findOne.calledOnce);
      assert(crypto.privateDecrypt.calledOnce);
      assert.strictEqual(result.errorCode, 0);
      assert.strictEqual(result.status, 0);
      assert.strictEqual(result.errorMsg, 'Signature is correct');
      assert.strictEqual(result.signature, testSignature);
    });

    it('should return error when device has no private key', async () => {
      // Arrange
      const deviceWithoutKey = {
        ...testDevice,
        user: { ...testDevice.user, privateKey: null }
      };
      Device.findOne.resolves(deviceWithoutKey);

      const opts = {
        transaction: testTransaction,
        user: testUser,
        signature: testSignature,
        deviceId: testDevice.deviceId
      };

      // Act
      const result = await ServiceConfig.validateTxtSig(opts);

      // Assert
      assert(Device.findOne.calledOnce);
      assert(!crypto.privateDecrypt.called);
      assert.strictEqual(result.errorCode, 9077);
      assert.strictEqual(result.status, 1);
      assert.strictEqual(result.errorMsg, 'Passkey has been unavailable');
    });

    it('should return error when signature data does not match transaction', async () => {
      // Arrange
      const wrongDecryptedData = {
        ...mockDecryptedData,
        amount: 999999 // Wrong amount
      };
      crypto.privateDecrypt.returns(JSON.stringify(wrongDecryptedData));

      const opts = {
        transaction: testTransaction,
        user: testUser,
        signature: testSignature,
        deviceId: testDevice.deviceId
      };

      // Act
      const result = await ServiceConfig.validateTxtSig(opts);

      // Assert
      assert(Device.findOne.calledOnce);
      assert(crypto.privateDecrypt.calledOnce);
      assert.strictEqual(result.errorCode, 9077);
      assert.strictEqual(result.status, 1);
      assert.strictEqual(result.errorMsg, 'Signature is incorrect [E001]');
    });

    it('should return error when signature timestamp exceeds clock skew', async () => {
      // Arrange
      const oldDecryptedData = {
        ...mockDecryptedData,
        timestamp: moment().subtract(2, 'minutes').format()
      };
      crypto.privateDecrypt.returns(JSON.stringify(oldDecryptedData));

      const opts = {
        transaction: testTransaction,
        user: testUser,
        signature: testSignature,
        deviceId: testDevice.deviceId,
        acceptedClockSkew: 60 // 1 minute
      };

      // Act
      const result = await ServiceConfig.validateTxtSig(opts);

      // Assert
      assert(Device.findOne.calledOnce);
      assert(crypto.privateDecrypt.calledOnce);
      assert.strictEqual(result.errorCode, 9077);
      assert.strictEqual(result.status, 1);
      assert.strictEqual(result.errorMsg, 'Signature is incorrect [E002]');
    });

    it('should return error when decryption fails', async () => {
      // Arrange
      crypto.privateDecrypt.throws(new Error('Decryption failed'));

      const opts = {
        transaction: testTransaction,
        user: testUser,
        signature: testSignature,
        deviceId: testDevice.deviceId
      };

      // Act
      const result = await ServiceConfig.validateTxtSig(opts);

      // Assert
      assert(Device.findOne.calledOnce);
      assert(crypto.privateDecrypt.calledOnce);
      assert.strictEqual(result.errorCode, 9077);
      assert.strictEqual(result.status, 1);
      assert.strictEqual(result.errorMsg, 'Signature is incorrect [E500]');
    });

    it('should return error when device not found', async () => {
      // Arrange
      Device.findOne.resolves({ user: {} });

      const opts = {
        transaction: testTransaction,
        user: testUser,
        signature: testSignature,
        deviceId: 'non-existent-device'
      };

      // Act
      const result = await ServiceConfig.validateTxtSig(opts);

      // Assert
      assert(Device.findOne.calledOnce);
      assert(!crypto.privateDecrypt.called);
      assert.strictEqual(result.errorCode, 9077);
      assert.strictEqual(result.status, 1);
    });

    it('should validate with different clock skew values', async () => {
      // Arrange
      const recentDecryptedData = {
        ...mockDecryptedData,
        timestamp: moment().subtract(30, 'seconds').format()
      };
      crypto.privateDecrypt.returns(JSON.stringify(recentDecryptedData));

      // Test with 60 seconds skew (should pass)
      const result1 = await ServiceConfig.validateTxtSig({
        transaction: testTransaction,
        user: testUser,
        signature: testSignature,
        deviceId: testDevice.deviceId,
        acceptedClockSkew: 60
      });

      // Test with 20 seconds skew (should fail)
      const result2 = await ServiceConfig.validateTxtSig({
        transaction: testTransaction,
        user: testUser,
        signature: testSignature,
        deviceId: testDevice.deviceId,
        acceptedClockSkew: 20
      });

      // Assert
      assert.strictEqual(result1.errorCode, 0);
      assert.strictEqual(result2.errorCode, 9077);
      assert.strictEqual(result2.errorMsg, 'Signature is incorrect [E002]');
    });
  });
});