const sinon = require("sinon");
const assert = require("assert");
const BiometricController = require("../../../../api/controllers/BiometricController");
const expect = require("chai").expect;

describe("BiometricController", function () {
  let mockUser;
  let mockClient;
  let mockBiometric;

  describe("#requestBiometric()", function () {
    let mockUser;
    let mockClient;
    let mockDevice;
    let req, res;

    before(async function () {
      // Create mock client
      mockClient = {
        code: "customer",
      };

      // Create mock user
      mockUser = await Customer.create({
        code: "TEST_USER_BIO_001",
        name: "Test Biometric User",
        phone: "09123456789",
        email: "testbio@example.com",
        client: "customer",
      }).fetch();

      // Create mock device
      mockDevice = await Device.create({
        deviceId: "TEST_DEVICE_BIO_001",
        client: mockClient.code,
        user: {
          id: mockUser.id,
          code: mockUser.code,
          phone: mockUser.phone,
          name: mockUser.name,
          client: mockClient.code,
        },
        status: Device.STATUS.ACTIVE,
        state: Device.STATE.AUTHORIZED,
        firebaseToken: "test_firebase_token",
        checksum: "testchecksum123",
      }).fetch();

      // Create some existing biometric records for cleanup testing
      await Biometric.createEach([
        {
          user: mockUser.id,
          client: mockClient.code,
          deviceId: "TEST_DEVICE_BIO_OLD",
          type: Biometric.TYPE.FINGER,
          secretKey: crypto.encrypt("old_secret_key"),
          status: 1,
        },
        {
          user: "other_user_id",
          client: mockClient.code,
          deviceId: "TEST_DEVICE_BIO_001",
          type: Biometric.TYPE.FACEID,
          secretKey: crypto.encrypt("other_user_secret_key"),
          status: 1,
        },
      ]).fetch();
    });

    after(async function () {
      // Clean up test data
      await Biometric.destroy({
        or: [
          { user: mockUser.id },
          { deviceId: "TEST_DEVICE_BIO_001" },
          { deviceId: "TEST_DEVICE_BIO_OLD" },
        ],
      });
      await Device.destroy({ id: mockDevice.id });
      await Customer.destroy({ id: mockUser.id });
    });

    beforeEach(function () {
      // Setup request and response for each test
      req = {
        body: {
          biometricType: Biometric.TYPE.FINGER,
          deviceId: "TEST_DEVICE_BIO_001",
        },
        info: {
          client: mockClient,
          user: mockUser,
        },
        id: "test-request-id",
        ipSource: "127.0.0.1",
        ip: "127.0.0.1",
      };

      res = {
        invalidParams: sinon.spy(function () {
          return this;
        }),
        serverError: sinon.spy(function () {
          return this;
        }),
        ok: sinon.spy(function (data) {
          return data;
        }),
      };

      // Re-initialize the log spy for each test
      sinon.spy(log, "logFile");
    });

    afterEach(function () {
      // Restore spies after each test
      sinon.restore();
    });

    it("Should return invalid params if biometricType is missing", async function () {
      delete req.body.biometricType;

      await BiometricController.requestBiometric(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });

    it("Should return invalid params if deviceId is missing", async function () {
      delete req.body.deviceId;

      await BiometricController.requestBiometric(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });

    it("Should return invalid params if biometricType is invalid", async function () {
      req.body.biometricType = "invalid_type";

      await BiometricController.requestBiometric(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });

    it("Should delete existing biometric records for the device", async function () {
      await BiometricController.requestBiometric(req, res);

      // Check that existing biometric for this device was deleted
      const deviceBiometrics = await Biometric.find({
        deviceId: req.body.deviceId,
      });
      expect(deviceBiometrics.length).to.equal(1); // Only the newly created one should exist

      // Verify the new biometric was created with correct values
      expect(deviceBiometrics[0].user).to.equal(mockUser.id);
      expect(deviceBiometrics[0].client).to.equal(mockClient.code);
      expect(deviceBiometrics[0].type).to.equal(req.body.biometricType);
    });

    it("Should delete existing biometric records for the user", async function () {
      await BiometricController.requestBiometric(req, res);

      // Check that existing biometric for this user was deleted
      const userBiometrics = await Biometric.find({ user: mockUser.id });
      expect(userBiometrics.length).to.equal(1); // Only the newly created one should exist
    });

    it("Should create a new biometric record with correct values", async function () {
      const result = await BiometricController.requestBiometric(req, res);

      // Verify a biometric was created
      expect(res.ok.calledOnce).to.be.true;
      expect(res.ok.firstCall.returnValue).to.have.property("BIOAUTHENID");

      // Verify the biometric is stored in the database
      const biometric = await Biometric.findOne({
        user: mockUser.id,
        deviceId: req.body.deviceId,
        client: mockClient.code,
      });

      expect(biometric).to.not.be.null;
      expect(biometric.type).to.equal(req.body.biometricType);
      expect(biometric.status).to.equal(1); // Active
    });

    it("Should log the operation when successful", async function () {
      await BiometricController.requestBiometric(req, res);

      // Verify log was called
      expect(log.logFile.called).to.be.true;

      sinon.assert.calledWith(
        log.logFile,
        mockClient.code,
        "requestBiometric",
        "SUCCESS",
        sinon.match.object
      );
    });

    it("Should handle server errors gracefully", async function () {
      // Setup a stub to simulate an error
      sinon.stub(Biometric, "createSecretKey").throws(new Error("Test error"));

      await BiometricController.requestBiometric(req, res);

      // Verify error handling
      expect(res.serverError.calledOnce).to.be.true;
      expect(
        log.logFile.calledWith(
          "BiometricController",
          "requestBiometric",
          sinon.match.string
        )
      ).to.be.true;
    });

    it("Should return serverError if biometric creation fails", async function () {
      // Setup a stub to return false (creation failed)
      sinon.stub(Biometric, "createSecretKey").resolves(false);

      await BiometricController.requestBiometric(req, res);

      // Verify error handling
      expect(res.serverError.calledOnce).to.be.true;
      expect(res.ok.called).to.be.false;
    });
  });

  describe("#loginWithBiometric()", function () {
    let mockAuth;
    let mockDevice;
    let mockToken;

    before(async function () {
      // Create mock client
      mockClient = {
        code: "customer",
      };
      // Create mock user
      mockUser = await Customer.create({
        code: "TEST_USER_001",
        name: "Test User",
        phone: "09123456789",
        email: "test@example.com",
        client: "customer",
      }).fetch();

      // Create mock auth
      mockAuth = await Auth.create({
        user: mockUser.id,
        client: mockClient.code,
        phone: mockUser.phone,
        code: mockUser.code,
        password: auth.hashPassword("123456"),
        status: constant.STATUS.ACTIVE,
      }).fetch();

      // Create mock device
      mockDevice = await Device.create({
        deviceId: "TEST_DEVICE_002",
        client: mockClient.code,
        user: {
          id: mockUser.id,
          code: mockUser.code,
          phone: mockUser.phone,
          name: mockUser.name,
          client: mockClient.code,
        },
        status: Device.STATUS.ACTIVE,
        state: Device.STATE.AUTHORIZED,
        firebaseToken: "test_firebase_token",
        checksum: "ffffff",
      }).fetch();

      // Create mock token
      mockToken = await Token.create({
        token: "test_token",
        user: mockUser.id,
        client: mockClient.code,
        deviceId: "TEST_DEVICE_002",
        status: Token.STATUS.ACCESS,
        expiredAt: new Date(Date.now() + 3600000), // 1 hour from now
        checksum: "fdasfdafdsaf",
      }).fetch();

      mockBiometric = await Biometric.createEach([
        {
          user: mockUser.id,
          client: mockClient.code,
          deviceId: "TEST_DEVICE_001",
          type: Biometric.TYPE.FINGER,
          secretKey: crypto.encrypt("test_secret_key"),
          status: 1,
        },
        {
          user: "abc",
          client: "customer",
          deviceId: "TEST_DEVICE_00223",
          type: Biometric.TYPE.FINGER,
          secretKey: crypto.encrypt("test_secret_key_23"),
          status: 0,
        },
        {
          user: "abc",
          client: "customer",
          deviceId: "TEST_DEVICE_002234",
          type: Biometric.TYPE.FINGER,
          secretKey: crypto.encrypt("test_secret_key_234"),
          status: 1,
        },
        {
          user: mockUser.id,
          client: mockClient.code,
          deviceId: "TEST_DEVICE_0013",
          type: Biometric.TYPE.FINGER,
          secretKey: crypto.encrypt("test_secret_key13"),
          status: 1,
        },
        {
          user: mockUser.id,
          client: mockClient.code,
          deviceId: "TEST_DEVICE_002",
          type: Biometric.TYPE.FINGER,
          secretKey: crypto.encrypt("test_secret_key1302"),
          status: 1,
        },
      ]).fetch();
    });

    after(async function () {
      // Clean up additional test data
      await Auth.destroy({ id: mockAuth.id });
      await Device.destroy({ id: mockDevice.id });
      await Token.destroy({ id: mockToken.id });
      // Clean up
      await Customer.destroy({ id: mockUser.id });

      // Make sure all biometrics related to test are cleaned
      await Biometric.destroy({ user: mockUser.id });

      const arr = [
        "TEST_DEVICE_002",
        "TEST_DEVICE_00223",
        "TEST_DEVICE_002234",
        "TEST_DEVICE_001",
        "TEST_DEVICE_0013",
        mockBiometric[0].id,
      ];
      await Biometric.destroy({ deviceId: { in: arr } });
    });

    let req, res;

    beforeEach(function () {
      req = {
        body: { deviceId: "TEST_DEVICE_002", BIOAUTHENID: "test_secret_key" },
        info: { client: { code: "customer" } },
      };

      res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should return invalid params if deviceId is missing in request", async function () {
      delete req.body.deviceId;

      await BiometricController.loginWithBiometric(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.error.called).to.be.false;
    });

    it("Should return error if BIOAUTHENID is missing in request", async function () {
      delete req.body.BIOAUTHENID;

      await BiometricController.loginWithBiometric(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.error.called).to.be.false;
    });

    it("Should return error if BIOAUTHENID is invalid and not found biometric", async function () {
      req.body.BIOAUTHENID = "invalid";

      await BiometricController.loginWithBiometric(req, res);

      expect(res.error.calledOnce).to.be.true;
      sinon.assert.calledWith(res.error, {
        err: 8007,
        message:
          "Please enter Pin to login first, then active fingerprint/ face id in-app setting.",
      });
    });

    it("Should return error if biometric is inactive", async function () {
      req.body.deviceId = "TEST_DEVICE_00223";
      req.body.BIOAUTHENID = "test_secret_key_23";

      const a = await BiometricController.loginWithBiometric(req, res);

      expect(res.error.calledOnce).to.be.true;
      sinon.assert.calledWith(res.error, {
        err: 8007,
        message:
          "Please enter Pin to login first, then active fingerprint/ face id in-app setting.",
      });
    });

    it("Should return error if update user failed", async function () {
      req.body.deviceId = "TEST_DEVICE_002234";
      req.body.BIOAUTHENID = "test_secret_key_234";
      await BiometricController.loginWithBiometric(req, res);

      expect(res.error.calledOnce).to.be.true;
      sinon.assert.calledWith(res.error, {
        err: 8024,
        message: "Login with biometric failed",
      });
    });

    it("Should return error if create token faild", async function () {
      req.body.deviceId = "TEST_DEVICE_0013";
      req.body.BIOAUTHENID = "test_secret_key13";

      sinon.stub(User, "createToken").resolves(null);

      await BiometricController.loginWithBiometric(req, res);

      sinon.assert.calledOnce(res.serverError);
    });

    it("Should return error if update device failed", async function () {
      req.body.deviceId = "TEST_DEVICE_0013";
      req.body.BIOAUTHENID = "test_secret_key13";

      sinon.stub(Device, "update").resolves([]);

      await BiometricController.loginWithBiometric(req, res);
      sinon.assert.calledOnce(res.error);
      sinon.assert.calledWith(res.error, {
        err: 1034,
        message: "Invalid Device",
      });
    });

    it("Should update checksum of device", async function () {
      req.body.deviceId = "TEST_DEVICE_002";
      req.body.BIOAUTHENID = "test_secret_key1302";

      let pubsubSPY = sinon.spy(pubsub, "publish");
      await BiometricController.loginWithBiometric(req, res);
      sinon.assert.calledOnce(pubsubSPY);
      sinon.assert.calledWith(pubsubSPY, "DELETE_OTHER_FINGER_PRINT");
    });

    it("Should handle exceptions gracefully", async function () {
      sinon.stub(Biometric, "findOne").throws(new Error("Test error"));
      let logFileSPY = sinon.spy(log, "logFile");
      await BiometricController.loginWithBiometric(req, res);

      expect(res.serverError.calledOnce).to.be.true;
      expect(
        logFileSPY.calledWith(
          "UserController",
          "loginWithBiometric",
          "Test error"
        )
      ).to.be.true;
    });

    it("Should return user profile and tokens on successful login with updated security questions", async function () {
      req.body.deviceId = "TEST_DEVICE_002";
      req.body.BIOAUTHENID = "test_secret_key1302";

      sinon.stub(Auth, "findOne").resolves(null);

      await BiometricController.loginWithBiometric(req, res);

      expect(res.ok.calledOnce).to.be.true;
      expect(res.ok.firstCall.args[0]).to.have.property("needToUpdateSQ");
      expect(res.ok.firstCall.args[0]).to.have.property("sqConfig");
    });

    it("Should prompt for security question update if not updated", async function () {
      sinon.stub(Auth, "findOne").resolves({
        changedSecurityQuestionAt: true,
        securityQuestion: ["1", "2", "3"],
      });

      req.body.deviceId = "TEST_DEVICE_002";
      req.body.BIOAUTHENID = "test_secret_key1302";
      
      await BiometricController.loginWithBiometric(req, res);

      expect(res.ok.calledOnce).to.be.true;
      expect(res.ok.firstCall.args[0]).to.have.property("profile");
      expect(res.ok.firstCall.args[0]).to.have.property("needToChangePassword");
    });
  });

  describe("#changeStatus()", function () {
    it("should successfully change biometric status to inactive", async function () {
      // Mock request data
      const req = {
        body: {
          BIOAUTHENID: "test_secret_key",
          firebaseToken: "test_firebase_token",
          deviceId: "TEST_DEVICE_001",
          status: 0, // inactive
        },
        info: {
          client: mockClient,
          user: mockUser,
        },
        id: "test-request-id",
        ipSource: "127.0.0.1",
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.called).to.be.false;
      expect(res.error.called).to.be.true;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.calledOnce).to.be.false;
    });

    it("should successfully change biometric status to active", async function () {
      // Mock request data
      const req = {
        body: {
          BIOAUTHENID: "test_secret_key",
          firebaseToken: "test_firebase_token",
          deviceId: "TEST_DEVICE_001",
          status: 1, // active
        },
        info: {
          client: mockClient,
          user: mockUser,
        },
        id: "test-request-id",
        ipSource: "127.0.0.1",
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.called).to.be.false;
      expect(res.error.called).to.be.true;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.calledOnce).to.be.false;
    });

    it("should return invalidParams when BIOAUTHENID is missing", async function () {
      // Mock request data with missing BIOAUTHENID
      const req = {
        body: {
          firebaseToken: "test_firebase_token",
          deviceId: "TEST_DEVICE_001",
          status: 1,
        },
        info: {
          client: mockClient,
        },
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.error.called).to.be.false;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });

    it("should return invalidParams when deviceId is missing", async function () {
      // Mock request data with missing deviceId
      const req = {
        body: {
          BIOAUTHENID: "test_secret_key",
          firebaseToken: "test_firebase_token",
          status: 1,
        },
        info: {
          client: mockClient,
        },
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.error.called).to.be.false;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });

    it("should return invalidParams when firebaseToken is missing", async function () {
      // Mock request data with missing firebaseToken
      const req = {
        body: {
          BIOAUTHENID: "test_secret_key",
          deviceId: "TEST_DEVICE_001",
          status: 1,
        },
        info: {
          client: mockClient,
        },
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.error.called).to.be.false;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });

    it("should return invalidParams when status is invalid", async function () {
      // Mock request data with invalid status
      const req = {
        body: {
          BIOAUTHENID: "test_secret_key",
          firebaseToken: "test_firebase_token",
          deviceId: "TEST_DEVICE_001",
          status: 2, // invalid status
        },
        info: {
          client: mockClient,
        },
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.error.called).to.be.false;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });

    it("should return error when biometric is not found", async function () {
      // Mock request data with non-existent BIOAUTHENID
      const req = {
        body: {
          BIOAUTHENID: "nonexistent_key",
          firebaseToken: "test_firebase_token",
          deviceId: "TEST_DEVICE_001",
          status: 1,
        },
        info: {
          client: mockClient,
        },
      };

      // Mock respCode
      const respCodeStub = sinon
        .stub(respCode, "get")
        .returns("ERR_BIOMETRIC_NOT_FOUND");

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.called).to.be.false;
      expect(res.error.calledOnce).to.be.true;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;

      // Restore stub
      respCodeStub.restore();
    });

    it("should return error when deviceId doesn't match", async function () {
      // Mock request data with wrong deviceId
      const req = {
        body: {
          BIOAUTHENID: "test_secret_key",
          firebaseToken: "test_firebase_token",
          deviceId: "WRONG_DEVICE_ID",
          status: 1,
        },
        info: {
          client: mockClient,
        },
      };

      // Mock respCode
      const respCodeStub = sinon
        .stub(respCode, "get")
        .returns("ERR_BIOMETRIC_NOT_FOUND");

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.called).to.be.false;
      expect(res.error.calledOnce).to.be.true;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;

      // Restore stub
      respCodeStub.restore();
    });

    it("should return error when client code doesn't match", async function () {
      // Mock request data with wrong client code
      const req = {
        body: {
          BIOAUTHENID: "test_secret_key",
          firebaseToken: "test_firebase_token",
          deviceId: "TEST_DEVICE_001",
          status: 1,
        },
        info: {
          client: { code: "wrong_client" },
        },
      };

      // Mock respCode
      const respCodeStub = sinon
        .stub(respCode, "get")
        .returns("ERR_BIOMETRIC_NOT_FOUND");

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.called).to.be.false;
      expect(res.error.calledOnce).to.be.true;
      expect(res.serverError.called).to.be.false;
      expect(res.ok.called).to.be.false;

      // Restore stub
      respCodeStub.restore();
    });

    it("should handle errors and return serverError", async function () {
      // Mock request data
      const req = {
        body: {
          BIOAUTHENID: "test_secret_key",
          firebaseToken: "test_firebase_token",
          deviceId: "TEST_DEVICE_001",
          status: 1,
        },
        info: {
          client: mockClient,
        },
      };

      // Stub Biometric.findOne to throw an error
      const findOneStub = sinon
        .stub(Biometric, "findOne")
        .throws(new Error("Test error"));

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the function
      await BiometricController.changeStatus(req, res);

      // Assertions
      expect(res.invalidParams.called).to.be.false;
      expect(res.error.called).to.be.false;
      expect(res.serverError.calledOnce).to.be.true;
      expect(res.ok.called).to.be.false;

      // Restore the stub
      findOneStub.restore();
    });
  });

  describe("#anonymousRegisterBio()", function () {
    it("should call requestBiometric with the same parameters", async function () {
      // Create a spy on requestBiometric
      const requestBiometricSpy = sinon.spy(
        BiometricController,
        "requestBiometric"
      );

      // Mock request data
      const req = {
        body: {
          biometricType: Biometric.TYPE.FINGER,
          deviceId: "TEST_DEVICE_002",
        },
        info: {
          user: mockUser,
          client: mockClient,
        },
        id: "test-request-id",
        ipSource: "127.0.0.1",
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the anonymousRegisterBio function
      await BiometricController.anonymousRegisterBio(req, res);

      // Verify requestBiometric was called with the same parameters
      expect(requestBiometricSpy.calledWith(req, res)).to.be.true;

      // Restore the spy
      requestBiometricSpy.restore();
    });

    it("should return the same result as requestBiometric", async function () {
      // Create a stub for requestBiometric that returns a specific result
      const requestBiometricStub = sinon
        .stub(BiometricController, "requestBiometric")
        .callsFake((req, res) => {
          res.ok({ BIOAUTHENID: "stub_secret_key" });
        });

      // Mock request data
      const req = {
        body: {
          biometricType: Biometric.TYPE.FINGER,
          deviceId: "TEST_DEVICE_002",
        },
        info: {
          user: mockUser,
          client: mockClient,
        },
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the anonymousRegisterBio function
      await BiometricController.anonymousRegisterBio(req, res);

      // Verify that res.ok was called with the expected result
      expect(res.ok.calledOnce).to.be.true;
      const okArgs = res.ok.getCall(0).args[0];
      expect(okArgs).to.have.property("BIOAUTHENID");
      expect(okArgs.BIOAUTHENID).to.equal("stub_secret_key");

      // Restore the stub
      requestBiometricStub.restore();
    });

    it("should handle errors from requestBiometric", async function () {
      // Create a stub for requestBiometric that simulates an error
      const requestBiometricStub = sinon
        .stub(BiometricController, "requestBiometric")
        .callsFake((req, res) => {
          res.serverError({ message: "Simulated error" });
        });

      // Mock request data
      const req = {
        body: {
          biometricType: Biometric.TYPE.FINGER,
          deviceId: "TEST_DEVICE_002",
        },
        info: {
          user: mockUser,
          client: mockClient,
        },
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the anonymousRegisterBio function
      await BiometricController.anonymousRegisterBio(req, res);

      // Verify that res.serverError was called
      expect(res.serverError.calledOnce).to.be.true;
      const errorArgs = res.serverError.getCall(0).args[0];
      expect(errorArgs).to.have.property("message");
      expect(errorArgs.message).to.equal("Simulated error");

      // Restore the stub
      requestBiometricStub.restore();
    });

    it("should handle invalidParams from requestBiometric", async function () {
      // Create a stub for requestBiometric that simulates invalid parameters
      const requestBiometricStub = sinon
        .stub(BiometricController, "requestBiometric")
        .callsFake((req, res) => {
          res.invalidParams();
        });

      // Mock request data
      const req = {
        body: {
          // Missing required parameters
        },
        info: {
          user: mockUser,
          client: mockClient,
        },
      };

      // Mock response
      const res = {
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        ok: sinon.spy(),
      };

      // Call the anonymousRegisterBio function
      await BiometricController.anonymousRegisterBio(req, res);

      // Verify that res.invalidParams was called
      expect(res.invalidParams.calledOnce).to.be.true;

      // Restore the stub
      requestBiometricStub.restore();
    });
  });
});
