const sinon = require("sinon");
const { expect } = require("chai");

const GlobalConfigController = require("../../../../api/controllers/GlobalConfigController");

describe("GlobalConfigController.getListGlbConfig", function () {
  let req, res;
  let testConfigs = [];

  before(async function () {
    try {
      const testConfig1 = await GlobalConfig.create({
        code: "TEST_CONFIG_001",
        name: "Test Config 1",
        desc: "This is a test config 1",
        formula: "10/100",
        dataType: "number",
        version: 1,
        type: "manual",
        status: GlobalConfig.STATUS.ACTIVE,
        createdBy: { id: "admin", name: "Admin", roles: ["admin"] },
        updatedBy: { id: "admin", name: "Admin", roles: ["admin"] },
      }).fetch();

      const testConfig2 = await GlobalConfig.create({
        code: "TEST_CONFIG_002",
        name: "Test Config 2",
        desc: "This is a test config 2",
        formula: "20/100",
        dataType: "number",
        version: 1,
        type: "auto",
        status: GlobalConfig.STATUS.PENDING,
        createdBy: { id: "admin", name: "Admin", roles: ["admin"] },
        updatedBy: { id: "admin", name: "Admin", roles: ["admin"] },
      }).fetch();

      const testConfig3 = await GlobalConfig.create({
        code: "DIFFERENT_CODE",
        name: "Another Config",
        desc: "This is another config",
        formula: "true",
        dataType: "boolean",
        version: 1,
        type: "manual",
        status: GlobalConfig.STATUS.ACTIVE,
        createdBy: { id: "admin", name: "Admin", roles: ["admin"] },
        updatedBy: { id: "admin", name: "Admin", roles: ["admin"] },
      }).fetch();

      testConfigs.push(testConfig1, testConfig2, testConfig3);

      console.log(`Created ${testConfigs.length} test configs for testing`);
    } catch (error) {
      console.error("Error in test setup:", error);

      await cleanupTestConfigs();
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

    sinon.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
  });

  async function cleanupTestConfigs() {
    if (testConfigs.length > 0) {
      for (const config of testConfigs) {
        try {
          await GlobalConfig.destroyOne({ id: config.id });
        } catch (error) {
          console.error(`Error cleaning up config ${config.id}:`, error);
        }
      }
      console.log(`Cleaned up ${testConfigs.length} test configs`);
      testConfigs = [];
    }
  }

  after(async function () {
    try {
      await cleanupTestConfigs();

      const remainingConfigs = await GlobalConfig.find({
        code: { in: ["TEST_CONFIG_001", "TEST_CONFIG_002", "DIFFERENT_CODE"] },
      });
      expect(remainingConfigs).to.have.lengthOf(
        0,
        "All test configs should be cleaned up"
      );
    } catch (error) {
      console.error("Error in test cleanup:", error);
    }
  });

  it("should return all configs when no search term is provided", async function () {
    await GlobalConfigController.getListGlbConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.length).to.be.at.least(testConfigs.length);
    expect(response).to.have.property("total");
    expect(response).to.have.property("hasMore");
  });

  it("should filter configs by text search in name", async function () {
    req.body.textSearch = "Test Config";

    await GlobalConfigController.getListGlbConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.length).to.be.at.least(2);
    response.data.forEach((config) => {
      expect(config.name.toLowerCase()).to.include("test config");
    });
  });

  it("should filter configs by text search in code", async function () {
    req.body.textSearch = "TEST_CONFIG";

    await GlobalConfigController.getListGlbConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.length).to.be.at.least(2);
    response.data.forEach((config) => {
      expect(config.code).to.include("TEST_CONFIG");
    });
  });

  it("should respect skip parameter", async function () {
    req.body.skip = 1;

    await GlobalConfigController.getListGlbConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    const allConfigs = await GlobalConfig.find({ version: 1 }).sort("id DESC");
    expect(response.data[0].id).to.equal(allConfigs[1].id);
  });

  it("should respect limit parameter", async function () {
    req.body.limit = 1;

    await GlobalConfigController.getListGlbConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.length).to.equal(1);
  });

  it("should handle errors properly", async function () {
    const findStub = sinon
      .stub(GlobalConfig, "find")
      .throws(new Error("Database error"));

    await GlobalConfigController.getListGlbConfig(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(log.logFile.calledOnce).to.be.true;
    expect(log.logFile.firstCall.args[0]).to.equal("GlobalConfigController");
    expect(log.logFile.firstCall.args[1]).to.equal("getListGlbConfig");
  });
});

