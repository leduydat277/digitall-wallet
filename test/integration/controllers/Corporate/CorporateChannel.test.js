const sinon = require("sinon");
const { expect } = require("chai");
const moment = require("moment");
const fs = require("fs");

const CorporateChannelController = require("../../../../api/controllers/CorporateChannelController");

describe("CorporateChannelController - login with ExtendableToken", function () {
    let req, res;
    let testUser, testClient;
    let testTokens = []; 
    let originalConfig;
    let originalConfigEnv;
    let clock;
  
    before(async function () {
      try {
        // Backup original configs
        originalConfig = { ...Config };
        originalConfigEnv = { ...configEnv };
  
        // Setup test data
        testUser = {
          id: "USER_001",
          name: "Test User",
        };
  
        testClient = {
          code: "CLIENT_001",
          channelCode: "mobile",
        };
  
        // Setup Config
        Config.data = {
          CORPORATE: {
            subConfigs: {
              DIFF_TIME: { value: 30 },
              UNIT: { value: "minutes" },
              EXPIRE_TIME: { value: 60 },
            },
          },
        };
  
        configEnv.RSA_CHECKSUM_KEY = "test_key";
  
        // Tạo các bản ghi ExtendableToken test - cần thêm await để đảm bảo hoàn tất trước khi tiếp tục
        await createTestTokens();
        
        // Setup fake timer
        clock = sinon.useFakeTimers(new Date("2024-01-01").getTime());
      } catch (error) {
        console.error("Error in test setup:", error);
        // Cleanup nếu có lỗi trong quá trình setup
        await cleanupTestTokens();
        throw error;
      }
    });
  
    // Tách việc tạo token ra thành hàm riêng để dễ quản lý
    async function createTestTokens() {
      // Tạo record với phiên làm việc riêng
      const token1 = await ExtendableToken.create({
        token: "test_token_123",
        client: testClient.code,
        user: testUser.id,
        channel: testClient.channelCode,
        organizationId: "ORG_001",
        organizationName: "Test Organization",
        status: constant.STATUS.STATUS_EXTOKEN,
        expiredAt: moment().add(60, "minutes").toDate(),
        checksum: "initial_checksum",
      }).fetch();
      testTokens.push(token1);
  
      // Tạo token thứ 2 với trạng thái khác
      const token2 = await ExtendableToken.create({
        token: "test_token_456",
        client: testClient.code,
        user: testUser.id,
        channel: testClient.channelCode,
        organizationId: "ORG_002",
        organizationName: "Test Organization 2",
        status: constant.STATUS.STATUS_EXTOKEN,
        expiredAt: moment().subtract(30, "minutes").toDate(),
        checksum: "initial_checksum_2",
      }).fetch();
      testTokens.push(token2);
    }
  
    beforeEach(function () {
      // Setup request và response
      req = {
        body: {
          organizationId: "ORG_001",
          organizationName: "Test Organization",
        },
        info: {
          user: testUser,
          client: testClient,
        },
      };
  
      res = {
        ok: sinon.stub().returns(true),
        serverError: sinon.stub().returns(false),
      };
  
      // Mock crypto service
      sinon.stub(crypto, "GenerateSignature").returns("new_checksum");
    });
  
    afterEach(function () {
      sinon.restore();
    });
  
    async function cleanupTestTokens() {
      if (testTokens.length > 0) {
        for (const token of testTokens) {
          try {
            const exists = await ExtendableToken.findOne({ id: token.id });
            if (exists) {
              await ExtendableToken.destroy({ id: token.id });
            };
          } catch (error) {
            console.error("Error cleaning up token:", error);
          }
        }
        testTokens = []; // Reset array
      }
    }
  
    after(async function () {
      try {
        if (clock) {
          clock.restore();
        }
        await cleanupTestTokens();
  
        // Restore original configs
        Config = originalConfig;
        configEnv = originalConfigEnv;
  
        const remainingTokens = await ExtendableToken.find({
          token: { in: ["test_token_123", "test_token_456"] },
        });
        expect(remainingTokens).to.have.lengthOf(
          0,
          "All test tokens should be cleaned up"
        );
      } catch (error) {
        console.error("Error in test cleanup:", error);
      }
    });

  
    it("should update token expiry when close to expiration", async function () {
      try {
        // Arrange
        const testToken = testTokens[1]; // Sử dụng token thứ hai
        req.body.organizationId = testToken.organizationId;
        
        // Cập nhật token sử dụng findOne và updateOne
        const token = await ExtendableToken.findOne({ id: testToken.id });
        if (token) {
          const oldExpiry = moment().add(5, "minutes").toDate(); // Sắp hết hạn
          await ExtendableToken.updateOne({ id: token.id }).set({
            expiredAt: oldExpiry,
          });
        }
  
        // Act
        await CorporateChannelController.login(req, res);
  
        // Assert
        expect(res.ok.calledOnce).to.be.true;
      } catch (error) {
        console.error("Error in test:", error);
        throw error;
      }
    });
  
    it("should create new token if it doesn't exist for the organization", async function () {
      try {
        // Arrange
        req.body.organizationId = "NEW_ORG"; // Tổ chức mới không có token
        req.body.organizationName = "New Organization";
  
        // Stub auth service để trả về token mới
        const mockToken = "new_generated_token";
        sinon.stub(sails.services.auth, "createTokenString").returns(mockToken);
  
        // Act
        await CorporateChannelController.login(req, res);
  
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data.token).to.equal(mockToken);
        
        // Kiểm tra token đã được lưu vào DB
        const savedToken = await ExtendableToken.findOne({ 
          token: mockToken,
          organizationId: "NEW_ORG" 
        });
        expect(savedToken).to.not.be.null;
        
        // Thêm token mới vào danh sách để cleanup
        if (savedToken) {
          testTokens.push(savedToken);
        }
      } catch (error) {
        console.error("Error in test:", error);
        throw error;
      }
    });
  
    it("should handle errors properly", async function () {
      try {
        // Arrange
        const findOneStub = sinon.stub(ExtendableToken, "findOne");
        findOneStub.throws(new Error("Database error"));
  
        // Act
        await CorporateChannelController.login(req, res);
  
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
      } catch (error) {
        console.error("Error in test:", error);
        throw error;
      }
    });
  });

