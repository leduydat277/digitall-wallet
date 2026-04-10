const assert = require("assert");
const sinon = require("sinon");
const moment = require("moment");
const UserController = require("../../../../api/controllers/UserController");
const MailController = require("../../../../api/controllers/Core/MailController");

describe("UserController", () => {
  describe("UserController.loginVerifyOTP", () => {
    let testUser, testDevice, testOTP, testClient;

    before(async () => {
      // Setup test data
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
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
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
            state: Device.STATE.UNAUTHORIZED,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup stubs
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(pubsub, "publish").returns();
      sinon.stub(log, "logFile").returns();
    });

    after(async () => {
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }
      }

      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const device = await Device.findOne({ deviceId });
        if (device) {
          await Device.destroy({ deviceId });
        }
      }

      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }


      sinon.restore();
    });

    it("should return error if phone or OTP missing", async () => {
      const req = {
        body: {
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);
      assert(res.invalidParams.calledOnce);
    });

    it("should return error if phone format invalid", async () => {
      const req = {
        body: {
          phone: "invalid-phone",
          otp: "123456",
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
      };

      auth.checkPhone.returns(false);
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);
      assert(res.error.calledOnce);
      assert(
        res.error.calledWith(respCode.get(res, respCode.ERR_FORMAT_PHONE))
      );

      auth.checkPhone.returns(true);
    });

    it("should successfully verify OTP and login", async () => {
      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
          firebaseToken: "test-firebase-token",
        },
        info: {
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
        path: "/test-path",
        id: "test-req-id",
        url: "/api/login/verify-otp",
        headers: {
          "x-request-id": "test-req-id",
          client: testClient,
          clientip: "127.0.0.1",
        },
        connection: {
          remoteAddress: "127.0.0.1",
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      // Stub OTP check
      sinon.stub(OTP, "checkOTPV2").returns({ status: 0 });
      sinon.stub(common, "filterPublicFields").returns({});

      await UserController.loginVerifyOTP(req, res);

      assert(res.ok.calledOnce);
      const updatedDevice = await Device.findOne({
        deviceId: testDevice.deviceId,
      });
      assert.equal(updatedDevice.status, Device.STATUS.ACTIVE);
      assert.equal(updatedDevice.state, Device.STATE.AUTHORIZED);

      OTP.checkOTPV2.restore();
    });

    it("should handle invalid OTP", async () => {
      const req = {
        body: {
          phone: testUser.phone,
          otp: "wrong-otp",
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
        url: "/api/login/verify-otp",
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      sinon.stub(OTP, "checkOTPV2").returns({
        status: 1,
        message: respCode.ERR_INVALID_OTP,
        authenFailureLogs: [],
      });

      await UserController.loginVerifyOTP(req, res);
      assert(res.error.calledOnce);
      assert(pubsub.publish.calledWith("LOGIN_FAILED_NEW_DEVICE"));

      OTP.checkOTPV2.restore();
    });

    it("should handle server errors", async () => {
      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      // Force error
      sinon.stub(OTP, "checkOTPV2").throws(new Error("Test error"));

      await UserController.loginVerifyOTP(req, res);
      assert(res.serverError.calledOnce);

      OTP.checkOTPV2.restore();
    });
  });

  describe("UserController.loginVerifyOTPV2", () => {
    let testUser, testDevice, testOTP, testClient;

    beforeEach(async () => {
      // Setup test data
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup common stubs
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(pubsub, "publish");
      sinon.stub(log, "logFile");
      sinon.stub(common, "filterPublicFields").returns({
        id: testUser.id,
        phone: testUser.phone,
        name: testUser.name,
      });
      sinon.stub(common, "getInfoUserLog").returns({});

      // Setup các functions cần thiết trong module.exports
      Object.assign(module.exports, {
        checkAuthorizedDevice: sinon.stub(),
        checkChangePassword: sinon.stub(),
        checkSecurityQuestion: sinon.stub(),
        loginSuccessAndReturnToken: sinon.stub(),
        loginToNewDeviceAndNeedApproval: sinon.stub(),
        askUserUpdateSecurityQuestion: sinon.stub(),
      });
    });

    afterEach(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }
      }

      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const device = await Device.findOne({ deviceId });
        if (device) {
          await Device.destroy({ deviceId });
        }
      }

      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }


      sinon.restore();
    });

    it("should return invalidParams when phone is missing", async () => {
      const req = {
        body: { otp: "123456" },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.invalidParams.calledOnce);
    });

    it("should return invalidParams when OTP is missing", async () => {
      const req = {
        body: { phone: testUser.phone },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.invalidParams.calledOnce);
    });

    it("should return error when phone format is invalid", async () => {
      sinon.restore();
      sinon.stub(auth, "checkPhone").returns(false);

      const req = {
        body: {
          phone: "invalid_phone",
          otp: "123456",
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(
        res.error.firstCall.args[0],
        respCode.get(res, respCode.ERR_FORMAT_PHONE)
      );
    });

    it("should return error when user not found", async () => {
      const req = {
        body: {
          phone: "9999999999",
          otp: "123456",
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(
        res.error.firstCall.args[0],
        respCode.get(res, respCode.ERR_INVALID_ACCOUNT)
      );
    });

    it("should return error when OTP is invalid", async () => {
      sinon.stub(OTP, "checkOTPV2").resolves({
        status: 1,
        message: "Invalid OTP",
        err: "ERR_INVALID_OTP",
        authenFailureLogs: [],
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "000000",
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        path: "/test",
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.error.calledOnce);
      assert(pubsub.publish.calledWith("LOGIN_FAILED_NEW_DEVICE"));
    });

    it("should handle case with existing authorized device", async () => {
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      module.exports.checkAuthorizedDevice.resolves(testDevice);
      module.exports.loginToNewDeviceAndNeedApproval.resolves();

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
          device: {
            os: "android",
            stateChangedAt: new Date(),
          },
        },
        info: { client: { code: testClient } },
        id: "req-id",
        ipSource: "127.0.0.1",
        headers: {},
        url: "/test",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.ok.calledOnce);
    });

    it("should handle case when password change required", async () => {
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });
      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.checkChangePassword.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
          device: {
            os: "android",
            stateChangedAt: new Date(),
          },
        },
        info: { client: { code: testClient } },
        id: "req-id",
        ipSource: "127.0.0.1",
        headers: {},
        url: "/test",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.ok.calledOnce);
    });

    it("should handle case when security questions update required", async () => {
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });
      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(false);
      module.exports.askUserUpdateSecurityQuestion.resolves({
        securityQuestions: [],
        tempToken: "temp-token",
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
          device: {
            os: "android",
            stateChangedAt: new Date(),
          },
        },
        info: { client: { code: testClient } },
        id: "req-id",
        ipSource: "127.0.0.1",
        headers: {},
        url: "/test",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.ok.calledOnce);
      assert.equal(res.ok.firstCall.args[0].needToUpdateSQ, true);
      assert(log.logFile.called);
    });

    it("should handle successful login with no additional requirements", async () => {
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });
      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
          device: {
            os: "android",
            stateChangedAt: new Date(),
          },
        },
        info: { client: { code: testClient } },
        id: "req-id",
        ipSource: "127.0.0.1",
        headers: {},
        url: "/test",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.ok.calledOnce);
      const response = res.ok.firstCall.args[0];
      assert(response.token);
      assert(!response.needToChangePassword);
    });

    it("should handle server errors gracefully", async () => {
      auth.checkPhone.restore();
      sinon.stub(auth, "checkPhone").throws(new Error("Test error"));

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTPV2(req, res);
      assert(res.serverError.calledOnce);
      assert(log.logFile.called);
    });
  });

  describe("UserController.loginVerifyOtpWithIdV2", () => {
    let testUser, testDevice, testOTP, testClient;

    beforeEach(async () => {
      // Setup test data
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup common stubs
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(pubsub, "publish");
      sinon.stub(log, "logFile");
      sinon.stub(common, "filterPublicFields").returns({
        id: testUser.id,
        phone: testUser.phone,
        name: testUser.name,
      });
      sinon.stub(common, "getInfoUserLog").returns({});

      Object.assign(module.exports, {
        checkAuthorizedDevice: sinon.stub(),
        checkChangePassword: sinon.stub(),
        checkSecurityQuestion: sinon.stub(),
        loginSuccessAndReturnToken: sinon.stub(),
        loginToNewDeviceAndNeedApproval: sinon.stub(),
        askUserUpdateSecurityQuestion: sinon.stub(),
      });
    });

    afterEach(async () => {
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }
      }

      const deviceId = testDevice?.id;
      if (deviceId) {
        const device = await Device.findOne({ id: deviceId });
        if (device) {
          await Device.destroy({ id: deviceId });
        }
      }

      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      sinon.restore();
    });

    // 1. Test missing required fields
    it("should return invalidParams when required fields are missing", async () => {
      const testCases = [
        { body: { otp: "123456", userId: testUser.code } },
        { body: { phone: testUser.phone, userId: testUser.code } },
        { body: { phone: testUser.phone, otp: "123456" } },
      ];

      for (const testCase of testCases) {
        const req = {
          body: testCase.body,
          info: { client: { code: testClient } },
        };
        const res = {
          invalidParams: sinon.spy(),
          error: sinon.spy(),
          ok: sinon.spy(),
        };

        await UserController.loginVerifyOtpWithIdV2(req, res);
        assert(res.invalidParams.calledOnce);
        sinon.restore();
      }
    });

    // 2. Test invalid phone format
    it("should return error when phone format is invalid", async () => {
      sinon.stub(auth, "checkPhone").returns(false);

      const req = {
        body: {
          phone: "invalid_phone",
          otp: "123456",
          userId: testUser.code,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(
        res.error.firstCall.args[0],
        respCode.get(res, respCode.ERR_FORMAT_PHONE)
      );
    });

    // 3. Test user not found or mismatched userId
    it("should return error when user not found or userId mismatch", async () => {
      sinon.stub(auth, "checkPhone").returns(true);

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: "WRONG_ID",
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(
        res.error.firstCall.args[0],
        respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID)
      );
    });

    // 4. Test invalid OTP
    it("should return error when OTP is invalid", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(OTP, "checkOTPV2").resolves({
        status: 1,
        message: "Invalid OTP",
        err: "ERR_INVALID_OTP",
        authenFailureLogs: [],
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "000000",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        path: "/test",
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.error.calledOnce);
      assert(pubsub.publish.calledWith("LOGIN_FAILED_NEW_DEVICE"));
    });

    // 5. Test authorized device case
    it("should handle case with existing authorized device", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      module.exports.checkAuthorizedDevice.resolves(testDevice);
      module.exports.loginToNewDeviceAndNeedApproval.resolves();

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        id: "req-id",
        ipSource: "127.0.0.1",
        headers: {},
        url: "/test",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.ok.calledOnce);
    });

    // 6. Test need change password
    it("should handle case when password change required", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.loginToNewDeviceAndNeedApproval.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        id: "req-id",
        ipSource: "127.0.0.1",
        headers: {},
        url: "/test",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.ok.calledOnce);
    });

    // 7. Test need update security questions
    it("should handle case when security questions update required", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.loginToNewDeviceAndNeedApproval.resolves(false);
      module.exports.checkSecurityQuestion.resolves(false);
      module.exports.askUserUpdateSecurityQuestion.resolves({
        securityQuestions: [],
        tempToken: "temp-token",
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        id: "req-id",
        ipSource: "127.0.0.1",
        headers: {},
        url: "/test",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.ok.calledOnce);
      assert.equal(res.ok.firstCall.args[0].needToUpdateSQ, true);
      assert(log.logFile.called);
    });

    // 8. Test successful login
    it("should handle successful login with no additional requirements", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        id: "req-id",
        ipSource: "127.0.0.1",
        headers: {},
        url: "/test",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.ok.calledOnce);
      const response = res.ok.firstCall.args[0];
      assert(response.token);
      assert(!response.needToChangePassword);
    });

    // 9. Test server error
    it("should handle server errors gracefully", async () => {
      sinon.stub(auth, "checkPhone").throws(new Error("Test error"));

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.serverError.calledOnce);
      assert(log.logFile.called);
    });
  });

  describe("UserController.login", () => {
    let testUser, testDevice, testClient, testOTP;

    beforeEach(async () => {
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup common stubs
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(pubsub, "publish");
      sinon.stub(log, "logFile");
      sinon.stub(common, "filterPublicFields").returns({
        id: testUser.id,
        phone: testUser.phone,
        name: testUser.name,
      });
      sinon.stub(common, "getInfoUserLog").returns({});

      // Setup các functions cần thiết trong module.exports
      Object.assign(module.exports, {
        checkAuthorizedDevice: sinon.stub(),
        checkChangePassword: sinon.stub(),
        checkSecurityQuestion: sinon.stub(),
        loginSuccessAndReturnToken: sinon.stub(),
        loginToNewDeviceAndNeedApproval: sinon.stub(),
        askUserUpdateSecurityQuestion: sinon.stub(),
        checkDeviceActiveFollowUser: sinon.stub(),
      });
    });

    afterEach(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }
      }

      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const device = await Device.findOne({ deviceId });
        if (device) {
          await Device.destroy({ deviceId });
        }
      }

      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }


      sinon.restore();
    });

    // 1. Test missing deviceId
    it("should return invalidParams when deviceId is missing", async () => {
      const req = {
        body: {
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.login(req, res);
      assert(res.invalidParams.calledOnce);
    });

    // 2. Test device update error
    it("should return error when device update fails", async () => {
      sinon.stub(Device, "updateDevice").resolves({ err: "Update failed" });

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.login(req, res);
      assert(res.error.calledOnce);
    });

    // 3. Test inactive device with temporary pass
    it("should handle inactive device with temporary pass", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.PENDING });

      module.exports.checkDeviceActiveFollowUser.resolves(true);
      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
          isTemporaryPass: true,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.login(req, res);
      assert(res.ok.calledOnce);
    });

    // 4. Test inactive device requiring OTP
    it("should create and send OTP for inactive device", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.PENDING });
      module.exports.checkDeviceActiveFollowUser.resolves(false);
      sinon.stub(auth, "generateOtp").returns("123456");
      sinon.stub(OTP, "createOtpV2").resolves({
        expired: moment().add(5, "minutes").toDate(),
      });
      sinon.stub(SMS, "sendSmsToPhone");

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        url: "/test",
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.login(req, res);
      assert(res.ok.calledOnce);
      assert.equal(res.ok.firstCall.args[0].otp, true);
      assert(SMS.sendSmsToPhone.calledOnce);
      assert(log.logFile.called);
    });

    // 5. Test successful login with active device
    it("should handle successful login with active device", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });
      sinon.stub(Token, "update").resolves([]);
      sinon.stub(User, "createToken").resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      module.exports.checkChangePassword.resolves(false);

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.login(req, res);
      assert(res.ok.calledOnce);
      const response = res.ok.firstCall.args[0];
      assert(response.token);
      assert(!response.needToChangePassword);
      assert(log.logFile.called);
    });

    // 6. Test login with password change required
    it("should handle login when password change required", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });
      sinon.stub(Token, "update").resolves([]);
      sinon.stub(User, "createToken").resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });
      module.exports.checkChangePassword.resolves(true);

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.login(req, res);
      assert(res.ok.calledOnce);
    });

    // 7. Test server error handling
    it("should handle server errors gracefully", async () => {
      sinon.stub(Device, "updateDevice").throws(new Error("Test error"));

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.login(req, res);
      assert(res.serverError.calledOnce);
      assert(log.logFile.called);
    });
  });

  describe("UserController.loginV2", () => {
    let testUser, testDevice, testClient, testOTP;

    beforeEach(async () => {
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup common stubs
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(pubsub, "publish");
      sinon.stub(log, "logFile");
      sinon.stub(common, "filterPublicFields").returns({
        id: testUser.id,
        phone: testUser.phone,
        name: testUser.name,
      });
      sinon.stub(common, "getInfoUserLog").returns({});

      // Setup các functions cần thiết trong module.exports
      Object.assign(module.exports, {
        checkAuthorizedDevice: sinon.stub(),
        checkChangePassword: sinon.stub(),
        checkSecurityQuestion: sinon.stub(),
        loginSuccessAndReturnToken: sinon.stub(),
        loginToNewDeviceAndNeedApproval: sinon.stub(),
        askUserUpdateSecurityQuestion: sinon.stub(),
        checkDeviceActiveFollowUser: sinon.stub(),
        loadSecurityQuestionConfig: sinon.stub(),
        filterPublicFields: sinon.stub(),
      });
    });

    afterEach(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }
      }

      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const device = await Device.findOne({ deviceId });
        if (device) {
          await Device.destroy({ deviceId });
        }
      }
      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }


      sinon.restore();
    });

    // 1. Test missing deviceId
    it("should return invalidParams when deviceId is missing", async () => {
      const req = {
        body: {
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV2(req, res);
      assert(res.invalidParams.calledOnce);
    });

    // 2. Test device update error
    it("should return error when device update fails", async () => {
      sinon.stub(Device, "updateDevice").resolves({ err: "Update failed" });

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV2(req, res);
      assert(res.error.calledOnce);
    });

    // 3. Test inactive device requiring OTP
    it("should create and send OTP for inactive device", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.PENDING });
      sinon.stub(auth, "generateOtp").returns("123456");
      sinon.stub(OTP, "createOtpV2").resolves({
        expired: moment().add(5, "minutes").toDate(),
      });
      sinon.stub(SMS, "sendSmsToPhone");

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        url: "/test",
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV2(req, res);
      assert(res.ok.calledOnce);
      assert.equal(res.ok.firstCall.args[0].otp, true);
      assert(SMS.sendSmsToPhone.calledOnce);
      assert(log.logFile.called);
    });

    // 4. Test authorized device approval required
    it("should handle case requiring authorized device approval", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });

      module.exports.checkAuthorizedDevice.resolves({ id: "auth-device-id" });
      module.exports.loginToNewDeviceAndNeedApproval.resolves();

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV2(req, res);
      assert(res.ok.calledOnce);
    });

    // 5. Test password change required
    it("should handle case requiring password change", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });
      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.checkChangePassword.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV2(req, res);
      assert(res.ok.calledOnce);
    });

    // 6. Test security questions update required
    it("should handle case requiring security questions update", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });

      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(false);
      module.exports.askUserUpdateSecurityQuestion.resolves({
        securityQuestions: [],
        tempToken: "temp-token",
      });
      module.exports.loadSecurityQuestionConfig.returns({});

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV2(req, res);
      assert(res.ok.calledOnce);
      assert.equal(res.ok.firstCall.args[0].needToUpdateSQ, true);
      assert(log.logFile.called);
    });

    // 7. Test successful login
    it("should handle successful login with all requirements met", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });

      module.exports.checkAuthorizedDevice.resolves(null);
      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });
      module.exports.filterPublicFields.returns({
        id: testUser.id,
        name: testUser.name,
      });

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV2(req, res);
      assert(res.ok.calledOnce);
      const response = res.ok.firstCall.args[0];
      assert(response.token);
    });

    // 8. Test server error handling
    it("should handle server errors gracefully", async () => {
      sinon.stub(Device, "updateDevice").throws(new Error("Test error"));

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginV2(req, res);
      assert(res.serverError.calledOnce);
      assert(log.logFile.called);
    });
  });

  describe("UserController.loginV3", () => {
    let testUser, testDevice, testClient, testOTP;

    beforeEach(async () => {
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup common stubs
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(pubsub, "publish");
      sinon.stub(log, "logFile");
      sinon.stub(common, "filterPublicFields").returns({
        id: testUser.id,
        phone: testUser.phone,
        name: testUser.name,
      });
      sinon.stub(common, "getInfoUserLog").returns({});

      // Setup các functions cần thiết trong module.exports
      Object.assign(module.exports, {
        checkAuthorizedDevice: sinon.stub(),
        checkChangePassword: sinon.stub(),
        checkSecurityQuestion: sinon.stub(),
        loginSuccessAndReturnToken: sinon.stub(),
        loginToNewDeviceAndNeedApproval: sinon.stub(),
        askUserUpdateSecurityQuestion: sinon.stub(),
        checkDeviceActiveFollowUser: sinon.stub(),
        loadSecurityQuestionConfig: sinon.stub(),
      });
    });

    afterEach(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }
      }

      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const device = await Device.findOne({ deviceId });
        if (device) {
          await Device.destroy({ deviceId });
        }
      }

      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }


      sinon.restore();
    });

    // 1. Test missing deviceId
    it("should return invalidParams when deviceId is missing", async () => {
      const req = {
        body: {
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV3(req, res);
      assert(res.invalidParams.calledOnce);
    });

    // 2. Test temporary pass with active device
    it("should handle temporary pass with active device", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.PENDING });
      module.exports.checkDeviceActiveFollowUser.resolves(true);
      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
          isTemporaryPass: true,
          ipSource: "127.0.0.1",
          id: "req-id",
          headers: {},
          ip: "127.0.0.1",
          connection: { remoteAddress: "127.0.0.1" },
          clientip: "127.0.0.1",
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        headers: {
          clientip: "127.0.0.1",
          ipSource: "127.0.0.1",
          "accept-language": "en",
          "content-length": "100",
          "cloudfront-viewer-country": "US",
        },
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginV3(req, res);
      assert(res.ok.calledOnce);
    });

    // 3. Test inactive device with authorized device
    it("should handle inactive device with authorized device", async () => {
      const authorizedDevice = {
        deviceId: "auth-device-123",
        status: Device.STATUS.ACTIVE,
      };

      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.PENDING });

      module.exports.checkDeviceActiveFollowUser.resolves(false);
      module.exports.checkAuthorizedDevice.resolves(authorizedDevice);
      module.exports.loginToNewDeviceAndNeedApproval.resolves();
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      sinon.stub(auth, "generateOtp").returns("123456");
      sinon.stub(OTP, "createOtpV2").resolves({
        expired: moment().add(5, "minutes").toDate(),
      });
      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        url: "/test",
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV3(req, res);
      assert(res.ok.calledOnce);
    });

    // 4. Test inactive device requiring OTP
    it("should create OTP for inactive device without authorized device", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.PENDING });

      module.exports.checkDeviceActiveFollowUser.resolves(false);
      module.exports.checkAuthorizedDevice.resolves(null);
      sinon.stub(auth, "generateOtp").returns("123456");
      sinon.stub(OTP, "createOtpV2").resolves({
        expired: moment().add(5, "minutes").toDate(),
      });
      sinon.stub(Notification, "pushTemplateToSingleUser");

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        url: "/test",
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV3(req, res);
      assert(res.ok.calledOnce);
      assert.equal(res.ok.firstCall.args[0].otp, true);
    });

    // 5. Test active device needing password change
    it("should handle active device requiring password change", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });

      module.exports.checkChangePassword.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV3(req, res);
      assert(res.ok.calledOnce);
    });

    // 6. Test security questions update required
    it("should handle case requiring security questions update", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });

      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(false);
      module.exports.askUserUpdateSecurityQuestion.resolves({
        securityQuestions: [],
        tempToken: "temp-token",
      });
      module.exports.loadSecurityQuestionConfig.resolves({});

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV3(req, res);
      assert(res.ok.calledOnce);
    });

    // 7. Test successful login
    it("should handle successful login with all requirements met", async () => {
      sinon
        .stub(Device, "updateDevice")
        .resolves({ status: Device.STATUS.ACTIVE });

      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(true);

      sinon.stub(Token, "update").resolves([]);
      sinon.stub(User, "createToken").resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const req = {
        body: {
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
          phone: testUser.phone,
        },
        info: {
          user: testUser,
          client: { code: testClient },
        },
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginV3(req, res);
      assert(res.ok.calledOnce);
    });

    // 8. Test server error handling
    // it("should handle server errors gracefully", async () => {
    //   sinon.stub(Device, "updateDevice").throws(new Error("Test error"));

    //   const req = {
    //     body: {
    //       deviceId: testDevice.deviceId,
    //       firebaseToken: "test-token",
    //       phone: testUser.phone,
    //     },
    //     info: {
    //       user: testUser,
    //       client: { code: testClient },
    //     },
    //   };
    //   const res = {
    //     invalidParams: sinon.spy(),
    //     error: sinon.spy(),
    //     ok: sinon.spy(),
    //     serverError: sinon.spy(),
    //   };

    //   await UserController.loginV3(req, res);
    //   assert(res.serverError.calledOnce);
    //   assert(log.logFile.called);
    // });
  });

  describe("UserController.loginVerifyOtpWithId", () => {
    let testUser, testDevice, testClient, testOTP;

    beforeEach(async () => {
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      sinon.stub(pubsub, "publish");
      sinon.stub(log, "logFile");
      sinon.stub(common, "getInfoUserLog").returns({});

      // Setup các functions cần thiết trong module.exports
      Object.assign(module.exports, {
        checkAuthorizedDevice: sinon.stub(),
        checkChangePassword: sinon.stub(),
        checkSecurityQuestion: sinon.stub(),
        loginSuccessAndReturnToken: sinon.stub(),
        loginToNewDeviceAndNeedApproval: sinon.stub(),
        askUserUpdateSecurityQuestion: sinon.stub(),
        checkDeviceActiveFollowUser: sinon.stub(),
      });
    });

    afterEach(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }
      }

     
      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const device = await Device.findOne({ deviceId });
        if (device) {
          await Device.destroy({ deviceId });
        }
      }

      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }


      sinon.restore();
    });

    // 1. Test missing required fields
    it("should return invalidParams when required fields are missing", async () => {
      const testCases = [
        { phone: "0123456789", otp: "123456" }, // missing userId
        { phone: "0123456789", userId: "USER001" }, // missing otp
        { otp: "123456", userId: "USER001" }, // missing phone
      ];

      for (const testBody of testCases) {
        const req = {
          body: testBody,
          info: { client: { code: testClient } },
        };
        const res = {
          invalidParams: sinon.spy(),
          error: sinon.spy(),
          ok: sinon.spy(),
        };

        await UserController.loginVerifyOtpWithId(req, res);
        assert(res.invalidParams.calledOnce);
        sinon.restore();
      }
    });

    // 2. Test invalid phone format
    it("should return error when phone format is invalid", async () => {
      sinon.stub(auth, "checkPhone").returns(false);

      const req = {
        body: {
          phone: "invalid-phone",
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithId(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(res.error.firstCall.args[0], respCode.ERR_FORMAT_PHONE);
    });

    // 3. Test user not found or mismatched userId
    it("should return error when user not found or userId mismatch", async () => {
      sinon.stub(auth, "checkPhone").returns(true);

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: "WRONG-USER-ID",
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithId(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(
        res.error.firstCall.args[0],
        respCode.ERR_ACCOUNT_RESET_WITH_ID
      );
    });

    // 4. Test invalid OTP
    it("should return error when OTP is invalid", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(OTP, "checkOTPV2").resolves({
        status: 1,
        message: "Invalid OTP",
        err: "OTP_INVALID",
        authenFailureLogs: [],
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "wrong-otp",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        url: "/test",
        ipSource: "127.0.0.1",
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithId(req, res);
      assert(res.error.calledOnce);
      assert(pubsub.publish.calledWith("LOGIN_FAILED_NEW_DEVICE"));
    });

    // 5. Test successful login
    it("should handle successful login", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });
      sinon.stub(Token, "update").resolves([]);
      module.exports.checkChangePassword.resolves(false);

      sinon.stub(User, "createToken").resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const findStub = {
        limit: sinon.stub().returnsThis(),
        sort: sinon.stub().returnsThis(),
        meta: sinon.stub().resolves([testDevice]),
      };
      sinon.stub(Device, "find").returns(findStub);
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(Device, "update").resolves([
        {
          ...testDevice,
          status: Device.STATUS.ACTIVE,
          state: Device.STATE.AUTHORIZED,
        },
      ]);
      sinon.stub(common, "filterPublicFields").returns({
        id: testUser.id,
        name: testUser.name,
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
        },
        info: { client: { code: testClient } },
        url: "/test",
        ipSource: "127.0.0.1",
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
        path: "/login",
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithId(req, res);
      assert(res.ok.calledOnce);
      const response = res.ok.firstCall.args[0];
      assert(response.token);
      assert(response.profile);
      assert(!response.needToChangePassword);
      assert(pubsub.publish.calledWith("DELETE_OTHER_USER"));
      assert(pubsub.publish.calledWith("LOGIN_SUCCESS_NEW_DEVICE"));
      assert(log.logFile.called);
    });

    // 6. Test device not found
    it("should return error when device not found", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });
      sinon.stub(Token, "update").resolves([]);
      const findStub = {
        limit: sinon.stub().returnsThis(),
        sort: sinon.stub().returnsThis(),
        meta: sinon.stub().resolves([]),
      };
      sinon.stub(Device, "find").returns(findStub);

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: "non-existent-device",
        },
        info: { client: { code: testClient } },
        url: "/test",
        ipSource: "127.0.0.1",
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithId(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(
        res.error.firstCall.args[0],
        respCode.ERR_NOT_EXITS_DEVICE
      );
    });

    // 7. Test server error handling
    it("should handle server errors gracefully", async () => {
      sinon.stub(auth, "checkPhone").throws(new Error("Test error"));

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithId(req, res);
      assert(res.serverError.calledOnce);
      assert(log.logFile.called);
    });
  });

  describe("UserController.loginVerifyOtpWithIdV2", () => {
    let testUser, testDevice, testClient, testOTP;

    beforeEach(async () => {
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      sinon.stub(pubsub, "publish");
      sinon.stub(log, "logFile");
      sinon.stub(common, "getInfoUserLog").returns({});

      // Setup các functions cần thiết trong module.exports
      Object.assign(module.exports, {
        checkAuthorizedDevice: sinon.stub(),
        checkChangePassword: sinon.stub(),
        checkSecurityQuestion: sinon.stub(),
        loginSuccessAndReturnToken: sinon.stub(),
        loginToNewDeviceAndNeedApproval: sinon.stub(),
        askUserUpdateSecurityQuestion: sinon.stub(),
        checkDeviceActiveFollowUser: sinon.stub(),
      });
    });

    afterEach(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }
      }

     
      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const device = await Device.findOne({ deviceId });
        if (device) {
          await Device.destroy({ deviceId });
        }
      }

      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }

      sinon.restore();
    });

    // 1. Test missing required fields
    it("should return invalidParams when required fields are missing", async () => {
      const testCases = [
        { phone: "0123456789", otp: "123456" }, // missing userId
        { phone: "0123456789", userId: "USER001" }, // missing otp
        { otp: "123456", userId: "USER001" }, // missing phone
      ];

      for (const testBody of testCases) {
        const req = {
          body: testBody,
          info: { client: { code: testClient } },
        };
        const res = {
          invalidParams: sinon.spy(),
          error: sinon.spy(),
          ok: sinon.spy(),
        };

        await UserController.loginVerifyOtpWithIdV2(req, res);
        assert(res.invalidParams.calledOnce);
        sinon.restore();
      }
    });

    // 2. Test invalid phone format
    it("should return error when phone format is invalid", async () => {
      sinon.stub(auth, "checkPhone").returns(false);

      const req = {
        body: {
          phone: "invalid-phone",
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(res.error.firstCall.args[0], respCode.ERR_FORMAT_PHONE);
    });

    // 3. Test OTP verification failed
    it("should return error when OTP verification fails", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(sails.models[testClient], "findOne").resolves(testUser);
      sinon.stub(OTP, "checkOTPV2").resolves({
        status: 1,
        message: "Invalid OTP",
        err: "OTP_INVALID",
        authenFailureLogs: [],
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "invalid-otp",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        path: "/login",
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.error.calledOnce);
      assert(pubsub.publish.calledWith("LOGIN_FAILED_NEW_DEVICE"));
    });

    // 4. Test authorized device flow
    it("should handle authorized device flow", async function () {
      // Setup stubs cho các dependencies
      sinon.stub(auth, "checkPhone").resolves(true); // Đổi returns thành resolves
      sinon.stub(sails.models[testClient], "findOne").resolves(testUser);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
          firebaseToken: "test-token",
        },
        info: { client: { code: testClient } },
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        ipSource: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
        url: "/test",
        path: "/login",
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      // Đợi cho function hoàn thành1`
      await UserController.loginVerifyOtpWithIdV2(req, res);

      assert(res.ok.calledOnce);
    });

    // 5. Test change password flow
    it("should handle change password requirement", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(sails.models[testClient], "findOne").resolves(testUser);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      module.exports.checkAuthorizedDevice.resolves(false);
      module.exports.checkChangePassword.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        ipSource: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.ok.calledOnce);
    });

    // // 6. Test security question flow
    it("should handle security question requirement", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(sails.models[testClient], "findOne").resolves(testUser);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      module.exports.checkAuthorizedDevice.resolves(false);
      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(false);
      module.exports.askUserUpdateSecurityQuestion.resolves({
        tempToken: "temp-token",
        questions: [],
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        ipSource: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.ok.calledOnce);
    });

    // // 7. Test successful login
    it("should handle successful login", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(sails.models[testClient], "findOne").resolves(testUser);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });
      module.exports.checkAuthorizedDevice.resolves(false);
      module.exports.checkChangePassword.resolves(false);
      module.exports.checkSecurityQuestion.resolves(true);
      module.exports.loginSuccessAndReturnToken.resolves({
        token: "test-token",
        refreshToken: "test-refresh",
      });
      sinon.stub(common, "filterPublicFields").returns({
        id: testUser.id,
        name: testUser.name,
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
        id: "req-id",
        headers: {},
        ip: "127.0.0.1",
        ipSource: "127.0.0.1",
        connection: { remoteAddress: "127.0.0.1" },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.ok.calledOnce);
    });

    // 8. Test server error
    it("should handle server errors gracefully", async () => {
      sinon.stub(auth, "checkPhone").throws(new Error("Test error"));

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV2(req, res);
      assert(res.serverError.calledOnce);
      assert(log.logFile.called);
    });
  });

  describe("UserController.loginVerifyOtpWithIdV3_decrepted", () => {
    let testUser, testDevice, testClient;

    beforeEach(async () => {
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER001",
        username: "USER001",
        name: "Test User",
        phone: "0123456789",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-123",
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
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            deviceId: "test-device-123",
            client: testClient,
            status: Device.STATUS.PENDING,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup mocks
      sinon.stub(pubsub, "publish");
      sinon.stub(log, "logFile");
      sinon.stub(common, "getInfoUserLog").returns({});
    });

    afterEach(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      if (userId) {
        const existingUser = await User.findOne({ id: userId });
        if (existingUser) {
          await User.destroy({ id: userId });
        }
      }

      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const existingDevice = await Device.findOne({ deviceId });
        if (existingDevice) {
          await Device.destroy({ deviceId });
        }
      }

      if (userId) {
        const existingToken = await Token.findOne({ user: userId });
        if (existingToken) {
          await Token.destroy({ user: userId });
        }
      }

      sinon.restore();
    });

    // // 1. Test missing required fields
    it("should return invalidParams when required fields are missing", async () => {
      const testCases = [
        { phone: "0123456789", otp: "123456" }, // missing userId
        { phone: "0123456789", userId: "USER001" }, // missing otp
        { otp: "123456", userId: "USER001" }, // missing phone
        { phone: "", otp: "123456", userId: "USER001" }, // empty phone
        { phone: "0123456789", otp: "", userId: "USER001" }, // empty otp
        { phone: "0123456789", otp: "123456", userId: "" }, // empty userId
      ];

      for (const testBody of testCases) {
        const req = {
          body: testBody,
          info: { client: { code: testClient } },
        };
        const res = {
          invalidParams: sinon.spy(),
          error: sinon.spy(),
          ok: sinon.spy(),
        };

        await UserController.loginVerifyOtpWithIdV3_decrepted(req, res);
        assert(res.invalidParams.calledOnce);
        sinon.restore();
      }
    });

    // 2. Test invalid phone format
    it("should return error when phone format is invalid", async () => {
      sinon.stub(auth, "checkPhone").returns(false);

      const req = {
        body: {
          phone: "invalid-phone",
          otp: "123456",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV3_decrepted(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(
        res.error.firstCall.args[0],
        respCode.get(res, respCode.ERR_FORMAT_PHONE)
      );
    });

    it("should return error when user not found", async () => {
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(sails.models[testClient], "findOne").resolves(null);

      const req = {
        body: {
          phone: "9999999999",
          otp: "123456",
          userId: "NONEXIST",
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV3_decrepted(req, res);
      assert(res.error.calledOnce);
      assert.deepEqual(
        res.error.firstCall.args[0],
        respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID)
      );
    });

    // 4. Test username mismatch
    it("should return error when username does not match userId", async () => {
      sinon.stub(auth, "checkPhone").resolves(true);
      const wrongUser = { ...testUser, username: "WRONG001" };
      sinon.stub(sails.models[testClient], "findOne").resolves(wrongUser);

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: "USER001",
          deviceId: testDevice.deviceId,
        },
        info: { client: { code: testClient } },
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV3_decrepted(req, res);
      assert(res.error.calledOnce);
    });

    // 5. Test invalid OTP
    it("should return error when OTP is invalid", async () => {
      sinon.stub(auth, "checkPhone").returns(true);

      sinon.stub(OTP, "checkOTPV2").returns({
        status: 1,
        message: "Invalid OTP",
        err: "OTP_INVALID",
        authenFailureLogs: [],
      });
      const req = {
        body: {
          phone: testUser.phone,
          otp: "wrong-otp",
          userId: testUser.code,
          deviceId: testDevice.deviceId,
          username: testUser.username,
        },
        info: { client: { code: testClient } },
        url: "/test",
        ipSource: "127.0.0.1",
      };
      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV3_decrepted(req, res);
      assert(res.error.calledOnce);
    });

    // 7. Test device not found
    it("should return error when pending device not found", async () => {
      sinon.stub(auth, "checkPhone").resolves(true);
      sinon.stub(sails.models[testClient], "findOne").resolves(testUser);
      sinon.stub(OTP, "checkOTPV2").resolves({ status: 0 });

      const findStub = {
        limit: sinon.stub().returnsThis(),
        sort: sinon.stub().returnsThis(),
        meta: sinon.stub().resolves([]),
      };
      sinon.stub(Device, "find").returns(findStub);

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          userId: testUser.code,
          deviceId: "non-existent-device",
          username: testUser.username,
        },
        info: { client: { code: testClient } },
        url: "/test",
        ipSource: "127.0.0.1",
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
      };

      await UserController.loginVerifyOtpWithIdV3_decrepted(req, res);
      assert(res.error.calledOnce);
    });

    // it("should handle device update errors", async () => {
    //   sinon.stub(auth, "checkPhone").resolves(true);
    //   sinon.stub(sails.models[testClient], "findOne").resolves(testUser);
    //   sinon.stub(OTP, "checkOTPV2").rejects(new Error("Database error"));

    //   const req = {
    //     body: {
    //       phone: testUser.phone,
    //       otp: "123456",
    //       userId: testUser.code,
    //       username: testUser.username,
    //       deviceId: testDevice.deviceId,
    //     },
    //     info: { client: { code: testClient } },
    //   };

    //   const res = {
    //     invalidParams: sinon.spy(),
    //     error: sinon.spy(),
    //     ok: sinon.spy(),
    //     serverError: sinon.spy(),
    //   };

    //   await UserController.loginVerifyOtpWithIdV3_decrepted(req, res);

    //   assert(res.serverError.calledOnce);
    // });
  });

  describe("UserController.loginVerifyOTP", () => {
    let testUser, testDevice, testOTP, testClient;

    before(async () => {
      // Setup test data
      testClient = "user";

      // Create test user
      testUser = await User.create({
        code: "USER002",
        name: "Test User OTP",
        phone: "0987654321",
        client: testClient,
        status: "active",
        state: "released",
        type: "retail",
        channel: "customer",
        gender: "Male",
        email: "test-otp@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      }).fetch();

      // Create test device
      testDevice = await Device.create({
        deviceId: "test-device-otp-123",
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
        firebaseToken: "test-firebase-token-otp",
        deviceName: "Test Device OTP",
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
            deviceId: "test-device-otp-123",
            client: testClient,
            status: Device.STATUS.PENDING,
            state: Device.STATE.UNAUTHORIZED,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create test OTP
      testOTP = await OTP.create({
        value: crypto.encrypt("123456"),
        type: OTP.TYPE.LOGIN,
        phone: testUser.phone,
        client: testClient,
        expired: moment().add(5, "minutes").toDate(),
        status: OTP.STATUS.PENDING,
        meta: "",
        deviceId: testDevice.deviceId,
        tryCount: 0,
        user: testUser.id,
        channel: "mobile",
        checksum: crypto.GenerateSignature({
          input: OTP.getChecksumData({
            value: crypto.encrypt("123456"),
            type: OTP.TYPE.LOGIN,
            phone: testUser.phone,
            client: testClient,
            expired: moment().add(5, "minutes").toDate(),
            status: OTP.STATUS.PENDING,
            deviceId: testDevice.deviceId,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Create auth record for password change check
      await Auth.create({
        user: testUser.id,
        askChangePwd: false,
        code: "123456",
        phone: testUser.phone,
        client: testClient,
      }).fetch();

      // Setup stubs
      sinon.stub(auth, "checkPhone").returns(true);
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(pubsub, "publish").returns();
      sinon.stub(log, "logFile").returns();
      sinon.stub(common, "filterPublicFields").returns({
        id: testUser.id,
        name: testUser.name,
        phone: testUser.phone,
      });
    });

    after(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      if (userId) {
        const user = await User.findOne({ id: userId });
        if (user) {
          await User.destroy({ id: userId });
        }

        const auth = await Auth.findOne({ user: testUser.id });
        if (auth) {
          await Auth.destroy({ user: testUser.id });
        }
      }

     
      const deviceId = testDevice?.deviceId;
      if (deviceId) {
        const device = await Device.findOne({ deviceId });
        if (device) {
          await Device.destroy({ deviceId });
        }
      }

      const otpId = testOTP?.id;
      if (otpId) {
        const otp = await OTP.findOne({ id: otpId });
        if (otp) {
          await OTP.destroy({ id: otpId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }
     

      // Restore stubs
      sinon.restore();
    });

    it("should return error if phone or OTP missing", async () => {
      const req = {
        body: {
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);
      assert(res.invalidParams.calledOnce);
    });

    it("should return error if phone format invalid", async () => {
      const req = {
        body: {
          phone: "invalid-phone",
          otp: "123456",
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
      };

      // Change the return value temporarily
      auth.checkPhone.returns(false);

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);
      assert(res.error.calledOnce);
      assert(
        res.error.calledWith(respCode.get(res, respCode.ERR_FORMAT_PHONE))
      );

      // Reset the stub for other tests
      auth.checkPhone.returns(true);
    });

    it("should return error if user not found", async () => {
      const req = {
        body: {
          phone: "9999999999", // Non-existent phone
          otp: "123456",
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);
      assert(res.error.calledOnce);
      assert(
        res.error.calledWith(respCode.get(res, respCode.ERR_INVALID_ACCOUNT))
      );
    });

    it("should return error if device not found", async () => {
      // Create a stub for OTP.checkOTPV2 to return success
      const checkOTPStub = sinon.stub(OTP, "checkOTPV2").returns({
        status: 0,
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: "non-existent-device", // Invalid device ID
          firebaseToken: "test-firebase-token",
        },
        info: {
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
        url: "/api/login/verify-otp",
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);
      assert(res.error.calledOnce);
      assert(
        res.error.calledWith(respCode.get(res, respCode.ERR_NOT_EXITS_DEVICE))
      );

      // Restore the stub
      checkOTPStub.restore();
    });

    it("should successfully verify OTP and login", async () => {
      // Create stubs for the various function calls
      const checkOTPStub = sinon.stub(OTP, "checkOTPV2").returns({
        status: 0,
      });

      const updateDeviceStub = sinon.stub(Device, "update").resolves([
        {
          id: testDevice.id,
          deviceId: testDevice.deviceId,
          status: Device.STATUS.ACTIVE,
          state: Device.STATE.AUTHORIZED,
        },
      ]);

      const createTokenStub = sinon.stub(User, "createToken").resolves({
        accessToken: "test-access-token",
        refreshToken: "test-refresh-token",
        expiresIn: 3600,
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
          firebaseToken: "test-firebase-token",
        },
        info: {
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
        path: "/test-path",
        id: "test-req-id",
        url: "/api/login/verify-otp",
        headers: {
          clientip: "127.0.0.1",
          "accept-language": "en-US",
          "content-length": "1024",
          "x-forwarded-for": "127.0.0.1",
        },
        ip: "127.0.0.1",
        connection: {
          remoteAddress: "127.0.0.1",
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);

      assert(checkOTPStub.calledOnce);
      assert(updateDeviceStub.calledOnce);
      assert(createTokenStub.calledOnce);
      assert(pubsub.publish.calledWith("LOGIN_SUCCESS_NEW_DEVICE"));
      assert(res.ok.calledOnce);

      // Verify response contains token and profile information
      const response = res.ok.firstCall.args[0];
      assert(response.profile);
      assert(response.accessToken);
      assert(response.refreshToken);
      assert.strictEqual(response.needToChangePassword, false);

      // Cleanup stubs
      checkOTPStub.restore();
      updateDeviceStub.restore();
      createTokenStub.restore();
    });

    it("should handle invalid OTP", async () => {
      // Create a stub for OTP.checkOTPV2 to return failure
      const checkOTPStub = sinon.stub(OTP, "checkOTPV2").returns({
        status: 1,
        message: respCode.ERR_INVALID_OTP,
        err: "Invalid OTP",
        authenFailureLogs: [],
      });

      const req = {
        body: {
          phone: testUser.phone,
          otp: "wrong-otp",
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
        path: "/test-path",
        url: "/api/login/verify-otp",
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);

      assert(checkOTPStub.calledOnce);
      assert(pubsub.publish.calledWith("LOGIN_FAILED_NEW_DEVICE"));
      assert(res.error.calledOnce);

      // Cleanup stub
      checkOTPStub.restore();
    });

    it("should handle server error", async () => {
      // Create a stub that throws an error
      const checkOTPStub = sinon
        .stub(OTP, "checkOTPV2")
        .throws(new Error("Test server error"));

      const req = {
        body: {
          phone: testUser.phone,
          otp: "123456",
          deviceId: testDevice.deviceId,
        },
        info: {
          client: {
            code: testClient,
          },
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginVerifyOTP(req, res);

      assert(checkOTPStub.calledOnce);
      assert(log.logFile.calledWith("UserCtrl", "loginVerifyOTP"));
      assert(res.serverError.calledOnce);

      // Cleanup stub
      checkOTPStub.restore();
    });
  });

  describe("UserController.loginWithPwd", () => {
    let testUser, testDevice, testClient, testAuth;

    before(async () => {
      // Setup test data
      testClient = "officer";

      // Create test user
      testUser = await sails.models[testClient]
        .create({
          code: "OFFICER001",
          name: "Test Officer",
          phone: "0123456789",
          client: testClient,
          status: "active",
          state: "released",
          type: "officer",
          gender: "Male",
          roles: "ffff",
          email: "test-officer@example.com",
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .fetch();

      // Create auth record
      testAuth = await Auth.create({
        user: testUser.id,
        askChangePwd: false,
        code: "321321",
        phone: "0495505222",
        client: "customer",
      }).fetch();

      // Create device
      testDevice = await Device.create({
        deviceId: "test-device-login-pwd",
        client: testClient,
        user: {
          id: testUser.id,
          code: testUser.code,
          phone: testUser.phone,
          name: testUser.name,
          client: testClient,
        },
        status: Device.STATUS.ACTIVE,
        state: Device.STATE.AUTHORIZED,
        os: "android",
        osVersion: "11.0",
        browser: "chrome",
        browserVersion: "96.0",
        firebaseToken: "test-firebase-token",
        deviceName: "Test Device",
        ip: "127.0.0.1",
        channel: Token.CHANNEL.ADMIN,
        checksum: crypto.GenerateSignature({
          input: Device.getChecksumData({
            user: {
              id: testUser.id,
              code: testUser.code,
              phone: testUser.phone,
              name: testUser.name,
              client: testClient,
            },
            deviceId: "test-device-login-pwd",
            client: testClient,
            status: Device.STATUS.ACTIVE,
            state: Device.STATE.AUTHORIZED,
          }),
          key: configEnv.RSA_CHECKSUM_KEY,
        }),
      }).fetch();

      // Setup stubs
      sinon.stub(log, "logFile").returns();
      sinon.stub(pubsub, "publish").returns();
      sinon.stub(crypto, "GenerateSignature").returns("test-checksum");
      sinon.stub(crypto, "encryptAdvance").returns("encrypted-otp");
      sinon.stub(MailController, "sendOTP").resolves();
    });

    after(async () => {
      // Cleanup test data
      const userId = testUser?.id;
      const authId = testAuth?.id;
      const testDeviceId = "test-device-login-pwd";

      if (userId && testClient) {
        const existingClientUser = await sails.models[testClient].findOne({ id: userId });
        if (existingClientUser) {
          await sails.models[testClient].destroy({ id: userId });
        }
      }

      if (testDeviceId) {
        const device = await Device.findOne({ deviceId: testDeviceId });
        if (device) {
          await Device.destroy({ deviceId: testDeviceId });
        }
      }

      if (authId) {
        const auth = await Auth.findOne({ id: authId });
        if (auth) {
          await Auth.destroy({ id: authId });
        }
      }

      if (userId) {
        const token = await Token.findOne({ user: userId });
        if (token) {
          await Token.destroy({ user: userId });
        }
      }

      if (userId) {
        const otp = await OTP.findOne({ user: userId });
        if (otp) {
          await OTP.destroy({ user: userId });
        }
      }


      // Restore stubs
      sinon.restore();
    });

    it("should return error if deviceId is missing", async () => {
      const req = {
        body: {
          firebaseToken: "test-firebase-token",
          os: "android",
          osVersion: "11.0",
          deviceName: "Test Device",
          browser: "chrome",
          browserVersion: "96.0",
          phone: "0123456789",
        },
        info: {
          user: testUser,
          client: {
            code: testClient,
          },
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      await UserController.loginWithPwd(req, res);
      assert(res.invalidParams.calledOnce);
    });

    it("should create a new OTP when logging in with a new device", async () => {
      const req = {
        body: {
          firebaseToken: "test-firebase-token",
          deviceId: "new-device-id",
          os: "android",
          osVersion: "11.0",
          deviceName: "New Device",
          browser: "chrome",
          browserVersion: "96.0",
          phone: "0123456789",
          ip: "127.0.0.1",
          lat: "10.123",
          long: "106.456",
        },
        info: {
          user: testUser,
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
        id: "test-req-id",
        headers: {
          clientip: "127.0.0.1",
          "accept-language": "en-US",
          "content-length": "1024",
          "x-forwarded-for": "127.0.0.1",
        },
        ip: "127.0.0.1",
        connection: {
          remoteAddress: "127.0.0.1",
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      // Stub Device.updateOrCreateDeviceForAdmin to return a pending device
      const updateDeviceStub = sinon
        .stub(Device, "updateOrCreateDeviceForAdmin")
        .resolves({
          deviceId: "new-device-id",
          status: Device.STATUS.PENDING,
          state: Device.STATE.UNAUTHORIZED,
        });

      // Stub auth.generateOTPatAdmin
      const generateOTPStub = sinon
        .stub(auth, "generateOTPatAdmin")
        .returns("123456");

      await UserController.loginWithPwd(req, res);

      assert(updateDeviceStub.calledOnce);
      assert(generateOTPStub.calledOnce);
      assert(crypto.encryptAdvance.calledOnce);
      assert(MailController.sendOTP.calledOnce);
      assert(res.ok.calledOnce);

      // Verify response contains OTP information
      const response = res.ok.firstCall.args[0];
      assert.strictEqual(response.data.otp, true);
      assert(response.data.otpId);
      assert.strictEqual(response.data.user, testUser.id);

      // Cleanup stubs
      updateDeviceStub.restore();
      generateOTPStub.restore();
    });

    it("should return a token when logging in with an authorized device", async () => {
      const req = {
        body: {
          firebaseToken: "test-firebase-token",
          deviceId: "test-device-login-pwd",
          os: "android",
          osVersion: "11.0",
          deviceName: "Test Device",
          browser: "chrome",
          browserVersion: "96.0",
          phone: "0123456789",
        },
        info: {
          user: testUser,
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
        id: "test-req-id",
        headers: {
          clientip: "127.0.0.1",
          "accept-language": "en-US",
          "content-length": "1024",
          "x-forwarded-for": "127.0.0.1",
        },
        ip: "127.0.0.1",
        connection: {
          remoteAddress: "127.0.0.1",
        },
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      // Stub Device.updateOrCreateDeviceForAdmin to return an active device
      const updateDeviceStub = sinon
        .stub(Device, "updateOrCreateDeviceForAdmin")
        .resolves(testDevice);

      // Stub User.createToken
      const tokenInfo = {
        accessToken: "test-access-token",
        refreshToken: "test-refresh-token",
        expiresIn: 3600,
      };
      const createTokenStub = sinon
        .stub(User, "createToken")
        .resolves(tokenInfo);

      await UserController.loginWithPwd(req, res);

      assert(updateDeviceStub.calledOnce);
      assert(createTokenStub.calledOnce);
      assert(res.ok.calledOnce);

      // Verify response contains token information
      const response = res.ok.firstCall.args[0];
      assert.strictEqual(response.accessToken, tokenInfo.accessToken);
      assert.strictEqual(response.refreshToken, tokenInfo.refreshToken);
      assert.strictEqual(response.expiresIn, tokenInfo.expiresIn);
      assert(response.auth);

      // Cleanup stubs
      updateDeviceStub.restore();
      createTokenStub.restore();
    });

    it("should handle server error during device update", async () => {
      const req = {
        body: {
          firebaseToken: "test-firebase-token",
          deviceId: "test-device-login-pwd",
          os: "android",
          osVersion: "11.0",
          deviceName: "Test Device",
          browser: "chrome",
          browserVersion: "96.0",
          phone: "0123456789",
        },
        info: {
          user: testUser,
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      // Stub Device.updateOrCreateDeviceForAdmin to throw an error
      const updateDeviceStub = sinon
        .stub(Device, "updateOrCreateDeviceForAdmin")
        .throws(new Error("Test error"));

      await UserController.loginWithPwd(req, res);

      assert(updateDeviceStub.calledOnce);
      assert(res.serverError.calledOnce);

      // Cleanup stubs
      updateDeviceStub.restore();
    });

    it("should handle locked device", async () => {
      const req = {
        body: {
          firebaseToken: "test-firebase-token",
          deviceId: "locked-device-id",
          os: "android",
          osVersion: "11.0",
          deviceName: "Locked Device",
          browser: "chrome",
          browserVersion: "96.0",
          phone: "0123456789",
        },
        info: {
          user: testUser,
          client: {
            code: testClient,
          },
        },
        ipSource: "127.0.0.1",
      };

      const res = {
        invalidParams: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        serverError: sinon.spy(),
      };

      // Stub Device.updateOrCreateDeviceForAdmin to return a locked device
      const updateDeviceStub = sinon
        .stub(Device, "updateOrCreateDeviceForAdmin")
        .resolves({
          deviceId: "locked-device-id",
          status: constant.STATUS.LOCKED,
        });

      await UserController.loginWithPwd(req, res);

      assert(updateDeviceStub.calledOnce);
      assert(res.error.calledOnce);
      assert(
        res.error.calledWith(respCode.get(res, respCode.ERR_LOCKED_DEVICE))
      );

      // Cleanup stubs
      updateDeviceStub.restore();
    });
  });
});