describe("GlobalConfigController.getDetailGlbConfig", function () {
  let req, res;
  let testConfigs = [];
  let originalConfig;

  before(async function () {
    try {
      originalConfig = { ...Config };

      Config.data = {
        [GlobalConfig.CODE_CONFIG]: {
          subConfigs: {},
        },
      };

      const testConfigV1 = await GlobalConfig.create({
        code: "TEST_DETAIL_CONFIG",
        name: "Test Detail Config V1",
        desc: "Version 1 of test detail config",
        formula: "10/100",
        dataType: "number",
        version: 1,
        type: "manual",
        status: GlobalConfig.STATUS.ACTIVE,
        createdBy: { id: "admin", name: "Admin", roles: ["admin"] },
        updatedBy: { id: "admin", name: "Admin", roles: ["admin"] },
      }).fetch();

      const testConfigV2 = await GlobalConfig.create({
        code: "TEST_DETAIL_CONFIG",
        name: "Test Detail Config V2",
        desc: "Version 2 of test detail config",
        formula: "20/100",
        dataType: "number",
        version: 1,
        type: "manual",
        status: GlobalConfig.STATUS.ACTIVE,
        createdBy: { id: "admin", name: "Admin", roles: ["admin"] },
        updatedBy: { id: "admin", name: "Admin", roles: ["admin"] },
      }).fetch();

      const testConfigV3 = await GlobalConfig.create({
        code: "TEST_DETAIL_CONFIG",
        name: "Test Detail Config V3",
        desc: "Version 3 of test detail config",
        formula: "30/100",
        dataType: "number",
        version: 1,
        type: "manual",
        status: GlobalConfig.STATUS.PENDING,
        createdBy: { id: "admin", name: "Admin", roles: ["admin"] },
        updatedBy: { id: "admin", name: "Admin", roles: ["admin"] },
      }).fetch();

      const differentConfig = await GlobalConfig.create({
        code: "DIFFERENT_DETAIL_CONFIG",
        name: "Different Detail Config",
        desc: "A different config for testing",
        formula: "50/100",
        dataType: "number",
        version: 1,
        type: "manual",
        status: GlobalConfig.STATUS.ACTIVE,
        createdBy: { id: "admin", name: "Admin", roles: ["admin"] },
        updatedBy: { id: "admin", name: "Admin", roles: ["admin"] },
      }).fetch();

      testConfigs.push(
        testConfigV1,
        testConfigV2,
        testConfigV3,
        differentConfig
      );

      Config.data[GlobalConfig.CODE_CONFIG].subConfigs["TEST_DETAIL_CONFIG"] = {
        value: {
          id: testConfigV2.id,
        },
      };

      console.log(
        `Created ${testConfigs.length} test configs for detail testing`
      );
    } catch (error) {
      console.error("Error in test setup:", error);

      await cleanupTestConfigs();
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
      notFound: sinon.stub().returns(false),
    };

    sinon.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
  });

  async function cleanupTestConfigs() {
    if (testConfigs.length > 0) {
      for (const config of testConfigs) {
        try {
          await GlobalConfig.destroyOne({ id: config.id });
        } catch (error) {
          console.error(`Error cleaning up config ${config.id}:`, error);
        }
      }
      console.log(`Cleaned up ${testConfigs.length} test configs`);
      testConfigs = [];
    }
  }

  after(async function () {
    try {
      Config = originalConfig;

      await cleanupTestConfigs();

      const remainingConfigs = await GlobalConfig.find({
        code: { in: ["TEST_DETAIL_CONFIG", "DIFFERENT_DETAIL_CONFIG"] },
      });
      expect(remainingConfigs).to.have.lengthOf(
        0,
        "All test configs should be cleaned up"
      );
    } catch (error) {
      console.error("Error in test cleanup:", error);
    }
  });

  it("should return all versions of a config when given a valid id", async function () {
    req.body.id = testConfigs[0].id;

    await GlobalConfigController.getDetailGlbConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
  });

  it("should mark the effective config with isEffective flag", async function () {
    req.body.id = testConfigs[0].id;

    await GlobalConfigController.getDetailGlbConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    const effectiveConfig = response.data.find(
      (config) => config.isEffective === true
    );
    expect(effectiveConfig).to.exist;
    expect(effectiveConfig.id).to.equal(testConfigs[1].id);
  });

  it("should return not found when given an invalid id", async function () {
    req.body.id = "non_existent_id";

    await GlobalConfigController.getDetailGlbConfig(req, res);

    expect(res.notFound.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it("should sort results by id in descending order", async function () {
    req.body.id = testConfigs[0].id;

    await GlobalConfigController.getDetailGlbConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    for (let i = 0; i < response.data.length - 1; i++) {
      expect(parseInt(response.data[i].id)).to.be.at.least(
        parseInt(response.data[i + 1].id)
      );
    }
  });

  it("should handle errors properly", async function () {
    req.body.id = testConfigs[0].id;
    const findOneStub = sinon
      .stub(GlobalConfig, "findOne")
      .throws(new Error("Database error"));

    await GlobalConfigController.getDetailGlbConfig(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(log.logFile.calledOnce).to.be.true;
    expect(log.logFile.firstCall.args[0]).to.equal("GlobalConfigController");
    expect(log.logFile.firstCall.args[1]).to.equal("getDetailGlbConfig");
  });
});

describe("GlobalConfigController - activateGlbConfig", function () {
  let req, res;

  beforeEach(function () {
    req = {
      body: {
        id: "CONFIG_123",
      },
      info: {
        user: {
          id: "USER_123",
          name: "Test User",
        },
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      error: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(GlobalConfig, "activateGlbConfig");
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Success Cases", function () {
    it("Should activate global config successfully", async function () {
      GlobalConfig.activateGlbConfig.resolves({
        err: respCode.OK.err,
      });

      await GlobalConfigController.activateGlbConfig(req, res);

      expect(GlobalConfig.activateGlbConfig.calledOnce).to.be.true;
      expect(
        GlobalConfig.activateGlbConfig.calledWith("CONFIG_123", req.info.user)
      ).to.be.true;
      expect(res.ok.calledOnce).to.be.true;
    });
  });

  describe("Error Cases", function () {
    it("Should handle activation error response", async function () {
      const errorResponse = {
        err: "ERROR_CODE",
        msg: "Activation failed",
      };
      GlobalConfig.activateGlbConfig.resolves(errorResponse);

      await GlobalConfigController.activateGlbConfig(req, res);

      expect(res.error.calledOnce).to.be.true;
      expect(res.error.calledWith(errorResponse)).to.be.true;
    });

    it("Should handle database error", async function () {
      GlobalConfig.activateGlbConfig.rejects(new Error("Database error"));

      await GlobalConfigController.activateGlbConfig(req, res);

      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  describe("Logging Tests", function () {
    it("Should log error when exception occurs", async function () {
      sinon.stub(log, "logFile");
      GlobalConfig.activateGlbConfig.rejects(new Error("Test error"));

      await GlobalConfigController.activateGlbConfig(req, res);

      expect(log.logFile.calledOnce).to.be.true;
      expect(log.logFile.firstCall.args[0]).to.equal("GlobalConfigController");
      expect(log.logFile.firstCall.args[1]).to.equal("activateGlbConfig");
      expect(log.logFile.firstCall.args[2]).to.include("Test error");
    });
  });

  describe("Parameter Validation", function () {
    it("Should pass correct parameters to activateGlbConfig", async function () {
      GlobalConfig.activateGlbConfig.resolves({
        err: respCode.OK.err,
      });

      await GlobalConfigController.activateGlbConfig(req, res);

      const callArgs = GlobalConfig.activateGlbConfig.firstCall.args;
      expect(callArgs[0]).to.equal("CONFIG_123");
      expect(callArgs[1]).to.deep.equal(req.info.user);
    });
  });
});

describe("GlobalConfigController - deleteGlbConfig", function () {
  let req, res, testConfig, mockConfigCollection;

  beforeEach(async function () {
    testConfig = await GlobalConfig.create({
      code: "TEST_CONFIG",
      name: "Test Configuration",
      desc: "Test Description",
      formula: "10/100",
      dataType: "number",
      version: 1,
      type: "manual",
      startAt: new Date(),
      endAt: new Date(Date.now() + 86400000),
      status: GlobalConfig.STATUS.PENDING,
      createdBy: {
        id: "CREATOR_123",
        name: "Creator",
        roles: ["ADMIN"],
      },
    }).fetch();

    req = {
      body: {
        id: testConfig.id,
      },
      info: {
        user: {
          id: "USER_123",
          name: "Test User",
          roles: ["ADMIN"],
        },
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      notFound: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    Config = {
      data: {
        [GlobalConfig.CODE_CONFIG]: {
          subConfigs: {
            [testConfig.code]: {
              value: {
                id: testConfig.id,
                status: testConfig.status,
              },
            },
          },
        },
      },
    };

    mockConfigCollection = {
      updateOne: sinon.stub().resolves(),
    };

    sinon.stub(mongoConnector, "getClient").returns({
      db: sinon.stub().returns({
        collection: sinon.stub().returns(mockConfigCollection),
      }),
      s: {
        options: {
          dbName: "testDB",
        },
      },
    });

    sinon.stub(log, "logFile");
  });

  afterEach(async function () {
    await GlobalConfig.destroyOne({ id: testConfig.id });

    sinon.restore();
  });

  describe("Input Validation", function () {
    it("Should return invalidParams when id is missing", async function () {
      delete req.body.id;

      await GlobalConfigController.deleteGlbConfig(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("Should return notFound when config does not exist", async function () {
      req.body.id = "NONEXISTENT_ID";

      await GlobalConfigController.deleteGlbConfig(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it("Should return invalidParams when config is not in PENDING status", async function () {
      await GlobalConfig.updateOne({ id: testConfig.id }).set({
        status: GlobalConfig.STATUS.ACTIVE,
      });

      await GlobalConfigController.deleteGlbConfig(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.invalidParams.firstCall.args[0]).to.deep.equal({
        message: "Can not delete config version current",
      });
    });
  });

  describe("Success Cases", function () {
    it("Should successfully delete config when all conditions are met", async function () {
      await GlobalConfigController.deleteGlbConfig(req, res);

      const updatedConfig = await GlobalConfig.findOne({ id: testConfig.id });
      expect(updatedConfig.status).to.equal(GlobalConfig.STATUS.DEPRECATED);
      expect(updatedConfig.updatedBy).to.deep.include({
        id: req.info.user.id,
        name: req.info.user.name,
      });
      expect(res.ok.calledOnce).to.be.true;
    });

    it("Should update Config.data when config exists in memory", async function () {
      await GlobalConfigController.deleteGlbConfig(req, res);

      expect(
        Config.data[GlobalConfig.CODE_CONFIG].subConfigs[testConfig.code].value
          .status
      ).to.equal(GlobalConfig.STATUS.DEPRECATED);
      expect(mockConfigCollection.updateOne.calledOnce).to.be.true;
    });
  });

  describe("MongoDB Update", function () {
    it("Should update MongoDB config collection correctly", async function () {
      await GlobalConfigController.deleteGlbConfig(req, res);

      expect(mockConfigCollection.updateOne.calledOnce).to.be.true;
      const updateCall = mockConfigCollection.updateOne.firstCall;
      expect(updateCall.args[0]).to.deep.equal({
        code: GlobalConfig.CODE_CONFIG,
      });
      expect(updateCall.args[1].$set).to.have.property("updatedBy");
      expect(
        updateCall.args[1].$set[`subConfigs.${testConfig.code}.value.status`]
      ).to.equal(GlobalConfig.STATUS.DEPRECATED);
    });
  });

  describe("Error Handling", function () {
    it("Should handle database error gracefully", async function () {
      sinon.stub(GlobalConfig, "findOne").throws(new Error("Database error"));

      await GlobalConfigController.deleteGlbConfig(req, res);

      expect(res.serverError.calledOnce).to.be.true;
      expect(log.logFile.calledOnce).to.be.true;
      GlobalConfig.findOne.restore();
    });
  });
});

describe("GlobalConfigController - createGlbConfig", function () {
  let req, res;

  beforeEach(function () {
    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    req = {
      info: {
        user: {
          id: "USER_123",
          name: "Test User",
          roles: ["ADMIN"],
        },
      },
    };

    const findChain = {
      limit: function () {
        return this;
      },
      sort: function () {
        return this;
      },
      exec: async function () {
        return [];
      },
    };
    sinon.stub(GlobalConfig, "find").returns(findChain);

    const mockSession = {
      withTransaction: async function (callback) {
        return await callback();
      },
      endSession: sinon.stub(),
    };

    const mockCollection = {
      insertOne: sinon.stub().resolves({
        insertedCount: 1,
        ops: [
          {
            _id: "NEW_ID",
          },
        ],
      }),
      findOne: sinon.stub().resolves(null),
      updateOne: sinon.stub().resolves({ modifiedCount: 1 }),
    };

    const mockDb = {
      collection: sinon.stub().returns(mockCollection),
    };

    const mockClient = {
      db: sinon.stub().returns(mockDb),
      s: {
        options: {
          dbName: "testDB",
        },
      },
    };

    sinon.stub(mongoConnector, "getSession").returns(mockSession);
    sinon.stub(mongoConnector, "getClient").returns(mockClient);

    global.Config = {
      data: {
        GLOBAL: {
          subConfigs: {},
        },
      },
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Input Validation", function () {
    it("Should validate required fields", async function () {
      req.body = {};
      await GlobalConfigController.createGlbConfig(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("Should validate formula", async function () {
      req.body = {
        code: "TEST",
        name: "Test Config",
        formula: "invalid formula",
        type: "manual",
        startAt: new Date(),
      };
      await GlobalConfigController.createGlbConfig(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("Should validate type field", async function () {
      req.body = {
        code: "TEST",
        name: "Test Config",
        formula: "1+1",
        type: "invalid",
        startAt: new Date(),
      };
      await GlobalConfigController.createGlbConfig(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe("Success Cases", function () {
    it("Should create new config successfully", async function () {
      req.body = {
        code: "TEST",
        name: "Test Config",
        formula: "1+1",
        type: "manual",
        startAt: new Date(Date.now() + 86400000),
        desc: "Test Description",
      };

      await GlobalConfigController.createGlbConfig(req, res);
      expect(res.ok.calledOnce).to.be.true;
    });

    it("Should handle first version correctly", async function () {
      const findChain = {
        limit: function () {
          return this;
        },
        sort: function () {
          return this;
        },
        exec: async function () {
          return [];
        },
      };
      GlobalConfig.find.returns(findChain);

      req.body = {
        code: "TEST",
        name: "Test Config",
        formula: "1+1",
        type: "manual",
        startAt: new Date(),
        desc: "Test Description",
      };

      await GlobalConfigController.createGlbConfig(req, res);
      expect(res.ok.calledOnce).to.be.true;
    });

    it("Should handle next version correctly", async function () {
      const findChain = {
        limit: function () {
          return this;
        },
        sort: function () {
          return this;
        },
        exec: async function () {
          return [
            {
              version: 1,
              code: "TEST",
            },
          ];
        },
      };
      GlobalConfig.find.returns(findChain);

      req.body = {
        code: "TEST",
        name: "Test Config",
        formula: "1+1",
        type: "manual",
        startAt: new Date(Date.now() + 86400000),
        desc: "Test Description",
      };

      await GlobalConfigController.createGlbConfig(req, res);
      expect(res.ok.calledOnce).to.be.true;
    });
  });

  describe("Error Handling", function () {
    it("Should handle database error", async function () {
      const mockSession = {
        withTransaction: async function () {
          throw new Error("Database error");
        },
        endSession: sinon.stub(),
      };
      mongoConnector.getSession.returns(mockSession);

      req.body = {
        code: "TEST",
        name: "Test Config",
        formula: "1+1",
        type: "manual",
        startAt: new Date(Date.now() + 86400000),
      };

      await GlobalConfigController.createGlbConfig(req, res);
      expect(res.serverError.calledOnce).to.be.true;
    });
  });
});
describe("GlobalConfigController - updateGlbConfig", function () {
  let req, res, testConfig;

  before(async function () {
    testConfig = await GlobalConfig.create({
      code: "TEST_CONFIG",
      name: "Test Configuration",
      desc: "Test Description",
      formula: "10/100",
      dataType: "number",
      version: 1,
      type: "manual",
      startAt: new Date(),
      endAt: new Date(Date.now() + 86400000),
      status: GlobalConfig.STATUS.PENDING,
      createdBy: {
        id: "CREATOR_123",
        name: "Creator",
        roles: ["ADMIN"],
      },
    }).fetch();

    console.log("Created test config:", testConfig);
  });

  after(async function () {
    if (testConfig && testConfig.id) {
      await GlobalConfig.destroyOne({ id: testConfig.id });
      console.log("Deleted test config:", testConfig.id);
    }
  });

  beforeEach(function () {
    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      notFound: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    req = {
      info: {
        user: {
          id: "USER_123",
          name: "Test User",
          roles: ["ADMIN"],
        },
      },
      body: {
        id: testConfig.id,
        code: testConfig.code,
        name: "Updated Name",
        desc: "Updated Description",
        formula: "20/100",
        type: "manual",
        startAt: new Date(Date.now() + 86400000),
      },
    };

    sinon.stub(Config, "data").value({
      [GlobalConfig.CODE_CONFIG]: {
        subConfigs: {
          [testConfig.code]: {
            value: {
              id: "DIFFERENT_ID",
              status: GlobalConfig.STATUS.PENDING,
            },
          },
        },
      },
    });
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Input Validation", function () {
    it("Should validate required fields", async function () {
      const requiredFields = [
        "id",
        "code",
        "name",
        "formula",
        "startAt",
        "type",
      ];

      for (const field of requiredFields) {
        const tempBody = { ...req.body };
        delete tempBody[field];
        req.body = tempBody;

        await GlobalConfigController.updateGlbConfig(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
        res.invalidParams.reset();
      }
    });

    it("Should validate type field", async function () {
      req.body.type = "invalid_type";
      await GlobalConfigController.updateGlbConfig(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("Should validate formula", async function () {
      req.body.formula = "invalid formula";
      await GlobalConfigController.updateGlbConfig(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe("Config Status Validation", function () {
    it("Should not update active config", async function () {
      await GlobalConfig.updateOne({ id: testConfig.id }).set({
        status: GlobalConfig.STATUS.ACTIVE,
      });

      await GlobalConfigController.updateGlbConfig(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.invalidParams.firstCall.args[0]).to.deep.equal({
        message: "Can not update config",
      });

      await GlobalConfig.updateOne({ id: testConfig.id }).set({
        status: GlobalConfig.STATUS.PENDING,
      });
    });

    it("Should not update when config ID matches current active config", async function () {
      sinon.stub(Config, "data").value({
        [GlobalConfig.CODE_CONFIG]: {
          subConfigs: {
            [testConfig.code]: {
              value: {
                id: testConfig.id,
                status: GlobalConfig.STATUS.PENDING,
              },
            },
          },
        },
      });

      await GlobalConfigController.updateGlbConfig(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.invalidParams.firstCall.args[0]).to.deep.equal({
        message: "Can not update config",
      });
    });
  });

  describe("Success Cases", function () {
    it("Should update config successfully", async function () {
      const newName = "New Updated Name";
      const newDesc = "New Updated Description";
      const newFormula = "30/100";

      req.body = {
        ...req.body,
        name: newName,
        desc: newDesc,
        formula: newFormula,
      };

      await GlobalConfigController.updateGlbConfig(req, res);

      expect(res.ok.calledOnce).to.be.true;

      const updatedConfig = await GlobalConfig.findOne({ id: testConfig.id });
      expect(updatedConfig).to.include({
        name: newName,
        desc: newDesc,
        formula: newFormula,
      });
      expect(updatedConfig.updatedBy).to.deep.include({
        id: req.info.user.id,
        name: req.info.user.name,
      });
    });
  });

  describe("Error Handling", function () {
    it("Should handle non-existent config", async function () {
      req.body.id = "NON_EXISTENT_ID";
      await GlobalConfigController.updateGlbConfig(req, res);
      expect(res.notFound.calledOnce).to.be.true;
    });

    it("Should handle database error", async function () {
      sinon.stub(GlobalConfig, "updateOne").throws(new Error("Database error"));
      await GlobalConfigController.updateGlbConfig(req, res);
      expect(res.serverError.calledOnce).to.be.true;
    });
  });
});