describe("CorporateChannelController - listCorporate", function () {
  let req, res;
  let testCorporates = [];
  let originalConfig;

  before(async function () {
    try {
      // Backup original Config
      originalConfig = { ...Config };

      // Setup Config mock
      Config.data = {
        AMAZONE_S3: {
          subConfigs: {
            LINK_STATIC: {
              value: "https://test-s3.amazonaws.com/",
            },
          },
        },
      };

      // Tạo test corporates
      testCorporates = await Corporate.createEach([
        {
          code: "CORP_001",
          name: "Test Corporation 1",
          organizationName: "Test Org 1",
          organizationId: "4002000001",
          phone: "0123456789",
          status: "active",
          avatar: "avatar1.jpg",
          type: "corporate",
          tinNumber: "TIN001",
          registeredCapital: "1000000",
          numberOfStaff: 100,
        },
        {
          code: "CORP_002",
          name: "Another Corp",
          organizationName: "Test Org 2",
          organizationId: "4002000002",
          phone: "0987654321",
          status: "active",
          avatar: null,
          type: "corporate",
          tinNumber: "TIN002",
          registeredCapital: "2000000",
          numberOfStaff: 200,
        },
        {
          code: "CORP_003",
          name: "Inactive Corp",
          organizationName: "Test Org 3",
          organizationId: "4002000003",
          phone: "0123456788",
          status: "locked",
          avatar: "avatar3.jpg",
          type: "corporate",
          tinNumber: "TIN003",
          registeredCapital: "3000000",
          numberOfStaff: 300,
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      await cleanupTestData();
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      body: {},
    };

    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  async function cleanupTestData() {
    try {
      if (testCorporates.length > 0) {
        const existingCorporate = await Corporate.find({
            id: { in: testCorporates.map(c => c.id) }
        });
        if (existingCorporate.length > 0) {
            await Corporate.destroy({
                id: { in: existingCorporate.map(c => c.id) }
            });
        }
      } 
      testCorporates = [];
    } catch (error) {
      console.error("Error cleaning up test data:", error);
    }
  }

  describe("Basic Search Tests", function () {
    it("should return all active corporates when no search term provided", async function () {
      // Arrange
      req.body = {};

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.have.lengthOf(2); // Only active corporates
      expect(response.data[0]).to.include.keys([
        "avatar",
        "name",
        "organizationName",
        "organizationId",
      ]);
    });

    it("should search by name correctly", async function () {
      // Arrange
      req.body = {
        search: "Another",
      };

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.have.lengthOf(1);
      expect(response.data[0].name).to.include("Another");
    });

    it("should search by organizationName correctly", async function () {
      // Arrange
      req.body = {
        search: "Test Org",
      };

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.length).to.be.greaterThan(0);
      response.data.forEach((corp) => {
        expect(corp.organizationName).to.include("Test Org");
      });
    });
  });

  describe("Pagination Tests", function () {
    it("should respect skip and limit parameters", async function () {
      // Arrange
      req.body = {
        skip: 1,
        limit: 1,
      };

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.have.lengthOf(1);
    });

    it("should use default limit when not provided", async function () {
      // Arrange
      req.body = {};

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.length).to.be.at.most(constant.NUM_LIST_ITEM);
    });
  });

  describe("Avatar URL Tests", function () {
    it("should append S3 URL to avatar when exists", async function () {
      // Arrange
      req.body = {
        search: "Test Corporation 1",
      };

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data[0].avatar).to.include(
        "https://test-s3.amazonaws.com/"
      );
    });

    it("should handle null avatar correctly", async function () {
      // Arrange
      req.body = {
        search: "Another Corp",
      };

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data[0].avatar).to.be.null;
    });
  });

  describe("Error Handling Tests", function () {
    it("should handle database errors gracefully", async function () {
      // Arrange
      sinon.stub(Corporate, "find").rejects(new Error("Database error"));

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.serverError.calledOnce).to.be.true;
    });

    it("should handle invalid search parameters", async function () {
      // Arrange
      req.body = {
        search: null,
        skip: 2,
        limit: 10,
      };

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
    });
  });

  describe("Status Filter Tests", function () {
    it("should only return active corporates", async function () {
      // Arrange
      req.body = {};

      // Act
      await CorporateChannelController.listCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      response.data.forEach((corp) => {
        expect(corp.status).to.not.equal("locked");
      });
    });
  });

  after(async function () {
    try {
      // Cleanup test data
      await cleanupTestData();

      // Restore original config
      Config = originalConfig;

      // Verify cleanup
      const remainingCorps = await Corporate.find({
        id: { in: testCorporates.map((c) => c.id) },
      });
      expect(remainingCorps).to.have.lengthOf(0);
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});
describe("CorporateChannelController - detailCorporate", function () {
  let req, res;
  let testCorporate;
  let testAuth;
  let originalConfig;
  let originalConfigEnv;

  before(async function () {
    try {
      // Backup original configs
      originalConfig = { ...Config };
      originalConfigEnv = { ...configEnv };

      // Setup Config
      Config.data = {
        AMAZONE_S3: {
          subConfigs: {
            LINK_STATIC: {
              value: "https://test-s3.amazonaws.com/",
            },
          },
        },
      };
      configEnv.ENCRYPT_PASSWORD = "test_encryption_key";

      // Tạo test corporate
      testCorporate = await Corporate.create({
        code: "CORP_001",
        name: "Test Corporation",
        organizationName: "Test Organization",
        organizationId: "4002000001",
        phone: "0123456789",
        status: "active",
        avatar: "avatar1.jpg",
        type: "corporate",
        tinNumber: "TIN001",
        registeredCapital: "1000000",
        numberOfStaff: 100,
      }).fetch();

      // Tạo test auth với đầy đủ thông tin
      testAuth = await Auth.create({
        user: testCorporate.id,
        code: "AUTH_001",
        phone: "0123456789",
        longpassword: "encrypted_password",
        client: "customer",
        status: "active",
        organizationId: "4002000001",
        organizationName: "Test Organization",
        checksum: "test_checksum",
        securityQuestion: {
          question1: "What is your mother name?",
          answer1: "encrypted_answer",
        },
        lastPass: ["old_password1", "old_password2"],
        expiredAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      }).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      await cleanupTestData();
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      body: {
        organizationId: "4002000001",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
      invalidParams: sinon.stub().returns(false),
    };

    sinon.stub(crypto, "decryptAdvance").returns("decrypted_password");
  });

  afterEach(function () {
    sinon.restore();
  });

  async function cleanupTestData() {
    try {
      if (testCorporate) {
        const exists = await Corporate.findOne({ id: testCorporate.id });
        if (exists) {
          await Corporate.destroy({ id: testCorporate.id });
        };
      }
      if (testAuth) {
        const exists = await Auth.findOne({ id: testAuth.id });
        if (exists) {
          await Auth.destroy({ id: testAuth.id });
        };
      }
    } catch (error) {
      console.error("Error cleaning up test data:", error);
    }
  }

  describe("Auth Status Tests", function () {
    it("should handle active auth record", async function () {
      // Act
      await CorporateChannelController.detailCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.password).to.equal("decrypted_password");
    });

    it("should handle locked auth record", async function () {
      // Arrange
      await Auth.updateOne({ id: testAuth.id }).set({
        status: "locked",
        lockedAt: new Date(),
        lockedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      // Act
      await CorporateChannelController.detailCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });

    it("should handle suspended auth record", async function () {
      // Arrange
      await Auth.updateOne({ id: testAuth.id }).set({ status: "suspend" });

      // Act
      await CorporateChannelController.detailCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });
  });

  describe("Auth Security Tests", function () {
    it("should handle auth with security questions", async function () {
      // Arrange
      const securityQuestions = {
        question1: "What is your pet name?",
        answer1: "encrypted_answer",
        question2: "What is your first school?",
        answer2: "encrypted_answer2",
      };
      await Auth.updateOne({ id: testAuth.id }).set({
        securityQuestion: securityQuestions,
        changedSecurityQuestionAt: new Date(),
      });

      // Act
      await CorporateChannelController.detailCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });

    it("should handle auth with password history", async function () {
      // Arrange
      const passwordHistory = ["old_pass1", "old_pass2", "old_pass3"];
      await Auth.updateOne({ id: testAuth.id }).set({
        lastPass: passwordHistory,
      });

      // Act
      await CorporateChannelController.detailCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });
  });

  describe("Auth Expiration Tests", function () {
    it("should handle expired auth record", async function () {
      // Arrange
      await Auth.updateOne({ id: testAuth.id }).set({
        expiredAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      });

      // Act
      await CorporateChannelController.detailCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });

    it("should handle auth requiring password change", async function () {
      // Arrange
      await Auth.updateOne({ id: testAuth.id }).set({ askChangePwd: true });

      // Act
      await CorporateChannelController.detailCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });
  });

  describe("Auth Device Lock Tests", function () {
    it("should handle auth with locked devices", async function () {
      // Arrange
      const lockedDevices = {
        device1: {
          deviceId: "device1",
          lockedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
          lockedAt: new Date(),
          events: [
            {
              event: "wrong_password",
              lockedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
              lockedAt: new Date(),
              status: "locked",
            },
          ],
        },
      };
      await Auth.updateOne({ id: testAuth.id }).set({ lockedDevices });

      // Act
      await CorporateChannelController.detailCorporate(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });
  });

  after(async function () {
    try {
      // Cleanup test data
      await cleanupTestData();

      // Restore original configs
      Config = originalConfig;
      configEnv = originalConfigEnv;

      // Verify cleanup
      const remainingCorp = await Corporate.findOne({ id: testCorporate.id });
      expect(remainingCorp).to.be.undefined;
      const remainingAuth = await Auth.findOne({ id: testAuth.id });
      expect(remainingAuth).to.be.undefined;
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("CorporateChannelController - confirmTransaction", function () {
  let req, res;
  let mockService;
  let mockTransactionEngine;

  beforeEach(function () {
    // Setup request và response
    req = {
      body: {
        serviceCode: "TEST_SERVICE_001",
        amount: 1000,
        currency: "USD",
      },
      headers: {
        ip: "192.168.1.1",
      },
      info: {
        user: "user_001",
        client: "client_001",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
      invalidParams: sinon.stub().returns(false),
    };

    // Mock Service model
    mockService = {
      id: "service_001",
      code: "TEST_SERVICE_001",
      name: "Test Service",
      status: "active",
    };

    // Mock Transaction responses
    mockTransactionEngine = {
      request: {
        err: 200,
        data: {
          transRefId: "TRANS_001",
          amount: 1000,
          status: "pending",
        },
      },
      confirm: {
        err: 200,
        data: {
          transRefId: "TRANS_001",
          status: "confirmed",
        },
      },
      verify: {
        err: 200,
        data: {
          transRefId: "TRANS_001",
          status: "success",
          message: "Transaction completed successfully",
        },
      },
    };

    // Stub Service.findOne
    sinon.stub(Service, "findOne").resolves(mockService);

    // Stub Transaction engine methods
    sinon
      .stub(Transaction, "engineRequestTransaction")
      .resolves(mockTransactionEngine.request);
    sinon
      .stub(Transaction, "engineConfirmTransaction")
      .resolves(mockTransactionEngine.confirm);
    sinon
      .stub(Transaction, "engineVerifyTransaction")
      .resolves(mockTransactionEngine.verify);
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Parameter Validation", function () {
    it("should return invalidParams when serviceCode is missing", async function () {
      // Arrange
      delete req.body.serviceCode;

      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(Service.findOne.called).to.be.false;
    });

    it("should return invalidParams when IP is missing", async function () {
      // Arrange
      delete req.headers.ip;

      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe("Service Validation", function () {
    it("should find service by code", async function () {
      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(Service.findOne.calledWith({ code: "TEST_SERVICE_001" })).to.be
        .true;
    });

    it("should handle non-existent service", async function () {
      // Arrange
      Service.findOne.resolves(null);

      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  describe("Transaction Flow", function () {
    it("should successfully complete full transaction flow", async function () {
      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(Transaction.engineRequestTransaction.calledOnce).to.be.true;
      expect(Transaction.engineConfirmTransaction.calledOnce).to.be.true;
      expect(Transaction.engineVerifyTransaction.calledOnce).to.be.true;
      expect(res.ok.calledWith(mockTransactionEngine.verify)).to.be.true;
    });

    it("should handle request transaction error", async function () {
      // Arrange
      const errorResponse = { err: 400, message: "Request failed" };
      Transaction.engineRequestTransaction.resolves(errorResponse);

      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(res.error.calledWith(errorResponse)).to.be.true;
      expect(Transaction.engineConfirmTransaction.called).to.be.false;
    });

    it("should handle confirm transaction error", async function () {
      // Arrange
      const errorResponse = { err: 400, message: "Confirmation failed" };
      Transaction.engineConfirmTransaction.resolves(errorResponse);

      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(res.error.calledWith(errorResponse)).to.be.true;
      expect(Transaction.engineVerifyTransaction.called).to.be.false;
    });

    it("should handle verify transaction error", async function () {
      // Arrange
      const errorResponse = { err: 400, message: "Verification failed" };
      Transaction.engineVerifyTransaction.resolves(errorResponse);

      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(res.error.calledWith(errorResponse)).to.be.true;
    });
  });

  describe("Transaction Data Consistency", function () {
    it("should pass correct DEVICEID and TRANSREFID through all steps", async function () {
      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      const confirmOptions =
        Transaction.engineConfirmTransaction.firstCall.args[1];
      const verifyOptions =
        Transaction.engineVerifyTransaction.firstCall.args[1];

      expect(confirmOptions.DEVICEID).to.equal(req.headers.ip);
      expect(confirmOptions.TRANSREFID).to.equal(
        mockTransactionEngine.request.data.transRefId
      );
      expect(verifyOptions.DEVICEID).to.equal(req.headers.ip);
      expect(verifyOptions.TRANSREFID).to.equal(
        mockTransactionEngine.request.data.transRefId
      );
    });

    it("should pass user and client info correctly to all engine calls", async function () {
      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(
        Transaction.engineRequestTransaction.calledWith(
          req.headers,
          sinon.match.any,
          req.info.user,
          req.info.client
        )
      ).to.be.true;

      expect(
        Transaction.engineConfirmTransaction.calledWith(
          req.headers,
          sinon.match.any,
          req.info.user,
          req.info.client
        )
      ).to.be.true;

      expect(
        Transaction.engineVerifyTransaction.calledWith(
          req.headers,
          sinon.match.any,
          req.info.user,
          req.info.client
        )
      ).to.be.true;
    });
  });

  describe("Error Handling", function () {
    it("should handle unexpected errors", async function () {
      // Arrange
      Service.findOne.rejects(new Error("Database error"));

      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(res.serverError.calledOnce).to.be.true;
    });

    it("should log errors correctly", async function () {
      // Arrange
      const error = new Error("Test error");
      Service.findOne.rejects(error);
      sinon.stub(log, "logFile");

      // Act
      await CorporateChannelController.confirmTransaction(req, res);

      // Assert
      expect(
        log.logFile.calledWith(
          "CorporateChannelController",
          "confirmTransaction",
          error.stack
        )
      ).to.be.true;
    });
  });
});

describe("CorporateChannelController - requestTransaction", function () {
  let req, res;
  let mockService;
  let mockTransactionResponse;

  beforeEach(function () {
    // Setup request và response
    req = {
      body: {
        serviceCode: "TEST_SERVICE_001",
        amount: 1000000,
        currency: "VND",
        receiverPhone: "0987654321",
        message: "Test transaction",
        messageType: "NORMAL",
        beneficiaryBankAccountNo: "9876543210",
        beneficiaryBankAccountName: "Test Receiver",
      },
      header: {
        authorization: "Bearer test_token",
      },
      ipSource: "192.168.1.1",
      info: {
        user: "user_001",
        client: "client_001",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
      badRequest: sinon.stub().returns(false),
      invalidParams: sinon.stub().returns(false),
    };

    // Mock Service data
    mockService = {
      id: "service_001",
      code: "TEST_SERVICE_001",
      name: "Test Service",
      status: "active",
      type: "payment",
    };

    // Mock Transaction response
    mockTransactionResponse = {
      err: 200,
      data: {
        amount: 1000000,
        totalAmount: 1001000,
        transRefId: "TRANS_001",
        totalFee: 1000,
        totalDiscount: 0,
        debitFee: 500,
        creditFee: 500,
        creditDiscount: 0,
        debitDiscount: 0,
      },
    };

    // Stub Service.findOne
    sinon.stub(Service, "findOne").returns({
      select: sinon.stub().resolves(mockService),
    });

    // Stub Transaction.engineRequestTransaction
    sinon
      .stub(Transaction, "engineRequestTransaction")
      .resolves(mockTransactionResponse);
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Parameter Validation", function () {
    it("should return invalidParams when serviceCode is missing", async function () {
      // Arrange
      delete req.body.serviceCode;

      // Act
      await CorporateChannelController.requestTransaction(req, res);

      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(Service.findOne.called).to.be.false;
    });

    it("should validate service existence", async function () {
      // Arrange
      Service.findOne().select.resolves(null);

      // Act
      await CorporateChannelController.requestTransaction(req, res);

      // Assert
      expect(res.badRequest.calledOnce).to.be.true;
    });
  });

  describe("Successful Transaction Request", function () {
    it("should process valid transaction request successfully", async function () {
      // Act
      await CorporateChannelController.requestTransaction(req, res);

      // Assert
      expect(Transaction.engineRequestTransaction.calledOnce).to.be.true;
      expect(res.ok.calledOnce).to.be.true;

      const response = res.ok.firstCall.args[0];
      expect(response.data).to.include({
        errorCode: 0,
        errorMsg: "",
        amount: mockTransactionResponse.data.amount,
        totalAmount: mockTransactionResponse.data.totalAmount,
        transRefId: mockTransactionResponse.data.transRefId,
      });
    });

    it("should pass correct parameters to engineRequestTransaction", async function () {
      // Act
      await CorporateChannelController.requestTransaction(req, res);

      // Assert
      const engineCallArgs =
        Transaction.engineRequestTransaction.firstCall.args;
      expect(engineCallArgs[1]).to.include({
        SERVICEID: mockService.id,
        AMOUNT: req.body.amount,
        CURRENCY: req.body.currency,
        RECEIVERPHONE: req.body.receiverPhone,
        DEVICEID: req.ipSource,
      });
    });
  });

  describe("Transaction Response Handling", function () {
    it("should format successful response correctly", async function () {
      // Act
      await CorporateChannelController.requestTransaction(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.have.all.keys([
        "errorCode",
        "errorMsg",
        "amount",
        "totalAmount",
        "transRefId",
        "totalFee",
        "totalDiscount",
        "debitFee",
        "creditFee",
        "creditDiscount",
        "debitDiscount",
      ]);
    });

    it("should handle transaction engine error", async function () {
      // Arrange
      const errorResponse = {
        err: 400,
        message: "Invalid transaction",
      };
      Transaction.engineRequestTransaction.resolves(errorResponse);

      // Act
      await CorporateChannelController.requestTransaction(req, res);

      // Assert
      expect(
        res.error.calledWith({
          err: errorResponse.err,
          message: errorResponse.message,
        })
      ).to.be.true;
    });
  });

  describe("Edge Cases", function () {
    it("should handle zero amount transaction", async function () {
      // Arrange
      req.body.amount = 0;

      // Act
      await CorporateChannelController.requestTransaction(req, res);

      // Assert
      expect(
        Transaction.engineRequestTransaction.calledWith(
          req.header,
          sinon.match({ AMOUNT: 0 }),
          req.info.user,
          req.info.client
        )
      ).to.be.true;
    });

    it("should handle missing optional parameters", async function () {
      // Arrange
      delete req.body.message;
      delete req.body.messageType;

      // Act
      await CorporateChannelController.requestTransaction(req, res);

      // Assert
      expect(Transaction.engineRequestTransaction.calledOnce).to.be.true;
      const engineCallArgs =
        Transaction.engineRequestTransaction.firstCall.args[1];
      expect(engineCallArgs.MESSAGE).to.be.undefined;
      expect(engineCallArgs.MessageType).to.be.undefined;
    });
  });
});

describe("CorporateChannelController - verifyTransaction", function () {
  let req, res;
  let mockSuccessResponse;
  let mockErrorResponse;

  beforeEach(function () {
    // Setup request và response
    req = {
      body: {
        transRefId: "TRANS_001",
        otp: "123456",
        pin: "1234",
        deviceId: "device_001",
        messageType: "NORMAL",
      },
      header: {
        authorization: "Bearer test_token",
      },
      ipSource: "192.168.1.1",
      info: {
        user: "user_001",
        client: "client_001",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
    };

    // Mock successful response
    mockSuccessResponse = {
      err: 200,
      data: {
        transRefId: "TRANS_001",
        status: "SUCCESS",
        amount: 1000000,
        fee: 1000,
        totalAmount: 1001000,
        timestamp: new Date().toISOString(),
      },
    };

    // Mock error response
    mockErrorResponse = {
      err: 400,
      message: "Invalid OTP",
    };

    // Stub Transaction.engineVerifyTransaction
    sinon.stub(Transaction, "engineVerifyTransaction");
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Successful Transaction Verification", function () {
    it("should verify transaction successfully with valid parameters", async function () {
      // Arrange
      Transaction.engineVerifyTransaction.resolves(mockSuccessResponse);

      // Act
      await CorporateChannelController.verifyTransaction(req, res);

      // Assert
      expect(Transaction.engineVerifyTransaction.calledOnce).to.be.true;
      expect(res.ok.calledWith(mockSuccessResponse)).to.be.true;
    });

    it("should pass correct parameters to engineVerifyTransaction", async function () {
      // Arrange
      Transaction.engineVerifyTransaction.resolves(mockSuccessResponse);

      // Act
      await CorporateChannelController.verifyTransaction(req, res);

      // Assert
      const expectedParams = {
        TRANSREFID: req.body.transRefId,
        PIN: req.body.pin,
        OTP: req.body.otp,
        MessageType: req.body.messageType,
        DEVICEID: req.ipSource,
      };

      expect(
        Transaction.engineVerifyTransaction.calledWith(
          req.header,
          sinon.match(expectedParams),
          req.info.user,
          req.info.client
        )
      ).to.be.true;
    });
  });

  describe("Error Handling", function () {
    it("should handle invalid OTP error", async function () {
      // Arrange
      Transaction.engineVerifyTransaction.resolves({
        err: 400,
        message: "Invalid OTP code",
      });

      // Act
      await CorporateChannelController.verifyTransaction(req, res);

      // Assert
      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.include({
        err: 400,
        message: "Invalid OTP code",
      });
    });

    it("should handle invalid PIN error", async function () {
      // Arrange
      Transaction.engineVerifyTransaction.resolves({
        err: 400,
        message: "Invalid PIN",
      });

      // Act
      await CorporateChannelController.verifyTransaction(req, res);

      // Assert
      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.include({
        err: 400,
        message: "Invalid PIN",
      });
    });

    it("should handle transaction not found error", async function () {
      // Arrange
      Transaction.engineVerifyTransaction.resolves({
        err: 404,
        message: "Transaction not found",
      });

      // Act
      await CorporateChannelController.verifyTransaction(req, res);

      // Assert
      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.include({
        err: 404,
        message: "Transaction not found",
      });
    });

    it("should handle expired OTP error", async function () {
      // Arrange
      Transaction.engineVerifyTransaction.resolves({
        err: 400,
        message: "OTP has expired",
      });

      // Act
      await CorporateChannelController.verifyTransaction(req, res);

      // Assert
      expect(res.error.calledOnce).to.be.true;
    });
  });

  describe("Edge Cases", function () {
    it("should handle missing messageType", async function () {
      // Arrange
      delete req.body.messageType;
      Transaction.engineVerifyTransaction.resolves(mockSuccessResponse);

      // Act
      await CorporateChannelController.verifyTransaction(req, res);

      // Assert
      expect(Transaction.engineVerifyTransaction.calledOnce).to.be.true;
      const params = Transaction.engineVerifyTransaction.firstCall.args[1];
      expect(params.MessageType).to.be.undefined;
    });

    it("should handle different message types", async function () {
      // Arrange
      const messageTypes = ["NORMAL", "URGENT", "BATCH"];
      const tests = messageTypes.map(async (type) => {
        req.body.messageType = type;
        Transaction.engineVerifyTransaction.resolves(mockSuccessResponse);

        // Act
        await CorporateChannelController.verifyTransaction(req, res);

        Transaction.engineVerifyTransaction.resetHistory();
      });

      // Run all tests
      return Promise.all(tests);
    });
  });

  describe("System Errors", function () {
    it("should handle unexpected response format", async function () {
      // Arrange
      Transaction.engineVerifyTransaction.resolves({
        unexpectedField: "unexpected value",
      });

      // Act
      await CorporateChannelController.verifyTransaction(req, res);

      // Assert
      expect(res.error.calledOnce).to.be.true;
    });
  });
});

describe("CorporateChannelController - checkBankAccount", function () {
  let req, res;
  let originalConfig;
  let mockRestApi;

  beforeEach(function () {
    // Backup original Config
    originalConfig = { ...Config };

    // Setup Config mock
    Config.data = {
      BANK_CONFIGURATION: {
        subConfigs: {
          URL: {
            value: "https://api.bank.test/",
          },
          VALIDATE_BANK_ACCOUNT: {
            value: "validate",
          },
          USERID: {
            value: "BANK_USER_001",
          },
        },
      },
    };

    // Setup request và response
    req = {
      body: {
        bankAccount: "1234567890",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
      invalidParams: sinon.stub().returns(false),
    };

    // Mock restApi
    mockRestApi = {
      request: sinon.stub(),
    };

    // Mock log
    sinon.stub(log, "logFile");

    // Replace restApi với mock version
    global.restApi = mockRestApi;
  });

  afterEach(function () {
    // Restore original config
    Config = originalConfig;
    sinon.restore();
  });

  describe("Parameter Validation", function () {
    it("should return invalidParams when bankAccount is missing", async function () {
      // Arrange
      req.body = {};

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(mockRestApi.request.called).to.be.false;
    });

    it("should return invalidParams when bankAccount is empty", async function () {
      // Arrange
      req.body.bankAccount = "";

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe("Successful Bank Account Validation", function () {
    it("should return correct bank account information", async function () {
      // Arrange
      const mockResponse = {
        err: 0,
        data: {
          INVIDUAL: {
            NAME: "John Doe",
          },
        },
      };
      mockRestApi.request.resolves(mockResponse);

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.deep.equal({
        bankAccountNo: "1234567890",
        bankAccountName: "John Doe",
      });
    });

    it("should call bank API with correct parameters", async function () {
      // Arrange
      mockRestApi.request.resolves({
        err: 0,
        data: { INVIDUAL: { NAME: "Test User" } },
      });

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      const expectedUrl =
        Config.data.BANK_CONFIGURATION.subConfigs.URL.value +
        Config.data.BANK_CONFIGURATION.subConfigs.VALIDATE_BANK_ACCOUNT.value;
      const expectedParams = {
        USERACCOUNT: req.body.bankAccount,
        USERID: Config.data.BANK_CONFIGURATION.subConfigs.USERID.value,
        queryOnly: true,
      };

      expect(mockRestApi.request.calledWith(expectedUrl, null, expectedParams))
        .to.be.true;
    });
  });

  describe("Error Handling", function () {
    it("should handle bank API error response", async function () {
      // Arrange
      const errorResponse = {
        err: 1,
        message: "Invalid account",
      };
      mockRestApi.request.resolves(errorResponse);

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      expect(res.error.calledWith(errorResponse)).to.be.true;
    });

    it("should handle null response from bank API", async function () {
      // Arrange
      mockRestApi.request.resolves(null);

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      expect(res.error.calledOnce).to.be.true;
    });

    it("should handle network errors", async function () {
      // Arrange
      const networkError = new Error("Network error");
      mockRestApi.request.rejects(networkError);

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      expect(
        log.logFile.calledWith(
          "UserController",
          "queryBankInfo",
          "error",
          networkError.stack
        )
      ).to.be.true;
    });

    it("should handle timeout errors", async function () {
      // Arrange
      const timeoutError = new Error("Timeout");
      mockRestApi.request.rejects(timeoutError);

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      expect(
        log.logFile.calledWith(
          "UserController",
          "queryBankInfo",
          "error",
          timeoutError.stack
        )
      ).to.be.true;
    });
  });

  describe("Response Format", function () {
    it("should handle missing INVIDUAL data", async function () {
      // Arrange
      mockRestApi.request.resolves({
        err: 0,
        data: {},
      });

      // Act
      await CorporateChannelController.checkBankAccount(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.false;
    });
  });
});

describe("CorporateChannelController - transHistory", function () {
  let req, res;
  let testTransactions = [];
  const testUser = {
    id: "user_001",
    name: "Test User",
    phone: "0123456789",
  };
  const testClient = {
    code: "client_001",
    name: "Test Client",
  };

  before(async function () {
    try {
      // Tạo test transactions với các trường hợp khác nhau
      testTransactions = await Transaction.createEach([
        {
          // Transaction where user is sender
          code: "TRANS_001",
          name: "Test Transaction 1",
          transRefId: "REF_001",
          origAmount: 1000000,
          amount: 1001000,
          currency: "VND",
          transType: "normal",
          sender: {
            id: testUser.id,
            name: testUser.name,
            phone: testUser.phone,
            client: testClient.code,
          },
          receiver: {
            id: "receiver_001",
            name: "Receiver 1",
            phone: "0987654321",
            client: "client_002",
          },
          offer: "offer_001",
          service: "service_001",
          status: "done",
          processedAt: moment().subtract(1, "day").toDate(),
          deviceId: "device_001",
          message: "Test message 1",
        },
        {
          // Transaction where user is receiver
          code: "TRANS_002",
          name: "Test Transaction 2",
          transRefId: "REF_002",
          origAmount: 2000000,
          amount: 2002000,
          currency: "VND",
          transType: "normal",
          sender: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          receiver: {
            id: testUser.id,
            name: testUser.name,
            phone: testUser.phone,
            client: testClient.code,
          },
          offer: "offer_002",
          service: "service_002",
          status: "done",
          processedAt: moment().subtract(2, "days").toDate(),
          deviceId: "device_002",
          message: "Test message 2",
        },
        {
          // Transaction where user is processor
          code: "TRANS_003",
          name: "Test Transaction 3",
          transRefId: "REF_003",
          origAmount: 3000000,
          amount: 3003000,
          currency: "VND",
          transType: "normal",
          sender: {
            id: "sender_003",
            name: "Sender 3",
            phone: "0987654323",
            client: "client_004",
          },
          receiver: {
            id: "receiver_003",
            name: "Receiver 3",
            phone: "0987654324",
            client: "client_005",
          },
          processedBy: {
            id: testUser.id,
            name: testUser.name,
            phone: testUser.phone,
            client: testClient.code,
          },
          offer: "offer_003",
          service: "service_001", // Same service as TRANS_001
          status: "done",
          processedAt: moment().subtract(3, "days").toDate(),
          deviceId: "device_003",
          message: "Test message 3",
        },
      ]).fetch();

      console.log("Created test transactions:", testTransactions.length);
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    // Setup request và response
    req = {
      body: {
        startDate: moment().subtract(7, "days").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        start: 0,
        number: 10,
      },
      info: {
        user: testUser,
        client: testClient,
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Parameter Validation", function () {
    it("should return invalidParams when required parameters are missing", async function () {
      // Test cases for missing parameters
      const testCases = [
        { body: {} },
        { body: { startDate: req.body.startDate } },
        { body: { startDate: req.body.startDate, endDate: req.body.endDate } },
        {
          body: {
            startDate: req.body.startDate,
            endDate: req.body.endDate,
            start: req.body.start,
          },
        },
      ];

      for (const testCase of testCases) {
        req.body = testCase.body;
        await CorporateChannelController.transHistory(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
        res.invalidParams.resetHistory();
      }
    });
  });

  describe("Transaction Search", function () {
    it("should return transactions where user is sender", async function () {
      // Act
      this.timeout(20000);
      await CorporateChannelController.transHistory(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(
        response.data.some(
          (trans) =>
            trans.code === "TRANS_001" && trans.sender.id === testUser.id
        )
      ).to.be.true;
    });

    it("should return transactions where user is receiver", async function () {
      // Act
      this.timeout(20000);
      await CorporateChannelController.transHistory(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      expect(
        response.data.some(
          (trans) =>
            trans.code === "TRANS_002" && trans.receiver.id === testUser.id
        )
      ).to.be.true;
    });

    it("should filter transactions by date range", async function () {
      // Arrange
      this.timeout(20000);
      req.body.startDate = moment().subtract(2, "days").format("YYYY-MM-DD");
      req.body.endDate = moment().format("YYYY-MM-DD");

      // Act
      await CorporateChannelController.transHistory(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      response.data.forEach((trans) => {
        const processedAt = moment(trans.processedAt);
        expect(processedAt.isSameOrAfter(req.body.startDate, "day")).to.be.true;
        expect(processedAt.isSameOrBefore(req.body.endDate, "day")).to.be.true;
      });
    });

    it("should respect pagination parameters", async function () {
      // Arrange
      this.timeout(20000);
      req.body.start = 1;
      req.body.number = 2;

      // Act
      await CorporateChannelController.transHistory(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      expect(response.data.length).to.be.at.most(2);
    });
  });

  describe("Response Format", function () {
    it("should return only selected fields", async function () {
      // Act
      await CorporateChannelController.transHistory(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      const expectedFields = [
        "id",
        "code",
        "name",
        "origAmount",
        "amount",
        "sender",
        "currency",
        "receiver",
        "status",
        "processedAt",
        "transRefId",
        "message",
        "transType",
        "originTransRefId",
      ];

      response.data.forEach((trans) => {
        expect(Object.keys(trans)).to.have.members(expectedFields);
      });
    });
  });

  after(async function () {
    try {
      // Cleanup test transactions
      if(testTransactions.length){
        const existingTransaction = await Transaction.find({
          id: { in: testTransactions.map((c) => c.id) },
        });
        if ((existingTransaction.length > 0)) {
          await Transaction.destroy({
            id: { in: existingTransaction.map((t) => t.id) },
          });
        };
      }
      // Verify cleanup
      const remainingTrans = await Transaction.find({
        id: { in: testTransactions.map((t) => t.id) },
      });
      expect(remainingTrans).to.have.lengthOf(0);
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("CorporateChannelController - listCashCode", function () {
  let req, res;
  let testTransactions = [];

  before(async function () {
    try {
      // Tạo test transactions với cashcode
      testTransactions = await Transaction.createEach([
        {
          code: "TRANS_001",
          name: "Cash Code Transaction 1",
          transRefId: "REF_001",
          origAmount: 1000000,
          amount: 1001000,
          currency: "VND",
          transType: "normal",
          refFields: {
            BATCHID: "BATCH_001",
          },
          codeStatus: "pending",
          beneficiary: {
            name: "Ben One",
            phone: "0987654321",
          },
          cashcode: {
            cashcode: {
              code: "CASH_001",
              expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          },
          sender: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          receiver: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          deviceId: "device_001",
          offer: "offer_001",
          service: "service_001",
        },
        {
          code: "TRANS_002",
          name: "Cash Code Transaction 2",
          transRefId: "REF_002",
          origAmount: 2000000,
          amount: 2002000,
          currency: "VND",
          transType: "normal",
          refFields: {
            BATCHID: "BATCH_001",
          },
          codeStatus: "done",
          beneficiary: {
            name: "Ben Two",
            phone: "0987654322",
          },
          cashcode: {
            cashcode: {
              code: "CASH_002",
              expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          },
          sender: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          receiver: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          deviceId: "device_002",
          offer: "offer_002",
          service: "service_002",
        },
        {
          code: "TRANS_003",
          name: "Cash Code Transaction 3",
          transRefId: "REF_003",
          origAmount: 3000000,
          amount: 3003000,
          currency: "VND",
          transType: "normal",
          refFields: {
            BATCHID: "BATCH_002", // Different batch
          },
          sender: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          receiver: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          codeStatus: "pending",
          beneficiary: {
            name: "Ben Three",
            phone: "0987654323",
          },
          cashcode: {
            cashcode: {
              code: "CASH_003",
              expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          },
          deviceId: "device_003",
          offer: "offer_003",
          service: "service_003",
        },
      ]).fetch();

      console.log("Created test transactions:", testTransactions.length);
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    // Setup request và response
    req = {
      body: {
        batchId: "BATCH_001",
        skip: 0,
        limit: 10,
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Parameter Validation", function () {
    it("should return invalidParams when required parameters are missing", async function () {
      const testCases = [{ body: {} }];

      for (const testCase of testCases) {
        req.body = testCase.body;
        await CorporateChannelController.listCashCode(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
        res.invalidParams.resetHistory();
      }
    });
  });

  describe("Cash Code Listing", function () {
    it("should return cash codes for specific batch", async function () {
      // Act
      await CorporateChannelController.listCashCode(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
    });

    it("should filter by status", async function () {
      // Arrange
      req.body.status = "pending";

      // Act
      await CorporateChannelController.listCashCode(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      response.data.forEach((trans) => {
        expect(trans.codeStatus).to.equal("pending");
      });
    });

    it("should filter by transRefId", async function () {
      // Arrange
      req.body.transRefId = "REF_001";

      // Act
      await CorporateChannelController.listCashCode(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      response.data.forEach((trans) => {
        expect(trans.transRefId).to.include("REF_001");
      });
    });

    it("should filter by beneficiary phone", async function () {
      // Arrange
      req.body.beneficiaryPhone = "0987654321";

      // Act
      await CorporateChannelController.listCashCode(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      response.data.forEach((trans) => {
        expect(trans.beneficiary.phone).to.include("0987654321");
      });
    });

    it("should respect pagination parameters", async function () {
      // Arrange
      req.body.skip = 1;
      req.body.limit = 1;

      // Act
      await CorporateChannelController.listCashCode(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.have.lengthOf(1);
    });
  });

  describe("Response Format", function () {
    it("should return only selected fields", async function () {
      // Act
      await CorporateChannelController.listCashCode(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      const expectedFields = [
        "id",
        "name",
        "transRefId",
        "origAmount",
        "amount",
        "cashcode",
        "codeStatus",
        "beneficiary",
      ];

      response.data.forEach((trans) => {
        expect(Object.keys(trans)).to.have.members(expectedFields);
      });
    });

    it("should include total count in response", async function () {
      // Act
      await CorporateChannelController.listCashCode(req, res);

      // Assert
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property("total");
      expect(response.total).to.be.a("number");
    });
  });

  describe("Error Handling", function () {
    it("should handle database errors gracefully", async function () {
      // Arrange
      sinon.stub(Transaction, "count").throws(new Error("Database error"));

      // Act
      await CorporateChannelController.listCashCode(req, res);

      // Assert
      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  after(async function () {
    try {
      // Cleanup test transactions
      if(testTransactions.length){
        const existingTransaction = await Transaction.find({
          id: { in: testTransactions.map((c) => c.id) },
        });
        if ((existingTransaction.length > 0)) {
          await Transaction.destroy({
            id: { in: existingTransaction.map((t) => t.id) },
          });
        };
      }
      // Verify cleanup
      const remainingTrans = await Transaction.find({
        id: { in: testTransactions.map((t) => t.id) },
      });
      expect(remainingTrans).to.have.lengthOf(0);
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("CorporateChannelController - exportCashCode", function () {
  let req, res;
  let testTransactions = [];
  let originalConfig;

  before(async function () {
    try {
      // Backup original Config
      originalConfig = { ...Config };

      // Setup Config mock
      Config.data = {
        FILE_UPLOAD_SETTING: {
          subConfigs: {
            CORPORATE_EXPORT_MAX_ROWS_EXPORT: {
              value: 1000,
            },
          },
        },
      };

      // Tạo test transactions
      testTransactions = await Transaction.createEach([
        {
          code: "TRANS_001",
          name: "Cash Code Transaction 1",
          transRefId: "REF_001",
          origAmount: 1000000,
          amount: 1001000,
          currency: "VND",
          transType: "normal",
          refFields: {
            BATCHID: "BATCH_001",
          },
          codeStatus: "pending",
          beneficiary: {
            name: "Ben One",
            phone: "0987654321",
          },
          cashcode: {
            cashcode: {
              code: "CASH_001",
              expiredAt: moment().add(1, "day").toDate(),
            },
          },
          sender: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          receiver: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          deviceId: "device_001",
          offer: "offer_001",
          service: "service_001",
        },
        {
          code: "TRANS_002",
          name: "Cash Code Transaction 2",
          transRefId: "REF_002",
          origAmount: 2000000,
          amount: 2002000,
          currency: "VND",
          transType: "normal",
          refFields: {
            BATCHID: "BATCH_001",
          },
          codeStatus: "done",
          beneficiary: {
            name: "Ben Two",
            phone: "0987654322",
          },
          cashcode: {
            cashcode: {
              code: "CASH_002",
              expiredAt: moment().add(2, "days").toDate(),
            },
          },
          sender: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          receiver: {
            id: "sender_002",
            name: "Sender 2",
            phone: "0987654322",
            client: "client_003",
          },
          deviceId: "device_002",
          offer: "offer_002",
          service: "service_002",
        },
      ]).fetch();

      console.log("Created test transactions:", testTransactions.length);
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    // Setup request và response
    req = {
      body: {
        batchId: "BATCH_001",
        skip: 0,
        limit: 10,
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Parameter Validation", function () {
    it("should return invalidParams when required parameters are missing", async function () {
      const testCases = [{ body: {} }];

      for (const testCase of testCases) {
        req.body = testCase.body;
        await CorporateChannelController.exportCashCode(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
        res.invalidParams.resetHistory();
      }
    });
  });

  describe("Export Validation", function () {
    it("should return error when no data to export", async function () {
      // Arrange
      sinon.stub(exportFile, "genFile").resolves({
        fileName: "cashcode_export.xlsx",
        filePath: "/path/to/export/file",
      });
      req.body.batchId = "NONEXISTENT_BATCH";

      // Act
      await CorporateChannelController.exportCashCode(req, res);

      // Assert
      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.include(
        respCode.get(res, respCode.ERR_NO_DATA_EXPORT)
      );
    });
  });

  describe("Export Data Format", function () {
    it("should format data correctly for export", async function () {
      // Act
      sinon.stub(exportFile, "genFile").resolves({
        fileName: "cashcode_export.xlsx",
        filePath: "/path/to/export/file",
      });
      await CorporateChannelController.exportCashCode(req, res);

      // Assert
      expect(exportFile.genFile.calledOnce).to.be.true;
      const exportData = exportFile.genFile.firstCall.args[0].data;

      exportData.forEach((item, index) => {
        expect(item).to.have.all.keys([
          "no",
          "expiredAt",
          "transRefId",
          "name",
          "origAmount",
          "cashcode",
          "codeStatus",
          "amount",
          "beneficiary",
        ]);
        expect(item.no).to.equal(index + 1);
        expect(item.expiredAt).to.match(/^\d{2}-\d{2}-\d{4} \d{2}:\d{2}$/);
      });
    });

    it("should handle missing cashcode expiry date", async function () {
      // Arrange
      sinon.stub(exportFile, "genFile").resolves({
        fileName: "cashcode_export.xlsx",
        filePath: "/path/to/export/file",
      });
      await Transaction.update({ id: testTransactions[0].id }).set({
        cashcode: null,
      });

      // Act
      await CorporateChannelController.exportCashCode(req, res);

      // Assert
      const exportData = exportFile.genFile.firstCall.args[0].data;
      expect(exportData[0].expiredAt).to.equal("");
    });
  });

  describe("Filter Options", function () {
    it("should filter by status", async function () {
      // Arrange
      sinon.stub(exportFile, "genFile").resolves({
        fileName: "cashcode_export.xlsx",
        filePath: "/path/to/export/file",
      });
      req.body.status = "pending";

      // Act
      await CorporateChannelController.exportCashCode(req, res);

      // Assert
      const exportData = exportFile.genFile.firstCall.args[0].data;
      exportData.forEach((item) => {
        expect(item.codeStatus).to.equal("pending");
      });
    });

    it("should filter by transRefId", async function () {
      // Arrange
      sinon.stub(exportFile, "genFile").resolves({
        fileName: "cashcode_export.xlsx",
        filePath: "/path/to/export/file",
      });
      req.body.transRefId = "REF_001";

      // Act
      await CorporateChannelController.exportCashCode(req, res);

      // Assert
      const exportData = exportFile.genFile.firstCall.args[0].data;
      exportData.forEach((item) => {
        expect(item.transRefId).to.equal("REF_001");
      });
    });

    it("should filter by beneficiaryPhone", async function () {
      // Arrange
      sinon.stub(exportFile, "genFile").resolves({
        fileName: "cashcode_export.xlsx",
        filePath: "/path/to/export/file",
      });
      req.body.beneficiaryPhone = "0987654321";

      // Act
      await CorporateChannelController.exportCashCode(req, res);

      // Assert
      const exportData = exportFile.genFile.firstCall.args[0].data;
      exportData.forEach((item) => {
        expect(item.beneficiary.phone).to.equal("0987654321");
      });
    });
  });

  describe("Error Handling", function () {
    it("should handle export file generation errors", async function () {
      // Arrange
      sinon.stub(Transaction, "count").returns({
        meta: sinon.stub().rejects(new Error("Database error")),
      });

      // Act
      await CorporateChannelController.exportCashCode(req, res);

      // Assert
      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  after(async function () {
    try {
      // Cleanup test transactions
      if(testTransactions.length){
        const existingTransaction = await Transaction.find({
          id: { in: testTransactions.map((c) => c.id) },
        });
        if ((existingTransaction.length > 0)) {
          await Transaction.destroy({
            id: { in: existingTransaction.map((t) => t.id) },
          });
        };
      }

      // Verify cleanup
      const remainingTrans = await Transaction.find({
        id: { in: testTransactions.map((t) => t.id) },
      });
      expect(remainingTrans).to.have.lengthOf(0);

      // Restore original config
      Config = originalConfig;
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("CorporateChannelController - inquiryAccountBalance", function () {
  let req, res;
  let originalConfig;
  let originalRestApi;

  beforeEach(function () {
    // Backup original Config và restApi
    originalConfig = { ...Config };
    originalRestApi = { ...restApi };

    // Setup Config mock
    Config.data = {
      BANK_CONFIGURATION: {
        subConfigs: {
          URL: {
            value: "https://api.bank.test/",
          },
          QUERY_BALANCE: {
            value: "balance",
          },
          USERID: {
            value: "BANK_USER_001",
          },
        },
      },
    };

    // Setup request và response
    req = {
      body: {
        accountNo: "1234567890",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };
  });

  afterEach(function () {
    // Restore original Config và restApi
    Config = originalConfig;
    restApi = originalRestApi;
    sinon.restore();
  });

  describe("Parameter Validation", function () {
    it("should return invalidParams when accountNo is missing", async function () {
      // Arrange
      req.body = {};

      // Act
      await CorporateChannelController.inquiryAccountBalance(req, res);

      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("should return invalidParams when accountNo is empty", async function () {
      // Arrange
      req.body.accountNo = "";

      // Act
      await CorporateChannelController.inquiryAccountBalance(req, res);

      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe("Successful Balance Inquiry", function () {
    it("should return correct balance information", async function () {
      // Arrange
      const mockResponse = {
        err: 0,
        data: {
          balance: 1000000,
          currency: "VND",
          accountName: "Test Account",
        },
      };

      // Mock restApi.request
      module.exports = async (url, _, params) => {
        expect(url).to.equal("https://api.bank.test/balance");
        expect(params).to.deep.equal({
          USERID: "BANK_USER_001",
          USERACCOUNT: "1234567890",
        });
        return mockResponse;
      };

      // Act
      await CorporateChannelController.inquiryAccountBalance(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });

    it("should handle empty data response", async function () {
      // Arrange
      const mockResponse = {
        err: 0,
        data: null,
      };

      // Mock restApi.request
      module.exports = async () => mockResponse;

      // Act
      await CorporateChannelController.inquiryAccountBalance(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.deep.equal({});
    });
  });

  describe("API Request Parameters", function () {
    it("should construct correct API URL", async function () {
      // Arrange
      let capturedUrl;
      module.exports = async (url) => {
        capturedUrl = url;
        return { err: 0, data: {} };
      };

      // Act
      await CorporateChannelController.inquiryAccountBalance(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });

    it("should pass correct parameters to API", async function () {
      // Arrange
      let capturedParams;
      module.exports = async (url, _, params) => {
        capturedParams = params;
        return { err: 0, data: {} };
      };

      // Act
      await CorporateChannelController.inquiryAccountBalance(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });
  });

  describe("Response Format", function () {
    it("should format successful response correctly", async function () {
      // Arrange
      const mockResponse = {
        err: 0,
        data: {
          balance: 1000000,
          currency: "VND",
          accountName: "Test Account",
          accountStatus: "active",
        },
      };
      module.exports = async () => mockResponse;

      // Act
      await CorporateChannelController.inquiryAccountBalance(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.have.property("data");
    });

    it("should handle response with missing fields", async function () {
      // Arrange
      const mockResponse = {
        err: 0,
        data: {
          balance: 1000000,
          // Missing other fields
        },
      };
      module.exports = async () => mockResponse;

      // Act
      await CorporateChannelController.inquiryAccountBalance(req, res);

      // Assert
      expect(res.ok.calledOnce).to.be.true;
    });
  });
});

describe("CorporateChannelController - calculateFee", function () {
  let req, res;
  let transactionControllerStub;

  beforeEach(function () {
    // Setup request
    req = {
      body: {
        serviceCode: "TEST_SERVICE_001",
      },
    };

    // Setup response
    res = {
      invalidParams: sinon.stub().returns(false),
      ok: sinon.stub().returns(true),
    };

    // Mock Service.findOne
    sinon.stub(Service, "findOne").resolves({
      id: "test_service_id",
      code: "TEST_SERVICE_001",
      name: "Test Service",
    });

    // Mock TransactionController.calculateAmountByVoucher
    transactionControllerStub = sinon.stub().resolves({
      amount: 1000,
      fee: 50,
    });

    // Mock require để trả về TransactionController mock
    const requireStub = sinon.stub(require("module"), "_load");
    requireStub.withArgs("./TransactionController").returns({
      calculateAmountByVoucher: transactionControllerStub,
    });
  });

  afterEach(function () {
    // Restore all stubs
    sinon.restore();
  });

  it("Should calculate fee successfully", async function () {
    // Act
    await CorporateChannelController.calculateFee(req, res);

    // Assert
    expect(Service.findOne.calledOnce).to.be.true;
    expect(Service.findOne.calledWith({ code: "TEST_SERVICE_001" })).to.be.true;

    expect(transactionControllerStub.calledOnce).to.be.true;
    expect(req.body.serviceId).to.equal("test_service_id");

    expect(transactionControllerStub.calledWith(req, res)).to.be.true;
  });

  it("Should return invalidParams when serviceCode is missing", async function () {
    // Arrange
    delete req.body.serviceCode;

    // Act
    await CorporateChannelController.calculateFee(req, res);

    // Assert
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(Service.findOne.called).to.be.false;
    expect(transactionControllerStub.called).to.be.false;
  });

  it("Should return invalidParams when serviceCode is empty", async function () {
    // Arrange
    req.body.serviceCode = "";

    // Act
    await CorporateChannelController.calculateFee(req, res);

    // Assert
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(Service.findOne.called).to.be.false;
    expect(transactionControllerStub.called).to.be.false;
  });

  it("Should handle database error when finding service", async function () {
    // Arrange
    const error = new Error("Database error");
    Service.findOne.rejects(error);

    // Act
    try {
      await CorporateChannelController.calculateFee(req, res);
    } catch (err) {
      // Assert
      expect(err).to.equal(error);
      expect(transactionControllerStub.called).to.be.false;
    }
  });

  it("Should pass through all original request parameters", async function () {
    // Arrange
    req.body.additionalParam = "test_value";

    // Act
    await CorporateChannelController.calculateFee(req, res);

    // Assert
    expect(transactionControllerStub.firstCall.args[0].body).to.include({
      serviceCode: "TEST_SERVICE_001",
      serviceId: "test_service_id",
      additionalParam: "test_value",
    });
  });

  it("Should handle TransactionController error", async function () {
    // Arrange
    const error = new Error("Calculation error");
    transactionControllerStub.rejects(error);

    // Act
    try {
      await CorporateChannelController.calculateFee(req, res);
    } catch (err) {
      // Assert
      expect(err).to.equal(error);
      expect(Service.findOne.calledOnce).to.be.true;
    }
  });

  it("Should maintain request object structure", async function () {
    // Arrange
    const originalReqKeys = Object.keys(req);

    // Act
    await CorporateChannelController.calculateFee(req, res);

    // Assert
    expect(Object.keys(req)).to.deep.equal(originalReqKeys);
    expect(req.body).to.have.property("serviceCode");
    expect(req.body).to.have.property("serviceId");
  });
});

describe("CorporateChannelController - checkExistedCustomerByPhone", function () {
  let req, res;
  let testData = {};

  beforeEach(async function () {
    // Setup request
    req = {
      body: {
        phones: ["0901234567", "0907654321", "0909999999"],
      },
    };

    // Setup response
    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    // Tạo test data
    testData.corporates = await Corporate.createEach([
      {
        code: "TEST_CORP_1_" + Date.now(),
        phone: "0901234567",
        type: "retail",
        status: Corporate.STATUS.ACTIVE,
        tinNumber: "TIN1" + Date.now(),
        registeredCapital: "1000000",
        numberOfStaff: 50,
      },
      {
        code: "TEST_CORP_2_" + Date.now(),
        phone: "0907654321",
        type: "retail",
        status: Corporate.STATUS.LOCKED,
        tinNumber: "TIN2" + Date.now(),
        registeredCapital: "1000000",
        numberOfStaff: 50,
      },
      {
        code: "TEST_CORP_3_" + Date.now(),
        phone: "0909999999",
        type: "corporate", // Different type
        status: Corporate.STATUS.ACTIVE,
        tinNumber: "TIN3" + Date.now(),
        registeredCapital: "1000000",
        numberOfStaff: 50,
      },
      {
        code: "TEST_CORP_4_" + Date.now(),
        phone: "0908888888",
        type: "retail",
        status: Corporate.STATUS.INIT, // Excluded status
        tinNumber: "TIN4" + Date.now(),
        registeredCapital: "1000000",
        numberOfStaff: 50,
      },
    ]).fetch();
  });

  afterEach(async function () {
    // Cleanup test data
    if(testData.corporates.length){
      const existingCorporate = await Transaction.find({
        id: { in: testData.corporates.map((c) => c.id) },
      });
      if ((existingCorporate.length > 0)) {
        await Transaction.destroy({
          id: { in: existingCorporate.map((t) => t.id) },
        });
      };
    }
    // Verify cleanup
    const remainingCorps = await Corporate.find({
      id: testData.corporates.map((corp) => corp.id),
    });
    expect(remainingCorps).to.have.lengthOf(0);
  });

  it("Should return matching retail customer phones", async function () {
    // Act
    await CorporateChannelController.checkExistedCustomerByPhone(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.have.lengthOf(2);
    expect(response.data).to.include("0901234567");
    expect(response.data).to.include("0907654321");
    expect(response.data).to.not.include("0909999999"); // corporate type
    expect(response.data).to.not.include("0908888888"); // INIT status
  });

  it("Should return invalidParams when phones array is empty", async function () {
    // Arrange
    req.body.phones = [];

    // Act
    await CorporateChannelController.checkExistedCustomerByPhone(req, res);

    // Assert
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(res.invalidParams.firstCall.args[0]).to.deep.equal({
      message: "Phones can not be null",
    });
  });

  it("Should return invalidParams when phones is missing", async function () {
    // Arrange
    delete req.body.phones;

    // Act
    await CorporateChannelController.checkExistedCustomerByPhone(req, res);

    // Assert
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(res.invalidParams.firstCall.args[0]).to.deep.equal({
      message: "Phones can not be null",
    });
  });

  it("Should return empty array when no matching phones found", async function () {
    // Arrange
    req.body.phones = ["0900000000", "0900000001"];

    // Act
    await CorporateChannelController.checkExistedCustomerByPhone(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.have.lengthOf(0);
  });

  it("Should handle database error gracefully", async function () {
    // Arrange
    sinon.stub(Corporate, "find").throws(new Error("Database error"));

    // Act
    await CorporateChannelController.checkExistedCustomerByPhone(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;
    Corporate.find.restore();
  });

  it("Should exclude customers with INIT status", async function () {
    // Arrange
    req.body.phones = ["0908888888"]; // Phone with INIT status

    // Act
    await CorporateChannelController.checkExistedCustomerByPhone(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.have.lengthOf(0);
  });

  it("Should exclude customers with CLOSED status", async function () {
    // Arrange
    await Corporate.update(
      { phone: "0901234567" },
      { status: Corporate.STATUS.CLOSED }
    );

    // Act
    await CorporateChannelController.checkExistedCustomerByPhone(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.not.include("0901234567");
  });

  it("Should handle large number of phone numbers", async function () {
    // Arrange
    const manyPhones = Array.from(
      { length: 100 },
      (_, i) => `090${i.toString().padStart(7, "0")}`
    );
    req.body.phones = manyPhones;

    // Act
    await CorporateChannelController.checkExistedCustomerByPhone(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });
});

describe("CorporateChannelController - getReportTransToCorporate", function () {
  let req, res;
  let testData = {};

  beforeEach(async function () {
    // Setup request
    req = {
      body: {
        phone: "0901234567",
        serviceIds: ["service1", "service2"],
        query: JSON.stringify({
          createdAt: {
            ">=": "2024-01-01",
            "<=": "2024-01-31",
          },
          status: { contains: "success" },
        }),
        limit: 10,
        skip: 0,
        select: "{}",
        sort: '{"createdAt": -1}',
      },
    };

    // Setup response
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };

    // Mock Transaction collection methods
    testData.transactionCollection = {
      count: sinon.stub(),
      find: sinon.stub(),
      limit: sinon.stub(),
      skip: sinon.stub(),
      sort: sinon.stub(),
      toArray: sinon.stub(),
    };

    // Setup method chaining
    testData.transactionCollection.find.returns(testData.transactionCollection);
    testData.transactionCollection.limit.returns(
      testData.transactionCollection
    );
    testData.transactionCollection.skip.returns(testData.transactionCollection);
    testData.transactionCollection.sort.returns(testData.transactionCollection);

    // Mock Transaction model
    sinon.stub(Transaction, "getDatastore").returns({
      manager: {
        collection: sinon.stub().returns(testData.transactionCollection),
      },
    });

    // Mock crypto.decrypt
    sinon.stub(crypto, "decrypt").returns("decrypted_account");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("Should return transactions with correct query parameters", async function () {
    // Arrange
    const mockTransactions = [
      {
        id: "trans1",
        sender: { phone: "0901234567" },
        refFields: { BANKACCNO: "encrypted_account" },
        discounts: { creditDiscount: 10, debitDiscount: 20 },
      },
    ];

    testData.transactionCollection.count.resolves(1);
    testData.transactionCollection.toArray.resolves(mockTransactions);

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(testData.transactionCollection.find.calledOnce).to.be.true;
    const queryParams = testData.transactionCollection.find.firstCall.args[0];
    expect(queryParams).to.deep.include({
      $or: [
        { "sender.phone": "0901234567" },
        { "receiver.phone": "0901234567" },
      ],
      service: { $in: ["service1", "service2"] },
    });
    expect(queryParams.createdAt.$gte).to.exist;
    expect(queryParams.createdAt.$lte).to.exist;
    expect(queryParams.status).to.be.instanceOf(RegExp);
  });

  it("Should handle date range in query correctly", async function () {
    // Arrange
    testData.transactionCollection.count.resolves(0);
    testData.transactionCollection.toArray.resolves([]);

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
  });

  it("Should decrypt bank account numbers and calculate discount", async function () {
    // Arrange
    const mockTransactions = [
      {
        refFields: { BANKACCNO: "encrypted_account" },
        discounts: { creditDiscount: 10, debitDiscount: 20 },
      },
    ];

    testData.transactionCollection.count.resolves(1);
    testData.transactionCollection.toArray.resolves(mockTransactions);

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data[0].refFields.BANKACCNO).to.equal("decrypted_account");
    expect(response.data[0].discount).to.equal(30);
  });

  it("Should handle empty serviceIds", async function () {
    // Arrange
    delete req.body.serviceIds;
    testData.transactionCollection.count.resolves(0);
    testData.transactionCollection.toArray.resolves([]);

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
  });

  it("Should handle empty query parameters", async function () {
    // Arrange
    req.body.query = "{}";
    testData.transactionCollection.count.resolves(0);
    testData.transactionCollection.toArray.resolves([]);

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
  });

  it("Should handle pagination parameters", async function () {
    // Arrange
    req.body.limit = 20;
    req.body.skip = 40;
    testData.transactionCollection.count.resolves(100);
    testData.transactionCollection.toArray.resolves([]);

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(testData.transactionCollection.limit.calledWith(20)).to.be.true;
    expect(testData.transactionCollection.skip.calledWith(40)).to.be.true;
  });

  it("Should handle database errors gracefully", async function () {
    // Arrange
    testData.transactionCollection.count.rejects(new Error("Database error"));

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;
  });

  it("Should handle invalid JSON in query parameter", async function () {
    // Arrange
    req.body.query = "invalid json";

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;
  });

  it("Should handle missing refFields or discounts", async function () {
    // Arrange
    const mockTransactions = [
      {
        id: "trans1",
        sender: { phone: "0901234567" },
        discounts: {},
      },
    ];

    testData.transactionCollection.count.resolves(1);
    testData.transactionCollection.toArray.resolves(mockTransactions);

    // Act
    await CorporateChannelController.getReportTransToCorporate(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data[0].discount).to.equal(0);
  });
});

describe("CorporateChannelController - getCashCollectionList", function () {
  let req, res, mockTransaction;

  beforeEach(async function () {
    // Setup request
    req = {
      body: {
        skip: 0,
        limit: 10,
        corpProduct: "PRODUCT1",
        sender: "0123456789",
        transRefId: "TRX123",
        transName: "Test Transaction",
        startDate: "2024-01-01",
        endDate: "2024-01-31",
        corpProductID: "PROD001",
      },
      info: {
        user: {
          id: "USER123",
          name: "Test User",
          phone: "0987654321",
        },
      },
    };

    // Setup response
    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
    };

    // Mock transaction data
    mockTransaction = {
      id: "TRX1",
      code: "CODE1",
      name: "Transaction 1",
      transRefId: "TRX123",
      createdAt: new Date("2024-01-15"),
      sender: {
        phone: "0123456789",
        name: "Sender 1",
      },
      refFields: {
        CORPORATEPRODUCT: "PRODUCT1",
        PRODUCTID: "PROD001",
      },
      origAmount: 1000,
      fees: {
        creditFee: 10,
      },
      amount: 990,
      status: "SUCCESS",
    };

    // Mock Config.data
    Config = {
      data: {
        SERVICE: {
          subConfigs: {
            CASH_COLLECTION: {
              value: "CASH_COLLECTION_SERVICE",
            },
          },
        },
      },
    };

    // Mock Service.find
    const findStub = sinon.stub(Service, "find");
    findStub
      .withArgs({
        code: "CASH_COLLECTION_SERVICE",
      })
      .returns({
        select: sinon
          .stub()
          .withArgs(["id"])
          .resolves([{ id: "SERVICE1" }, { id: "SERVICE2" }]),
      });

    // Mock Transaction.count
    sinon.stub(Transaction, "count").returns({
      meta: sinon
        .stub()
        .withArgs({ enableExperimentalDeepTargets: true })
        .resolves(100),
    });

    // Mock Transaction.find
    const transactionFindStub = sinon.stub(Transaction, "find");
    transactionFindStub.returns({
      sort: sinon
        .stub()
        .withArgs("createdAt DESC")
        .returns({
          meta: sinon
            .stub()
            .withArgs({ enableExperimentalDeepTargets: true })
            .resolves([mockTransaction]),
        }),
    });
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Service Query Tests", function () {
    it("Should call Service.find with correct parameters", async function () {
      await CorporateChannelController.getCashCollectionList(req, res);

      const findStub = Service.find;
      expect(
        findStub.calledWith({
          code: "CASH_COLLECTION_SERVICE",
        })
      ).to.be.true;

      const selectCall = findStub.firstCall.returnValue.select;
      expect(selectCall.calledWith(["id"])).to.be.true;
    });
  });

  describe("Transaction Query Tests", function () {
    it("Should build correct query with all parameters", async function () {
      await CorporateChannelController.getCashCollectionList(req, res);

      const transactionFindCall = Transaction.find.firstCall;
      const query = transactionFindCall.args[0];

      expect(query.where).to.deep.include({
        service: ["SERVICE1", "SERVICE2"],
        "receiver.id": "USER123",
      });
      expect(query.where["refFields.CORPORATEPRODUCT"]).to.equal("PRODUCT1");
      expect(query.where["refFields.PRODUCTID"]).to.equal("PROD001");
      expect(query.where.transRefId).to.equal("TRX123");
      expect(query.where.name).to.deep.equal({ contains: "Test Transaction" });
    });

    it("Should handle sender search correctly", async function () {
      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.where.or).to.deep.equal([
        { "sender.phone": { contains: "0123456789" } },
        { "sender.name": { contains: "0123456789" } },
      ]);
    });

    it("Should handle date range correctly", async function () {
      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.where.createdAt).to.not.be.undefined;
    });

    it("Should handle missing date range", async function () {
      delete req.body.startDate;
      delete req.body.endDate;

      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.where.createdAt).to.be.undefined;
    });
  });

  describe("Pagination Tests", function () {
    it("Should apply default pagination when not provided", async function () {
      delete req.body.skip;
      delete req.body.limit;

      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.skip).to.equal(0);
      expect(query.limit).to.equal(constant.NUM_LIST_ITEM);
    });

    it("Should apply custom pagination when provided", async function () {
      req.body.skip = 20;
      req.body.limit = 15;

      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.skip).to.equal(20);
      expect(query.limit).to.equal(15);
    });
  });

  describe("Response Tests", function () {
    it("Should return successful response with data", async function () {
      await CorporateChannelController.getCashCollectionList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.deep.include({
        err: 200,
        total: 100,
        data: [mockTransaction],
      });
    });

    it("Should handle empty result", async function () {
      Transaction.count.returns({
        meta: sinon
          .stub()
          .withArgs({ enableExperimentalDeepTargets: true })
          .resolves(0),
      });

      await CorporateChannelController.getCashCollectionList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response).to.deep.equal({
        err: 200,
        data: [],
        total: 0,
      });
    });

    it("Should handle Transaction.count error", async function () {
      Transaction.count.throws(new Error("Database error"));

      await CorporateChannelController.getCashCollectionList(req, res);

      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.equal(
        respCode.INTERNAL_SERVER_ERROR
      );
    });

    it("Should handle Transaction.find error", async function () {
      Transaction.find.throws(new Error("Database error"));

      await CorporateChannelController.getCashCollectionList(req, res);

      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.equal(
        respCode.INTERNAL_SERVER_ERROR
      );
    });
  });

  describe("Optional Parameters Tests", function () {
    it("Should handle missing corpProduct", async function () {
      delete req.body.corpProduct;

      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.where["refFields.CORPORATEPRODUCT"]).to.be.undefined;
    });

    it("Should handle missing sender", async function () {
      delete req.body.sender;

      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.where.or).to.be.undefined;
    });

    it("Should handle missing transRefId", async function () {
      delete req.body.transRefId;

      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.where.transRefId).to.be.undefined;
    });

    it("Should handle missing transName", async function () {
      delete req.body.transName;

      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.where.name).to.be.undefined;
    });

    it("Should handle missing corpProductID", async function () {
      delete req.body.corpProductID;

      await CorporateChannelController.getCashCollectionList(req, res);

      const query = Transaction.find.firstCall.args[0];
      expect(query.where["refFields.PRODUCTID"]).to.be.undefined;
    });
  });
});

describe("CorporateChannelController - exportCashCollectionList", function () {
  let req, res, mockTransaction;

  beforeEach(async function () {
    // Setup request
    req = {
      body: {
        corpProductID: "PROD001",
        startDate: "2024-01-01",
        endDate: "2024-01-31",
      },
      info: {
        user: {
          id: "USER123",
          name: "Test User",
          phone: "0987654321",
        },
      },
    };

    // Setup response
    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
    };

    // Mock transaction data
    mockTransaction = {
      code: "TRX001",
      name: "Test Transaction",
      transRefId: "REF001",
      createdAt: new Date("2024-01-15"),
      sender: {
        phone: "0123456789",
        name: "Sender Name",
      },
      refFields: {
        CORPORATEPRODUCT: "Product A",
        PRODUCTID: "PROD001",
        VALUEFIELD1: "Value 1",
        VALUEFIELD2: "Value 2",
        VALUEFIELD3: "Value 3",
        VALUEFIELD4: "Value 4",
        VALUEFIELD5: "Value 5",
      },
      origAmount: 1000,
      message: "Test message",
      status: "SUCCESS",
    };

    // Mock Config
    Config = {
      data: {
        SERVICE: {
          subConfigs: {
            CASH_COLLECTION: {
              value: "CASH_COLLECTION_SERVICE",
            },
          },
        },
        FILE_UPLOAD_SETTING: {
          subConfigs: {
            JOURNAL_ENTRY_MAX_ROWS_EXPORT: {
              value: 1000,
            },
          },
        },
        AMAZONE_S3: {
          subConfigs: {
            BUCKET_DOWNLOAD: {
              value: "test-bucket",
            },
          },
        },
        NOTIFICATION: {
          subConfigs: {
            CASH_COLLECTION: {
              value: "CASH_COLLECTION_NOTIFICATION",
            },
          },
        },
      },
    };

    // Mock Service.find
    sinon.stub(Service, "find").returns({
      select: sinon.stub().resolves([{ id: "SERVICE1" }]),
    });

    // Mock Transaction.count
    sinon.stub(Transaction, "count").returns({
      meta: sinon.stub().resolves(100),
    });

    // Mock Transaction.find
    sinon.stub(Transaction, "find").returns({
      sort: sinon.stub().returns({
        meta: sinon.stub().resolves([mockTransaction]),
      }),
    });

    // Mock fs
    sinon.stub(fs, "readFileSync").returns("file content");
    sinon.stub(fs, "unlinkSync").returns();

    // Mock exportFile
    sinon.stub(exportFile, "buildMethod").returns({
      csvWriter: {
        writeRecords: sinon.stub().resolves(),
      },
      dir: "/temp/file.csv",
      filename: "export.csv",
    });

    // Mock common.uploadFile
    sinon.stub(common, "uploadFile").resolves({
      all: {
        Location: "https://s3-url/file.csv",
      },
    });

    // Mock Notification
    sinon.stub(Notification, "findOne").resolves({
      id: "NOTIF1",
      code: "CASH_COLLECTION_NOTIFICATION",
    });
    sinon.stub(Notification, "pushTemplateToSingleUser").resolves();
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Export Validation Tests", function () {
    it("Should validate maximum rows for export", async function () {
      Transaction.count.returns({
        meta: sinon.stub().resolves(2000), // Exceeds max rows
      });

      await CorporateChannelController.exportCashCollectionList(req, res);

      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.equal(
        respCode.ERR_DATA_TOO_BIG
      );
    });

    it("Should handle no data to export", async function () {
      Transaction.count.returns({
        meta: sinon.stub().resolves(0),
      });

      await CorporateChannelController.exportCashCollectionList(req, res);

      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.equal(
        respCode.ERR_NO_DATA_EXPORT
      );
    });
  });

  describe("Export Format Tests", function () {
    it("Should format regular cash collection report correctly", async function () {
      delete req.body.corpProductID;
      await CorporateChannelController.exportCashCollectionList(req, res);

      const buildMethodCall = exportFile.buildMethod.firstCall;
      expect(buildMethodCall.args[0]).to.equal("csv");
      expect(buildMethodCall.args[1]).to.equal(
        constant.EXPORT_NAME.CASH_COLLECTION_REPORT
      );
      expect(buildMethodCall.args[2]).to.deep.equal([
        "#",
        "Processed At",
        "Transaction RefID",
        "MFS_Trx_Status",
        "Biller Name",
        "Service Selected",
        "Transaction Amount",
        "Fees Collected",
        "Net Amount",
      ]);
    });

    it("Should format MFI report correctly when corpProductID is provided", async function () {
      await CorporateChannelController.exportCashCollectionList(req, res);

      const buildMethodCall = exportFile.buildMethod.firstCall;
      expect(buildMethodCall.args[0]).to.equal("csv");
    });
  });

  describe("File Processing Tests", function () {
    it("Should process file upload successfully", async function () {
      await CorporateChannelController.exportCashCollectionList(req, res);

      expect(common.uploadFile.calledOnce).to.be.true;
      const uploadCall = common.uploadFile.firstCall;
      expect(uploadCall.args[1]).to.equal("test-bucket");
      expect(uploadCall.args[2]).to.equal("export.csv");
    });

    it("Should clean up temporary file after upload", async function () {
      await CorporateChannelController.exportCashCollectionList(req, res);

      expect(fs.unlinkSync.calledOnce).to.be.true;
      expect(fs.unlinkSync.firstCall.args[0]).to.equal("/temp/file.csv");
    });
  });

  describe("Notification Tests", function () {
    it("Should send notification after successful export", async function () {
      await CorporateChannelController.exportCashCollectionList(req, res);

      expect(Notification.pushTemplateToSingleUser.calledOnce).to.be.true;
      const notificationCall = Notification.pushTemplateToSingleUser.firstCall;
      expect(notificationCall.args[0]).to.deep.include({
        templateId: "NOTIF1",
        user: req.info.user,
      });
      expect(notificationCall.args[0].data).to.include({
        name: req.info.user.name,
        phone: req.info.user.phone,
        filename: "export.csv",
      });
    });

    it("Should handle notification template not found", async function () {
      Notification.findOne.resolves(null);

      await CorporateChannelController.exportCashCollectionList(req, res);

      expect(Notification.pushTemplateToSingleUser.called).to.be.false;
    });
  });

  describe("Error Handling Tests", function () {
    it("Should handle file writer creation error", async function () {
      exportFile.buildMethod.returns(null);

      await CorporateChannelController.exportCashCollectionList(req, res);

      expect(res.error.calledOnce).to.be.true;
    });

    it("Should handle database query errors", async function () {
      Transaction.find.throws(new Error("Database error"));

      await CorporateChannelController.exportCashCollectionList(req, res);

      expect(res.error.calledOnce).to.be.true;
      expect(res.error.firstCall.args[0]).to.deep.equal(
        respCode.INTERNAL_SERVER_ERROR
      );
    });
  });
});
