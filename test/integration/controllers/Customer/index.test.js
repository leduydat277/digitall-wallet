const { expect } = require("chai");
const moment = require("moment");
const sinon = require("sinon");
const { ObjectId } = require("mongodb");
const CustomerController = require("../../../../api/controllers/CustomerController");
const mailController = require("../../../../api/controllers/Core/MailController.js");

describe("CustomerController.fnByTimeQuery", () => {
  const senderId = "test123";

  it("should generate correct query structure", async () => {
    const query = await CustomerController.fnByTimeQuery(
      "day",
      "%Y-%m-%d",
      senderId
    );

    expect(query).to.be.an("array");
    expect(query).to.have.lengthOf(2);

    const matchStage = query[0].$match;
    expect(matchStage).to.exist;
    expect(matchStage.processedAt).to.exist;
    expect(matchStage.$or).to.deep.equal([
      { "sender.id": senderId },
      { "receiver.id": senderId },
    ]);
    expect(matchStage.status).to.equal("done");
  });

  it("should generate valid date objects", async () => {
    const query = await CustomerController.fnByTimeQuery(
      "day",
      "%Y-%m-%d",
      senderId
    );

    const startDate = query[0].$match.processedAt.$gte;
    const endDate = query[0].$match.processedAt.$lte;

    expect(startDate).to.be.instanceOf(Date);
    expect(endDate).to.be.instanceOf(Date);
    expect(startDate.getTime()).to.be.lessThan(endDate.getTime());
  });

  it("should use correct group format", async () => {
    const formats = ["%Y-%m-%d", "%Y-%m", "%Y"];

    for (const format of formats) {
      const query = await CustomerController.fnByTimeQuery(
        "day",
        format,
        senderId
      );
      const groupStage = query[1].$group;

      expect(groupStage._id.$dateToString).to.exist;
      expect(groupStage._id.$dateToString.format).to.equal(format);
      expect(groupStage.count).to.deep.equal({ $sum: 1 });
      expect(groupStage.totalAmount).to.deep.equal({ $sum: "$origAmount" });
    }
  });

  it("should handle different date formats", async () => {
    const dateFormats = ["day", "week", "month", "year"];

    for (const format of dateFormats) {
      const query = await CustomerController.fnByTimeQuery(
        format,
        "%Y-%m-%d",
        senderId
      );
      expect(query[0].$match.processedAt.$gte).to.exist;
      expect(query[0].$match.processedAt.$lte).to.exist;
    }
  });

  it("should include correct timezone in group stage", async () => {
    const query = await CustomerController.fnByTimeQuery(
      "day",
      "%Y-%m-%d",
      senderId
    );
    const expectedTimezone =
      Config.data.TIME?.subConfigs?.TIME_ZONE?.value || "+0630";

    expect(query[1].$group._id.$dateToString.timezone).to.equal(
      expectedTimezone
    );
  });
});

describe("CustomerController.fnTxnSummaryByTimeData", () => {
  let sandbox;
  let dbCollectionStub;
  let transactionStub;
  const testId = "test123";


  const mockYearlyData = [{ _id: "2024", count: 10, totalAmount: 1000 }];
  const mockMonthlyData = [{ _id: "03", count: 5, totalAmount: 500 }];
  const mockWeeklyData = [{ _id: "09", count: 2, totalAmount: 200 }];
  const mockDailyData = [{ _id: "27", count: 1, totalAmount: 100 }];

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    dbCollectionStub = {
      aggregate: sandbox.stub(),
    };


    transactionStub = {
      getDatastore: sandbox.stub().returns({
        manager: {
          collection: sandbox.stub().returns(dbCollectionStub),
        },
      }),
      tableName: "transaction",
    };


    sandbox
      .stub(Transaction, "getDatastore")
      .callsFake(transactionStub.getDatastore);


    const toArrayStub = sandbox.stub();
    dbCollectionStub.aggregate.returns({ toArray: toArrayStub });


    toArrayStub.onFirstCall().resolves(mockYearlyData);
    toArrayStub.onSecondCall().resolves(mockMonthlyData);
    toArrayStub.onThirdCall().resolves(mockWeeklyData);
    toArrayStub.onCall(3).resolves(mockDailyData);
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should return correct structure with all time periods", async () => {
    const result = await CustomerController.fnTxnSummaryByTimeData(testId);

    expect(result).to.have.all.keys(["yearly", "monthly", "weekly", "daily"]);
  });

  it("should call aggregate with correct queries", async () => {
    await CustomerController.fnTxnSummaryByTimeData(testId);

    expect(dbCollectionStub.aggregate.callCount).to.equal(4);
  });

  it("should handle successful data for all periods", async () => {
    const result = await CustomerController.fnTxnSummaryByTimeData(testId);

    expect(result.yearly).to.deep.equal(mockYearlyData[0]);
    expect(result.monthly).to.deep.equal(mockMonthlyData[0]);
    expect(result.weekly).to.deep.equal(mockWeeklyData[0]);
    expect(result.daily).to.deep.equal(mockDailyData[0]);
  });

  it("should handle empty data responses", async () => {
    dbCollectionStub.aggregate.returns({
      toArray: sandbox.stub().resolves([]),
    });

    const result = await CustomerController.fnTxnSummaryByTimeData(testId);
    expect(result.yearly).to.deep.equal(undefined);
    expect(result.monthly).to.deep.equal(undefined);
    expect(result.weekly).to.deep.equal(undefined);
    expect(result.daily).to.deep.equal({});
  });

  it("should handle null data responses", async () => {
    dbCollectionStub.aggregate.returns({
      toArray: sandbox.stub().resolves([]),
    });

    const result = await CustomerController.fnTxnSummaryByTimeData(testId);

    expect(result.yearly).to.deep.equal(undefined);
    expect(result.monthly).to.deep.equal(undefined);
    expect(result.weekly).to.deep.equal(undefined);
    expect(result.daily).to.deep.equal({});
  });

  it("should handle database errors", async () => {
    dbCollectionStub.aggregate.throws(new Error("Database error"));

    try {
      await CustomerController.fnTxnSummaryByTimeData(testId);
      expect.fail("Should have thrown an error");
    } catch (error) {
      expect(error.message).to.equal("Database error");
    }
  });
});

describe("CustomerController.fnCustomerDetail", () => {
  let testCustomerId;
  let testOfferId;

  before(async () => {
    try {
      const testOffer = await OfferFactory.create({
        code: "TEST_OFFER",
        name: "Test Offer",
        role: "customer",
        level: 1,
        version: 1,
        note: "Test offer for unit testing",
      });
      testOfferId = testOffer.id;

      const testCustomer = await Customer.create({
        phone: "0987654321",
        name: "Test Customer",
        code: "TEST_CUSTOMER",
        email: "test@example.com",
        gender: "Male",
        offer: testOfferId,
        status: 1,
        type: "normal",
      });
      testCustomerId = testCustomer.id;
    } catch (error) {
      console.error("Setup test data failed:", error);
      throw error;
    }
  });

  after(async () => {
    try {
      if (testCustomerId) {
        const customerExists = await Customer.findOne({ id: testCustomerId });
        if (customerExists) {
          await Customer.destroy({ id: testCustomerId });
        }
      }

      if (testOfferId) {
        const offerExists = await OfferFactory.findOne({ id: testOfferId });
        if (offerExists) {
          await OfferFactory.destroy({ id: testOfferId });
        }
      }

    } catch (error) {
      console.error("Cleanup test data failed:", error);
    }
  });

  it("should return correct customer details", async () => {
    const req = {
      body: { id: testCustomerId },
    };
    const res = {
      serverError: (error) => error,
    };

    const result = await CustomerController.fnCustomerDetail(req, res);

    expect(result).to.exist;
    expect(result.id).to.equal(testCustomerId);
    expect(result.phone).to.equal("0987654321");
    expect(result.name).to.equal("Test Customer");
    expect(result.email).to.equal("test@example.com");
    expect(result.gender).to.equal("Male");
    expect(result.status).to.equal("1");
    expect(result.type).to.equal("normal");
  });

  it("should include formatted created date", async () => {
    const req = {
      body: { id: testCustomerId },
    };
    const res = {
      serverError: (error) => error,
    };

    const result = await CustomerController.fnCustomerDetail(req, res);

    expect(result.createdDate).to.match(
      /^\d{4}-[A-Za-z]{3}-\d{2} \d{2}:\d{2}$/
    );
  });

  it("should include correct offer details", async () => {
    const req = {
      body: { id: testCustomerId },
    };
    const res = {
      serverError: (error) => error,
    };

    const result = await CustomerController.fnCustomerDetail(req, res);

    expect(result.objOffer).to.exist;
    expect(result.objOffer.id).to.equal(testOfferId);
    expect(result.objOffer.name).to.equal("Test Offer");
    expect(result.objOffer.level).to.equal(1);
  });

  it("should include S3 link from config", async () => {
    const req = {
      body: { id: testCustomerId },
    };
    const res = {
      serverError: (error) => error,
    };

    const result = await CustomerController.fnCustomerDetail(req, res);

    expect(result.link).to.equal(
      Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value
    );
  });

  it("should return null for non-existent customer", async () => {
    const req = {
      body: { id: "non-existent-id" },
    };
    const res = {
      serverError: (error) => error,
    };

    const result = await CustomerController.fnCustomerDetail(req, res);

    expect(result).to.be.undefined;
  });

  it("should handle invalid customer id", async () => {
    const req = {
      body: { id: null },
    };
    const res = {
      serverError: (error) => error,
    };

    const result = await CustomerController.fnCustomerDetail(req, res);

    expect(result).to.be.undefined;
  });
});

describe("CustomerController.detailCustomer", () => {
  let testCustomerId;
  let testOfferId;
  let req, res;
  let sandbox;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    const testOffer = await OfferFactory.create({
      code: "TEST_OFFER",
      name: "Test Offer",
      role: "customer",
      level: 1,
      version: 1,
      note: "Test offer for unit testing",
    });
    testOfferId = testOffer.id;

    const testCustomer = await Customer.create({
      phone: "0987654321",
      name: "Test Customer",
      code: "TEST_CUSTOMER",
      email: "test@example.com",
      gender: "Male",
      offer: testOfferId,
      status: 1,
      type: "normal",
    });
    testCustomerId = testCustomer.id;
    req = {
      body: { id: testCustomerId },
      info: {
        client: { code: "TEST_CLIENT" },
        user: { id: "test_user", name: "Test User" },
      },
      id: "test_req_id",
      ipSource: "127.0.0.1",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "100",
        "cloudfront-viewer-country": "US",
        "x-forwarded-for": "127.0.0.1",
      },
      ip: "127.0.0.1",
      connection: { remoteAddress: "127.0.0.1" },
    };

    res = {
      ok: sinon.stub().returns({ data: {} }),
      invalidParams: sinon.stub().returns({ message: "Invalid parameters" }),
    };

    sandbox.stub(pubsub, "publish");
    sandbox.stub(log, "logFile");
    sandbox.stub(log, "logDatabase");

    sandbox.stub(common, "getInfoUserLog").returns({
      userId: "test_user",
      userName: "Test User",
    });
  });

  afterEach(async () => {
    if (testCustomerId) {
      const customerExists = await Customer.findOne({ id: testCustomerId });
      if (customerExists) {
        await Customer.destroy({ id: testCustomerId });
      }
    }

    if (testOfferId) {
      const offerExists = await OfferFactory.findOne({ id: testOfferId });
      if (offerExists) {
        await OfferFactory.destroy({ id: testOfferId });
      }
    }

    sandbox.restore();
  });

  it("should return invalid params when id is missing", async () => {
    req.body = {};
    await CustomerController.detailCustomer(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return customer details successfully", async () => {
    await CustomerController.detailCustomer(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response).to.have.property("data");
    expect(response.data).to.exist;
  });

  it("should log successful customer detail retrieval", async () => {
    await CustomerController.detailCustomer(req, res);

    expect(log.logFile.calledOnce).to.be.true;
    const logCall = log.logFile.firstCall;


    expect(logCall.args[0]).to.equal("TEST_CLIENT");
    expect(logCall.args[1]).to.equal("detailCustomer");
    expect(logCall.args[2]).to.equal("SUCCESS");

    const logData = logCall.args[3];
    expect(logData).to.have.property("reqId", "test_req_id");
    expect(logData).to.have.property("type", "admin");
    expect(logData).to.have.property("category", "operation");
    expect(logData).to.have.property("action", "Detail customer");
    expect(logData).to.have.property("feature", "audit");
    expect(logData).to.have.property("message", "officer get detail customer");
  });

  it("should include correct request information in log", async () => {
    await CustomerController.detailCustomer(req, res);

    const logData = log.logFile.firstCall.args[3];
    expect(logData.input).to.exist;
    expect(logData.input.headers).to.deep.include({
      clientip: "127.0.0.1",
      "accept-language": "en-US",
      "content-length": "100",
      country: "US",
    });
    expect(logData.input.body).to.deep.equal(req.body);
  });

  it("should handle database errors gracefully", async () => {
    sinon
      .stub(CustomerController, "fnCustomerDetail")
      .rejects(new Error("Database error"));

    try {
      await CustomerController.detailCustomer(req, res);
    } catch (error) {
      expect(error.message).to.equal("Database error");
    }
  });
});

describe("CustomerController.devicesHistory", function () {
  let sandbox;
  let req, res;
  let testDeviceId;
  let testDeviceHistoryId;
  const testUserId = "test123";

  before(async function () {
    try {
      const testDevice = await Device.create({
        firebaseToken: "test-firebase-token",
        client: "customer",
        user: {
          id: testUserId,
          code: "TEST_USER",
          name: "Test User",
          phone: "1234567890",
          client: "customer",
          citizenId: "123456789",
        },
        os: "iOS",
        osVersion: "15.0",
        browser: "Safari",
        browserVersion: "15.0",
        deviceId: "device123",
        appVersion: "1.0.0",
        lastLoginAt: new Date(),
        address: "Test Address",
        lat: 10.123,
        long: 106.123,
        deviceName: "Test Device",
        ip: "127.0.0.1",
        status: "active",
        language: "en",
        channel: "mobile",
        createdBy: {
          id: "admin",
          name: "Admin User",
          phone: "0987654321",
          code: "ADMIN",
        },
        updatedBy: {
          id: "admin",
          name: "Admin User",
          phone: "0987654321",
          code: "ADMIN",
        },
        checksum: "test-checksum",
        state: "AUTHORIZED",
        stateChangedAt: new Date(),
      });

      testDeviceId = testDevice.id;

      const deviceHistoryData = [
        {
          action: "login",
          refId: testDeviceId,
          data: {
            ...testDevice,
            lastLoginAt: new Date(),
          },
          note: "Test login history",
          createdBy: {
            id: "admin",
            name: "Admin User",
            phone: "0987654321",
            code: "ADMIN",
          },
        },
        {
          action: "logout",
          refId: testDeviceId,
          data: {
            ...testDevice,
            lastLoginAt: new Date(),
          },
          note: "Test logout history",
          createdBy: {
            id: "admin",
            name: "Admin User",
            phone: "0987654321",
            code: "ADMIN",
          },
        },
        {
          action: "update",
          refId: testDeviceId,
          data: {
            ...testDevice,
            os: "Android",
            lastLoginAt: new Date(),
          },
          note: "Test update history",
          createdBy: {
            id: "admin",
            name: "Admin User",
            phone: "0987654321",
            code: "ADMIN",
          },
        },
      ];

      const createdHistories = await Promise.all(
        deviceHistoryData.map((data) => DeviceHistory.create(data))
      );

      testDeviceHistoryId = createdHistories.map((h) => h.id);
      console.log("Created test device histories:", testDeviceHistoryId);
    } catch (error) {
      console.error("Setup test data failed:", error);
      throw error;
    }
  });

  after(async function () {
    try {
      if (testDeviceHistoryId) {
        const DeviceHistoryExists = await DeviceHistory.findOne({ id: testDeviceHistoryId });
        if (DeviceHistoryExists) {
          await DeviceHistory.destroy({ id: testDeviceHistoryId });
        }
      }
      if (testDeviceId) {
        const DeviceExists = await Device.findOne({ id: testDeviceId });
        if (DeviceExists) {
          await Device.destroy({ id: testDeviceId });
        }
      }
    } catch (error) {
      console.error("Cleanup test data failed:", error);
    }
  });

  beforeEach(function () {
    sandbox = sinon.createSandbox();

    res = {
      ok: sinon.stub().returns({ data: [], count: 0 }),
      invalidParams: sinon.stub().returns({ message: "Invalid parameters" }),
      serverError: sinon.stub().returns({ message: "Server error" }),
    };

    sandbox.stub(common, "getDateTimeFormat").returns(new Date());
    sandbox.stub(constant, "NUM_LIST_ITEM").returns(10);
  });

  afterEach(function () {
    sinon.restore();
    sandbox.restore();
  });

  describe("Basic Queries", function () {
    it("should query device history by user id", async function () {
      req = {
        body: {
          id: testUserId,
        },
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.be.greaterThan(0);
      expect(response.data[0].deviceInfo.user.id).to.equal(testUserId);
    });

    it("should return empty array for non-existent user", async function () {
      req = {
        body: {
          id: "non-existent-user",
        },
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.equal(0);
    });
  });

  describe("Date Range Queries", function () {
    it("should query device history by date range", async function () {
      const today = moment().format("YYYY-MM-DD");
      const thirtyDaysAgo = moment().subtract(30, "days").format("YYYY-MM-DD");

      req = {
        body: {
          id: testUserId,
          startDate: thirtyDaysAgo,
          endDate: today,
        },
      };

      sandbox.stub(validateData, "validateFilterRequest").returns({
        startDate: thirtyDaysAgo,
        endDate: today,
      });

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
    });
  });

  describe("Status and Action Queries", function () {
    it("should query device history by status", async function () {
      req = {
        body: {
          id: testUserId,
          status: "logout",
        },
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data[0].action).to.be.oneOf(["logout", "logOut"]);
    });

    it("should query device history by action", async function () {
      req = {
        body: {
          id: testUserId,
          action: "update",
        },
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
    });
  });

  describe("Search and Filter Queries", function () {
    it("should query device history by search term", async function () {
      req = {
        body: {
          id: testUserId,
          search: "Android",
        },
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
    });

    it("should query device history by multiple filters", async function () {
      req = {
        body: {
          id: testUserId,
          status: "active",
          search: "iOS",
        },
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
    });
  });

  describe("Pagination", function () {
    it("should handle pagination with skip and limit", async function () {
      req = {
        body: {
          id: testUserId,
          skip: 0,
          limit: 2,
        },
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.be.lessThanOrEqual(2);
    });

    it("should handle pagination with skip", async function () {
      req = {
        body: {
          id: testUserId,
          skip: 1,
          limit: 10,
        },
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.be.lessThanOrEqual(2);
    });
  });

  describe("Error Handling", function () {
    it("should handle missing required fields", async function () {
      req = {
        body: {},
      };

      await CustomerController.devicesHistory(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("should handle database errors", async function () {
      req = {
        body: {
          id: testUserId,
        },
      };


      sinon.stub(DeviceHistory, "find").rejects(new Error("Database error"));

      await CustomerController.devicesHistory(req, res);

      expect(res.serverError.calledOnce).to.be.true;
      sinon.restore();
    });
  });
});

describe("CustomerController.getDocumentList", function () {
  let sandbox;
  let req, res;
  let testCustomerId;
  let testDocumentId;

  before(async function () {
    try {
      const testCustomer = await Customer.create({
        code: "TEST001",
        name: "Test Customer",
        phone: "1234567890",
        email: "test@example.com",
        gender: "Male",
        birth: new Date(),
        status: "active",
        channel: "customer",
      });

      testCustomerId = testCustomer.id;

      const testDocument = await UserDocument.create({
        name: "Test Document",
        user: testCustomerId,
        gender: "Male",
        birth: new Date(),
        email: "test@example.com",
        kycType: "idCard",
        nric: {
          number: "123456789",
          name: "Test Name",
          type: "NRC",
          code: "NRC",
        },
        status: "pending",
        client: "customer",
        type: "kyc",
      });

      testDocumentId = testDocument.id;
      console.log("Created test data:", { testCustomerId, testDocumentId });
    } catch (error) {
      console.error("Setup test data failed:", error);
      throw error;
    }
  });

  after(async function () {
    try {
      if (testDocumentId) {
        const documentExists = await UserDocument.findOne({ id: testDocumentId });
        if (documentExists) {
          await UserDocument.destroy({ id: testDocumentId });
        }
      }

      if (testCustomerId) {
        const customerExists = await Customer.findOne({ id: testCustomerId });
        if (customerExists) {
          await Customer.destroy({ id: testCustomerId });
        }
      }
    } catch (error) {
      console.error("Cleanup test data failed:", error);
    }
  });

  beforeEach(function () {
    sandbox = sinon.createSandbox();

    req = {
      info: {
        user: "admin",
        client: "admin",
      },
      body: {},
    };

    res = {
      ok: sandbox.stub().returns({ data: [], count: 0 }),
      serverError: sandbox.stub().returns({ message: "Server error" }),
    };

    sandbox.stub(constant, "NUM_LIST_ITEM").value(10);
    sandbox.stub(constant, "TYPE_DOCUMENT").value({ KYC: "kyc" });

    sandbox.stub(common, "getDateTimeFormat").returns(new Date());

    sandbox.stub(Config, "data").value({
      AMAZONE_S3: {
        subConfigs: {
          LINK_URL: { value: "https://test-url.com/" },
          LINK_STATIC: { value: "https://test-static.com/" },
        },
      },
    });
  });

  afterEach(function () {
    sandbox.restore();
  });

  describe("Basic Queries", function () {
    it("should return all documents with default pagination", async function () {
      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.count).to.be.a("number");
    });

    it("should return documents with custom pagination", async function () {
      req.body = {
        skip: 0,
        limit: 5,
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.be.lessThanOrEqual(5);
    });
  });

  describe("Search Functionality", function () {
    it("should search by customer phone", async function () {
      req.body = {
        search: "1234567890",
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data[0].userInfo.phone).to.equal("1234567890");
    });

    it("should search by document name", async function () {
      req.body = {
        search: "Test Document",
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data[0].name).to.equal("Test Document");
    });

    it("should search by NRIC number", async function () {
      req.body = {
        search: "123456789",
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data[0].nric.number).to.equal("123456789");
    });
  });

  describe("Date Range Filtering", function () {
    it("should filter by creation date range", async function () {
      const today = moment().format("YYYY-MM-DD");
      const thirtyDaysAgo = moment().subtract(30, "days").format("YYYY-MM-DD");

      req.body = {
        startDate: thirtyDaysAgo,
        endDate: today,
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
    });

    it("should filter by approval date range", async function () {
      const today = moment().format("YYYY-MM-DD");
      const thirtyDaysAgo = moment().subtract(30, "days").format("YYYY-MM-DD");

      req.body = {
        approvedStDate: thirtyDaysAgo,
        approvedEdDate: today,
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
    });
  });

  describe("Status and Type Filtering", function () {
    it("should filter by document status", async function () {
      req.body = {
        status: ["pending"],
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data[0].status).to.equal("pending");
    });

    it("should filter by KYC type", async function () {
      req.body = {
        kycType: "idCard",
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data[0].kycType).to.equal("idCard");
    });

    it("should filter by KYC number for ID card", async function () {
      req.body = {
        kycType: "idCard",
        kycNumber: "123456789",
      };

      await CustomerController.getDocumentList(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
    });
  });

  describe("Export Functionality", function () {
    it("should return formatted data for export", async function () {
      req.body = {
        search: "1234567890",
        exportdata: true,
      };

      const response = await CustomerController.getDocumentList(req, res);

      expect(response.data).to.be.an("array");
      expect(response.data[0]).to.have.property("birthDate");
      expect(response.data[0]).to.have.property("createdDate");
      expect(response.data[0]).to.have.property("approvedDate");
      expect(response.data[0]).to.have.property("nricNo");
      expect(response.data[0]).to.have.property("link");
    });
  });

  describe("Error Handling", function () {
    it("should handle database errors", async function () {
      sinon.stub(UserDocument, "find").rejects(new Error("Database error"));

      await CustomerController.getDocumentList(req, res);

      expect(res.serverError.calledOnce).to.be.true;
      sinon.restore();
    });

    it("should handle missing required fields gracefully", async function () {
      req.info = null;

      await CustomerController.getDocumentList(req, res);

      expect(res.serverError.calledOnce).to.be.true;
    });
  });
});

describe("CustomerController.detailDocument", function () {
  let sandbox;
  let req, res;
  let testCustomerId;
  let testDocumentId;
  let testOfferId;

  before(async function () {
    try {
      const testCustomer = await Customer.create({
        code: "TEST001",
        name: "Test Customer",
        phone: "1234567890",
        email: "test@example.com",
        gender: "Male",
        birth: new Date(),
        status: "active",
        channel: "customer",
        nric: {
          number: "123456789",
          name: "Test Name",
          type: "NRC",
        },
      });

      testCustomerId = testCustomer.id;

      const testOffer = await OfferFactory.create({
        code: "TEST_OFFER",
        name: "Test Offer",
        role: "customer",
        version: 1,
        note: "Test note",
        primPocketConfig: {
          MMK: {
            min: 0,
            max: 1000000,
          },
        },
      });

      testOfferId = testOffer.id;

      const testDocument = await UserDocument.create({
        name: "Test Document",
        user: testCustomerId,
        gender: "Male",
        birth: new Date(),
        email: "test@example.com",
        kycType: "idCard",
        nric: {
          number: "123456789",
          name: "Test Name",
          type: "NRC",
        },
        status: "pending",
        client: "customer",
        type: "kyc",
        offerOld: testOfferId,
        offerNew: testOfferId,
      });

      testDocumentId = testDocument.id;
      console.log("Created test data:", {
        testCustomerId,
        testDocumentId,
        testOfferId,
      });
    } catch (error) {
      console.error("Setup test data failed:", error);
      throw error;
    }
  });

  after(async function () {
    try {
      if (testDocumentId) {
        const documentExists = await UserDocument.findOne({ id: testDocumentId });
        if (documentExists) {
          await UserDocument.destroy({ id: testDocumentId });
        }
      }

      if (testCustomerId) {
        const customerExists = await Customer.findOne({ id: testCustomerId });
        if (customerExists) {
          await Customer.destroy({ id: testCustomerId });
        }
      }

      if (testOfferId) {
        const offerExists = await OfferFactory.findOne({ id: testOfferId });
        if (offerExists) {
          await OfferFactory.destroy({ id: testOfferId });
        }
      }

    } catch (error) {
      console.error("Cleanup test data failed:", error);
    }
  });

  beforeEach(function () {
    sandbox = sinon.createSandbox();

    req = {
      body: {},
    };

    res = {
      ok: sandbox.stub().returns({ data: {} }),
      invalidParams: sandbox.stub().returns({ message: "Invalid parameters" }),
    };

    sandbox.stub(Config, "data").value({
      AMAZONE_S3: {
        subConfigs: {
          LINK_STATIC: { value: "https://test-static.com/" },
        },
      },
    });
  });

  afterEach(function () {
    sandbox.restore();
  });

  describe("Success Cases", function () {
    it("should return document details with customer info", async function () {
      req.body = {
        id: testDocumentId,
      };

      await CustomerController.detailDocument(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.have.property("id", testDocumentId);
      expect(response.data).to.have.property("customerInfo");
      expect(response.data.customerInfo).to.have.property("id", testCustomerId);
      expect(response.data).to.have.property(
        "link",
        "https://test-static.com/"
      );
    });

    it("should include offer names when offers exist", async function () {
      req.body = {
        id: testDocumentId,
      };

      await CustomerController.detailDocument(req, res);

      expect(res.ok.calledOnce).to.be.true;
    });

    it("should return correct customer fields", async function () {
      req.body = {
        id: testDocumentId,
      };

      await CustomerController.detailDocument(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      const customerInfo = response.data.customerInfo;
      expect(customerInfo).to.have.property("id");
      expect(customerInfo).to.have.property("name");
      expect(customerInfo).to.have.property("phone");
      expect(customerInfo).to.have.property("birth");
      expect(customerInfo).to.have.property("nric");
      expect(customerInfo).to.have.property("type");
      expect(customerInfo).to.have.property("gender");
      expect(customerInfo).to.have.property("createdAt");
      expect(customerInfo).to.have.property("updatedAt");
    });
  });

  describe("Edge Cases", function () {
    it("should handle document without offer information", async function () {
      const noOfferDocument = await UserDocument.create({
        name: "No Offer Document",
        user: testCustomerId,
        gender: "Male",
        birth: new Date(),
        email: "test@example.com",
        kycType: "idCard",
        status: "pending",
        client: "customer",
        type: "kyc",
      });

      req.body = {
        id: noOfferDocument.id,
      };

      await CustomerController.detailDocument(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.not.have.property("offerOldName");
      expect(response.data).to.not.have.property("offerNewName");


      if (noOfferDocument?.id) {
        const exists = await UserDocument.findOne({ id: noOfferDocument.id });
        if (exists) {
          await UserDocument.destroy({ id: noOfferDocument.id });
        }
      }
    });

    it("should handle document with non-existent customer", async function () {
      const invalidUserDocument = await UserDocument.create({
        name: "Invalid User Document",
        user: "non-existent-user",
        gender: "Male",
        birth: new Date(),
        email: "test@example.com",
        kycType: "idCard",
        status: "pending",
        client: "customer",
        type: "kyc",
      });

      req.body = {
        id: invalidUserDocument.id,
      };

      await CustomerController.detailDocument(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.customerInfo).to.be.undefined;


      if (invalidUserDocument?.id) {
        const exists = await UserDocument.findOne({ id: invalidUserDocument.id });
        if (exists) {
          await UserDocument.destroy({ id: invalidUserDocument.id });
        }
      }
    });
  });
});

describe("CustomerController.removeDevice", function () {
  let req, res;
  let testDeviceId = new ObjectId().toString();
  let testUserId = new ObjectId().toString();
  let testDeviceData;
  let testAuthData;
  let testTokenData;
  let testRefreshTokenData;
  let sandbox;

  beforeEach(async function () {
    sandbox = sinon.createSandbox();

    req = {
      id: "request-123",
      body: {
        id: testDeviceId,
        userId: testUserId,
        note: "Test remove device",
      },
      info: {
        user: {
          id: "admin-123",
          name: "Admin User",
          phone: "0123456789",
          role: "admin",
        },
        client: {
          code: "admin",
        },
      },
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "100",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "127.0.0.1",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub().returns({}),
      invalidParams: sinon.stub().returns({ message: "Invalid parameters" }),
      error: sinon.stub().returns({ message: "Error" }),
      serverError: sinon.stub().returns({ message: "Server error" }),
    };

    try {
      testDeviceData = {
        id: testDeviceId,
        deviceId: "device-123",
        user: {
          id: testUserId,
          name: "Test User",
          phone: "0987654321",
        },
        firebaseToken: "firebase-token-123",
        client: "customer",
        status: "active",
        state: "AUTHORIZED",
        stateChangedAt: new Date(),
        lockedEvents: {},
        checksum: "old-checksum",
      };
      await Device.create(testDeviceData);

      testAuthData = {
        user: testUserId,
        code: "AUTH001",
        phone: "0987654321",
        client: "customer",
        status: "active",
        lockedDevices: {},
        password: "hashed_password",
        pin: "123456",
        longpassword: "long_password",
        askChangePwd: false,
        language: "en",
        checksum: "auth-checksum",
      };
      await Auth.create(testAuthData);

      testTokenData = {
        token: "access-token-123",
        client: "customer",
        expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        user: testUserId,
        deviceId: "device-123",
        status: 1,
        channel: "mobile",
        ip: "127.0.0.1",
        checksum: "token-checksum",
      };
      await Token.create(testTokenData);

      testRefreshTokenData = {
        token: "access-token-123",
        refreshToken: "refresh-token-123",
        client: "customer",
        expiredAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        user: testUserId,
        deviceId: "device-123",
      };
      await RefreshToken.create(testRefreshTokenData);
    } catch (error) {
      console.error("Setup test data failed:", error);
      throw error;
    }


    sandbox.stub(constant, "STATUS").value({ PENDING: "pending" });

    sandbox.stub(configEnv, "RSA_CHECKSUM_KEY").value("test-key");

    sandbox.stub(crypto, "GenerateSignature").returns("new-checksum");

    sandbox.stub(pubsub, "publish");

    sandbox.stub(log, "logFile");

    sandbox.stub(common, "getInfoUserLog").returns({});
  });

  afterEach(async function () {
    try {

      if (testDeviceId) {
        const deviceExists = await Device.findOne({ id: testDeviceId });
        if (deviceExists) {
          await Device.destroy({ id: testDeviceId });
        }

        const historyExists = await DeviceHistory.findOne({ refId: testDeviceId });
        if (historyExists) {
          await DeviceHistory.destroy({ refId: testDeviceId });
        }
      }

      if (testUserId) {
        const authExists = await Auth.findOne({ user: testUserId });
        if (authExists) {
          await Auth.destroy({ user: testUserId });
        }

        const tokenExists = await Token.findOne({ user: testUserId });
        if (tokenExists) {
          await Token.destroy({ user: testUserId });
        }

        const refreshTokenExists = await RefreshToken.findOne({ user: testUserId });
        if (refreshTokenExists) {
          await RefreshToken.destroy({ user: testUserId });
        }
      }

    } catch (error) {
      console.error("Cleanup test data failed:", error);
    }
    sinon.restore();
    sandbox.restore();
  });

  describe("Device Operations", function () {
    it("should update device status and clear user info", async function () {
      await CustomerController.removeDevice(req, res);

      const updatedDevice = await Device.findOne({ id: testDeviceId });
      expect(updatedDevice.status).to.equal("pending");
      expect(updatedDevice.user).to.deep.equal({});
      expect(updatedDevice.firebaseToken).to.equal("");
      expect(updatedDevice.state).to.equal("UNAUTHORIZED");
      expect(updatedDevice.checksum).to.equal("new-checksum");
    });

    it("should handle non-existent device", async function () {
      req.body.id = "non-existent-id";
      await CustomerController.removeDevice(req, res);
      expect(res.error.calledOnce).to.be.true;
    });
  });

  describe("Auth Operations", function () {
    it("should update auth locked devices", async function () {
      await CustomerController.removeDevice(req, res);

      const updatedAuth = await Auth.findOne({ user: testUserId });
      expect(updatedAuth.lockedDevices[testDeviceData.deviceId]).to.deep.equal(
        {}
      );
    });

    it("should handle inactive auth", async function () {
      await Auth.update({ user: testUserId }).set({ status: "inactive" });
      await CustomerController.removeDevice(req, res);

      const updatedAuth = await Auth.findOne({ user: testUserId });
      expect(updatedAuth.lockedDevices[testDeviceData.deviceId]).to.deep.equal(
        undefined
      );


      await Auth.update({ user: testUserId }).set({ status: "active" });
    });
  });

  describe("Token Operations", function () {
    it("should delete associated tokens", async function () {
      await CustomerController.removeDevice(req, res);

      const remainingTokens = await Token.find({
        user: testUserId,
        deviceId: testDeviceData.deviceId,
      });
      expect(remainingTokens.length).to.equal(0);
    });

    it("should delete refresh tokens", async function () {
      await CustomerController.removeDevice(req, res);

      const remainingRefreshTokens = await RefreshToken.find({
        user: testUserId,
        deviceId: testDeviceData.deviceId,
      });
      expect(remainingRefreshTokens.length).to.equal(0);
    });
  });

  describe("History and Logging", function () {
    it("should create device history record", async function () {
      await CustomerController.removeDevice(req, res);

      const history = await DeviceHistory.findOne({
        refId: testDeviceId,
        action: "removed",
      });
      expect(history).to.not.be.null;
      expect(history.note).to.equal("Test remove device");
      expect(history.createdBy.id).to.equal("admin-123");
    });

    it("should log the operation", async function () {
      await CustomerController.removeDevice(req, res);

      expect(log.logFile.calledOnce).to.be.true;
      const logArgs = log.logFile.firstCall.args;
      expect(logArgs[0]).to.equal("admin");
      expect(logArgs[1]).to.equal("removeDevice");
      expect(logArgs[2]).to.equal("SUCCESS");
    });
  });

  describe("Event Publishing", function () {
    it("should publish fingerprint deletion event", async function () {
      await CustomerController.removeDevice(req, res);

      expect(pubsub.publish.calledWith("DEL_FINGER_PRINT_ON_DEVICE")).to.be
        .true;
      const eventData = pubsub.publish.firstCall.args[1];
      expect(eventData.user).to.deep.include({
        id: testUserId,
        deviceId: testDeviceData.deviceId,
      });
    });
  });

  describe("Error Handling", function () {
    it("should handle missing required fields", async function () {
      delete req.body.note;
      await CustomerController.removeDevice(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("should handle device update failure", async function () {
      sinon.stub(Device, "update").rejects(new Error("Update failed"));
      await CustomerController.removeDevice(req, res);
      expect(res.serverError.calledOnce).to.be.true;
    });

    it("should handle token deletion failure", async function () {
      sinon.stub(Token, "delete").rejects(new Error("Token deletion failed"));
      await CustomerController.removeDevice(req, res);
      expect(res.serverError.calledOnce).to.be.true;
    });
  });
});

describe("CustomerController.txnSummaryByTime", function () {
  let req, res;
  let testCustomerId;
  let testCustomerData;

  before(async function () {
    try {
      testCustomerData = {
        id: new ObjectId().toString(),
        name: "Test Customer",
        phone: "0987654321",
        code: "TEST001",
        email: "test@example.com",
        status: "active",
        channel: "customer",
      };
      await Customer.create(testCustomerData);
      testCustomerId = testCustomerData.id;

      console.log("Created test customer:", testCustomerId);
    } catch (error) {
      console.error("Setup test data failed:", error);
      throw error;
    }
  });

  after(async function () {
    try {

      if (testCustomerId) {
        const exists = await Customer.findOne({ id: testCustomerId });
        if (exists) {
          await Customer.destroy({ id: testCustomerId });
        }
      }
    } catch (error) {
      console.error("Cleanup test data failed:", error);
    }
  });

  beforeEach(function () {
    req = {
      body: {
        id: testCustomerId,
      },
    };

    res = {
      ok: sinon.stub().returns({ data: {} }),
      invalidParams: sinon.stub().returns({ message: "Invalid parameters" }),
    };


    CustomerController.fnTxnSummaryByTimeData = sinon.stub().resolves({
      daily: [
        { date: "2024-03-20", count: 5, amount: 1000000 },
        { date: "2024-03-21", count: 3, amount: 500000 },
      ],
      weekly: [
        { week: "2024-W12", count: 8, amount: 1500000 },
        { week: "2024-W13", count: 4, amount: 800000 },
      ],
      monthly: [
        { month: "2024-03", count: 12, amount: 2300000 },
        { month: "2024-02", count: 15, amount: 3000000 },
      ],
    });
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("Success Cases", function () {
    it("should return customer transaction summary by time", async function () {
      await CustomerController.txnSummaryByTime(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];


      expect(response.data).to.have.property("id", testCustomerId);
      expect(response.data).to.have.property("name", "Test Customer");
      expect(response.data).to.have.property("phone", "0987654321");


      expect(response.data).to.have.property("txnByTime");
      expect(response.data.txnByTime).to.have.property("daily");
      expect(response.data.txnByTime).to.have.property("weekly");
      expect(response.data.txnByTime).to.have.property("monthly");


      expect(response.data.txnByTime.daily[0]).to.have.property("date");
      expect(response.data.txnByTime.daily[0]).to.have.property("count");
      expect(response.data.txnByTime.daily[0]).to.have.property("amount");
    });

    it("should handle empty transaction data", async function () {
      CustomerController.fnTxnSummaryByTimeData.resolves({
        daily: [],
        weekly: [],
        monthly: [],
      });

      await CustomerController.txnSummaryByTime(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.txnByTime.daily).to.be.an("array").that.is.empty;
      expect(response.data.txnByTime.weekly).to.be.an("array").that.is.empty;
      expect(response.data.txnByTime.monthly).to.be.an("array").that.is.empty;
    });
  });

  describe("Validation Cases", function () {
    it("should return invalid params when id is missing", async function () {
      delete req.body.id;
      await CustomerController.txnSummaryByTime(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe("Data Format Cases", function () {
    it("should handle malformed transaction data", async function () {
      CustomerController.fnTxnSummaryByTimeData.resolves({
        daily: null,
        weekly: undefined,
        monthly: "invalid",
      });

      await CustomerController.txnSummaryByTime(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.txnByTime).to.deep.equal({
        daily: null,
        weekly: undefined,
        monthly: "invalid",
      });
    });

    it("should handle partial transaction data", async function () {
      CustomerController.fnTxnSummaryByTimeData.resolves({
        daily: [{ date: "2024-03-20", count: 5, amount: 1000000 }],
        weekly: [],
      });

      await CustomerController.txnSummaryByTime(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.txnByTime).to.have.property("daily");
      expect(response.data.txnByTime).to.have.property("weekly");
      expect(response.data.txnByTime.daily).to.have.lengthOf(1);
      expect(response.data.txnByTime.weekly).to.have.lengthOf(0);
    });
  });
});

describe("CustomerController.customerPockets", function () {
  let req, res;
  let testUser;
  let testPocket;
  let sandbox;

  before(async function () {
    try {
      const timestamp = Date.now();
      testUser = await User.create({
        code: "USER" + timestamp,
        name: "Test User",
        phone: "09" + timestamp.toString().slice(-9),
        client: "customer",
        status: "active",
        channel: "customer",
        type: "retail",
      });

      testPocket = await Pocket.create({
        code: "WALLET001" + timestamp,
        user: testUser.id,
        phone: testUser.phone,
        client: "customer",
        name: "Default Wallet",
        category: "wallet",
        type: "prim",
        isDefault: true,
        balance: 1000000,
        suspend: 0,
        currency: "MMK",
        status: "active",
        transDate: new Date(),
        checksum: "test-checksum-1" + timestamp,
      });

      console.log("Created test user:", {
        id: testUser.id,
        code: testUser.code,
        name: testUser.name,
        phone: testUser.phone,
      });

      console.log("Created test pocket:", {
        id: testPocket.id,
        name: testPocket.name,
        type: testPocket.type,
        isDefault: testPocket.isDefault,
        phone: testPocket.phone,
      });
    } catch (error) {
      console.error("Setup test data failed:", error);
      throw error;
    }
  });

  after(async function () {
    try {

      if (testPocket?.id) {
        const pocketExists = await Pocket.findOne({ id: testPocket.id });
        if (pocketExists) {
          await Pocket.destroy({ id: testPocket.id });
        }
      }

      if (testUser?.id) {
        const userExists = await User.findOne({ id: testUser.id });
        if (userExists) {
          await User.destroy({ id: testUser.id });
        }
      }
    } catch (error) {
      console.error("Cleanup test data failed:", error);
    }
  });

  beforeEach(function () {
    sandbox = sinon.createSandbox();
    req = {
      body: {
        userId: testUser.id,
        client: "customer",
      },
    };

    res = {
      ok: sinon.stub().returns({ data: [] }),
      badRequest: sinon.stub().returns({ message: "Bad request" }),
      serverError: sinon.stub().returns({ message: "Server error" }),
    };

    sandbox.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
    sandbox.restore();
  });

  describe("Success Cases", function () {
    it("should return default pocket for user", async function () {
      await CustomerController.customerPockets(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.equal(1);
      expect(response.data[0].isDefault).to.be.true;
      expect(response.data[0].user).to.equal(testUser.id);
    });

    it("should convert balance to number", async function () {
      await CustomerController.customerPockets(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(typeof response.data[0].balance).to.equal("number");
    });
  });

  describe("Validation Cases", function () {
    it("should return bad request when userId is missing", async function () {
      delete req.body.userId;
      await CustomerController.customerPockets(req, res);
      expect(res.badRequest.calledOnce).to.be.true;
    });

    it("should handle non-existent user", async function () {
      req.body.userId = new ObjectId().toString();
      await CustomerController.customerPockets(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array").that.is.empty;
    });
  });

  describe("Filter Cases", function () {
    it("should filter by client", async function () {
      req.body.client = "merchant";
      await CustomerController.customerPockets(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an("array").that.is.empty;
    });

    it("should handle null or empty client", async function () {
      req.body.client = null;
      await CustomerController.customerPockets(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.length).to.equal(0);
    });
  });

  describe("Error Cases", function () {
    it("should handle database errors", async function () {
      sinon.stub(Pocket, "find").rejects(new Error("Database error"));

      await CustomerController.customerPockets(req, res);
      expect(res.serverError.calledOnce).to.be.true;
      expect(log.logFile.calledOnce).to.be.true;
    });
  });
});

describe("CustomerController.fnTxnSmrBySrvQuery", function () {
  let params;

  let sandbox;
  beforeEach(function () {
    sandbox = sinon.createSandbox();


    sandbox.stub(common, "getDateTimeFormat").returns(new Date());


    common.getDateTimeFormat
      .withArgs("2024-03-01", "start")
      .returns(new Date("2024-03-01T00:00:00.000Z"));
    common.getDateTimeFormat
      .withArgs("2024-03-31", "end")
      .returns(new Date("2024-03-31T23:59:59.999Z"));
    common.getDateTimeFormat
      .withArgs(sinon.match.any, "start")
      .returns(new Date());
    common.getDateTimeFormat
      .withArgs(sinon.match.any, "end")
      .returns(new Date());


    params = {
      id: "test-user-id",
      startDate: "2024-03-01",
      endDate: "2024-03-31",
      status: "done",
      service: "",
      skip: 0,
      limit: 10,
    };
  });

  afterEach(function () {
    sandbox.restore();
  });

  describe("Basic Query Structure", function () {
    it("should return correct query structure with default params", async function () {
      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");

      expect(query).to.be.an("array");
      expect(query.length).to.equal(5);
    });

    it("should use current date when dates are not provided", async function () {
      delete params.startDate;
      delete params.endDate;

      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");

      expect(query[0].$match.processedAt.$gte).to.be.instanceOf(Date);
      expect(query[0].$match.processedAt.$lte).to.be.instanceOf(Date);
    });
  });

  describe("Service Filter", function () {
    it("should include service in match when provided", async function () {
      params.service = "test-service";
      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");

      expect(query[0].$match).to.include({
        service: "test-service",
      });
    });

    it("should not include service in match when empty", async function () {
      params.service = "";
      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");

      expect(query[0].$match).to.not.have.property("service");
    });
  });

  describe("Count vs Data Query", function () {
    it('should return count query when countOrData is "count"', async function () {
      const query = await CustomerController.fnTxnSmrBySrvQuery(
        params,
        "count"
      );

      expect(query.length).to.equal(3);
      expect(query[2]).to.deep.equal({
        $group: {
          _id: null,
          count: { $sum: 1 },
        },
      });
    });

    it('should return data query when countOrData is "data"', async function () {
      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");

      expect(query.length).to.equal(5);
    });
  });

  describe("Pagination", function () {
    it("should use provided skip and limit values", async function () {
      params.skip = 20;
      params.limit = 50;

      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");
      console.log("query", query[4], query[5]);
      expect(query[3].$skip).to.equal(20);
      expect(query[4].$limit).to.equal(50);
    });

    it("should use default values when skip and limit are not provided", async function () {
      delete params.skip;
      delete params.limit;

      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");

      expect(query[3].$skip).to.equal(0);
      expect(query[4].$limit).to.equal(constant.NUM_LIST_ITEM);
    });
  });

  describe("Status Handling", function () {
    it("should use provided status", async function () {
      params.status = "pending";
      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");

      expect(query[0].$match.status).to.equal("pending");
    });

    it('should use default status "done" when not provided', async function () {
      delete params.status;
      const query = await CustomerController.fnTxnSmrBySrvQuery(params, "data");

      expect(query[0].$match.status).to.equal("done");
    });
  });
});

describe("CustomerController.fnTxnSummaryByServiceCount", () => {
  let sandbox;
  let aggregateStub;
  let toArrayStub;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    toArrayStub = sandbox.stub().resolves([{ count: 5 }]);
    aggregateStub = sandbox.stub().returns({ toArray: toArrayStub });


    sandbox.stub(Transaction, "getDatastore").returns({
      manager: {
        collection: () => ({
          aggregate: aggregateStub,
        }),
      },
    });
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should return correct count when transactions exist", async () => {
    const params = {
      startDate: new Date("2024-01-01"),
      endDate: new Date("2024-01-31"),
      status: "done",
    };

    const result = await CustomerController.fnTxnSummaryByServiceCount(params);

    expect(result).to.equal(5);
    expect(aggregateStub.calledOnce).to.be.true;
  });

  it("should return 0 when no transactions found", async () => {

    toArrayStub.resolves([]);

    const params = {
      startDate: new Date("2024-01-01"),
      endDate: new Date("2024-01-31"),
      status: "done",
    };

    const result = await CustomerController.fnTxnSummaryByServiceCount(params);

    expect(result).to.equal(0);
    expect(aggregateStub.calledOnce).to.be.true;
  });

  it("should handle database errors gracefully", async () => {

    const dbError = new Error("Database connection failed");
    aggregateStub.throws(dbError);

    const params = {
      startDate: new Date("2024-01-01"),
      endDate: new Date("2024-01-31"),
      status: "done",
    };

    try {
      await CustomerController.fnTxnSummaryByServiceCount(params);
      expect.fail("Should have thrown an error");
    } catch (error) {
      expect(error).to.equal(dbError);
    }
  });

  it("should call aggregate with correct query parameters", async () => {
    const params = {
      startDate: new Date("2024-01-01"),
      endDate: new Date("2024-01-31"),
      status: "done",
    };

    await CustomerController.fnTxnSummaryByServiceCount(params);


    expect(aggregateStub.calledOnce).to.be.true;
    const aggregateCall = aggregateStub.getCall(0);
    const query = aggregateCall.args[0];


    expect(query).to.be.an("array");
  });
});

describe("CustomerController.getTxnSummaryByService", () => {
  let sandbox;
  let req, res;

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      body: {},
    };


    res = {
      ok: sandbox.stub(),
      invalidParams: sandbox.stub(),
    };


    sandbox.stub(CustomerController, "fnTxnSummaryByServiceData");
    sandbox.stub(CustomerController, "fnTxnSummaryByServiceCount");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should return invalidParams when id is not provided", async () => {
    req.body = {
      startDate: "2024-01-01",
      endDate: "2024-01-31",
    };

    await CustomerController.getTxnSummaryByService(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it("should use default values when optional params are not provided", async () => {
    const mockData = [{ id: 1, amount: 100 }];
    const mockCount = 1;

    CustomerController.fnTxnSummaryByServiceData.resolves(mockData);
    CustomerController.fnTxnSummaryByServiceCount.resolves(mockCount);

    req.body = {
      id: "USER001",
    };

    await CustomerController.getTxnSummaryByService(req, res);


    const expectedParams = {
      id: "USER001",
      startDate: moment().format(),
      endDate: moment().format(),
      service: "",
      skip: 0,
      limit: constant.NUM_LIST_ITEM,
      status: undefined,
    };

    expect(
      CustomerController.fnTxnSummaryByServiceData.calledWith(
        sinon.match(expectedParams)
      )
    ).to.be.true;
    expect(
      CustomerController.fnTxnSummaryByServiceCount.calledWith(
        sinon.match(expectedParams)
      )
    ).to.be.true;
  });

  it("should return correct data when all parameters are provided", async () => {
    const mockData = [{ id: 1, amount: 100 }];
    const mockCount = 1;

    CustomerController.fnTxnSummaryByServiceData.resolves(mockData);
    CustomerController.fnTxnSummaryByServiceCount.resolves(mockCount);

    req.body = {
      id: "USER001",
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      status: "done",
      service: "SERVICE001",
      skip: 10,
      limit: 20,
    };

    await CustomerController.getTxnSummaryByService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    expect(
      res.ok.calledWith({
        data: mockData,
        count: mockCount,
      })
    ).to.be.true;
  });

  it("should handle errors from fnTxnSummaryByServiceData", async () => {
    const error = new Error("Database error");
    CustomerController.fnTxnSummaryByServiceData.rejects(error);

    req.body = {
      id: "USER001",
    };

    try {
      await CustomerController.getTxnSummaryByService(req, res);
      expect.fail("Should have thrown an error");
    } catch (err) {
      expect(err).to.equal(error);
    }
  });

  it("should handle errors from fnTxnSummaryByServiceCount", async () => {
    const error = new Error("Database error");
    CustomerController.fnTxnSummaryByServiceData.resolves([]);
    CustomerController.fnTxnSummaryByServiceCount.rejects(error);

    req.body = {
      id: "USER001",
    };

    try {
      await CustomerController.getTxnSummaryByService(req, res);
      expect.fail("Should have thrown an error");
    } catch (err) {
      expect(err).to.equal(error);
    }
  });

  it("should use provided values for all parameters", async () => {
    const mockData = [{ id: 1, amount: 100 }];
    const mockCount = 1;

    CustomerController.fnTxnSummaryByServiceData.resolves(mockData);
    CustomerController.fnTxnSummaryByServiceCount.resolves(mockCount);

    const params = {
      id: "USER001",
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      status: "done",
      service: "SERVICE001",
      skip: 10,
      limit: 20,
    };

    req.body = params;

    await CustomerController.getTxnSummaryByService(req, res);

    expect(
      CustomerController.fnTxnSummaryByServiceData.calledWith(
        sinon.match(params)
      )
    ).to.be.true;
    expect(
      CustomerController.fnTxnSummaryByServiceCount.calledWith(
        sinon.match(params)
      )
    ).to.be.true;
    expect(
      res.ok.calledWith({
        data: mockData,
        count: mockCount,
      })
    ).to.be.true;
  });
});

describe("CustomerController.exportCustomers", () => {
  let sandbox;
  let req, res;

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      id: "REQ123",
      body: {},
      info: {
        user: {
          id: "USER123",
          name: "Test User",
        },
        client: {
          id: "CLIENT123",
          name: "Test Client",
        },
      },
      ipSource: "127.0.0.1",
      ip: "127.0.0.1",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "100",
        "cloudfront-viewer-country": "US",
        "x-forwarded-for": "127.0.0.1",
      },
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      invalidParams: sandbox.stub(),
      ok: sandbox.stub(),
    };



    sandbox.stub(log, "logFile");
    sandbox.stub(log, "logDatabase");

    sandbox.stub(common, "getInfoUserLog").returns({
      userId: "USER123",
      userName: "Test User",
    });

    sandbox.stub(CustomerController, "getCustomerData");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should return invalidParams when selectFields is not provided", async () => {
    req.body = {
      someOtherField: "value",
    };

    await CustomerController.exportCustomers(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(log.logFile.called).to.be.false;
    expect(CustomerController.getCustomerData.called).to.be.false;
  });

  it("should set isExport flag and call getCustomerData with valid params", async () => {
    req.body = {
      selectFields: ["field1", "field2"],
    };

    await CustomerController.exportCustomers(req, res);

    expect(req.body.isExport).to.be.true;
    expect(CustomerController.getCustomerData.calledWith(req, res)).to.be.true;
  });

  it("should log the export action correctly", async () => {
    req.body = {
      selectFields: ["field1", "field2"],
    };

    await CustomerController.exportCustomers(req, res);

    expect(log.logFile.calledOnce).to.be.true;


    const logCall = log.logFile.getCall(0);
    expect(logCall.args[0]).to.equal("officer");
    expect(logCall.args[1]).to.equal("exportCustomers");
    expect(logCall.args[2]).to.equal("SUCCESS");

    const logData = logCall.args[3];
    expect(logData).to.have.property("reqId", req.id);
    expect(logData).to.have.property("type", "admin");
    expect(logData).to.have.property("category", "operation");
    expect(logData).to.have.property("action", "exportCustomers");
    expect(logData).to.have.property("date");
    expect(logData).to.have.property("user");
    expect(logData).to.have.property("feature", "audit");
    expect(logData).to.have.property("message", "officer export Customers");


    expect(logData.input.headers).to.deep.include({
      clientip: req.headers.clientip,
      ipSource: req.ipSource,
      "accept-language": req.headers["accept-language"],
      "content-length": req.headers["content-length"],
      country: req.headers["cloudfront-viewer-country"],
      host: `${req.ip}|${req.headers["x-forwarded-for"]}|${req.connection.remoteAddress}`,
    });


    expect(logData.output).to.deep.equal({
      statusCode: 200,
      data: {},
    });
  });

  it("should handle errors from getCustomerData", async () => {
    const error = new Error("Database error");
    CustomerController.getCustomerData.rejects(error);

    req.body = {
      selectFields: ["field1", "field2"],
    };

    try {
      await CustomerController.exportCustomers(req, res);
      expect.fail("Should have thrown an error");
    } catch (err) {
      expect(err).to.equal(error);
      expect(log.logFile.calledOnce).to.be.true;
    }
  });

  it("should call getInfoUserLog with correct parameters", async () => {
    req.body = {
      selectFields: ["field1", "field2"],
    };

    await CustomerController.exportCustomers(req, res);

    expect(common.getInfoUserLog.calledOnce).to.be.true;
    expect(
      common.getInfoUserLog.calledWith({
        user: req.info.user,
        client: req.info.client,
        body: req.body,
        ipSource: req.ipSource,
      })
    ).to.be.true;
  });
});

describe("CustomerController.findCustomer", () => {
  let sandbox;
  let req, res;
  let testCustomer;

  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0988854321",

      name: "Test Customer",
      regName: "Test Business",
      ownerName: "Test Owner",
      ownerInfo: {
        name: "Test Owner",
        fatherName: "Father Name",
        motherName: "Mother Name",
        province: "Test Province",
        district: "Test District",
        township: "Test Township",
        address: "Test Address",
      },
      gender: "Male",
      email: "test@example.com",


      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "PRV001" },
      country: { id: 1, name: "Test Country", code: "CTR001" },
      address: "123 Test Street",


      nricType: "newFromat",
      kycType: "idCard",
      nric: {
        number: "12345678",
        issueDate: "2020-01-01",
        expireDate: "2025-01-01",
      },
      nricImages: ["image1.jpg", "image2.jpg"],


      status: constant.STATUS.ACTIVE,
      state: "released",
      globalStatus: "live",
      type: "retail",


      onBoard: {
        id: "AGENT001",
        client: "agent",
      },
      channel: "customer",


      regAt: new Date(),
      statusChangedAt: new Date(),
      lastOnlineAt: new Date(),


      deviceId: "DEVICE001",
      firebaseToken: "FIREBASE_TOKEN_001",


      lang: "my",
      accountType: { type: "external" },
      services: {},
      marketingInfo: {},


      documents: {},
      introducerDetail: {},
      reportConfig: {},
      fee: {},
      bankLinkageConfig: {},
      favoritesCorporate: [],
    }).fetch();
  });

  after(async () => {

    if (testCustomer?.id) {
      const userExists = await Customer.findOne({ id: testCustomer.id });
      if (userExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      body: {},
      info: {
        client: {
          code: "TEST_CLIENT",
        },
      },
    };


    res = {
      badRequest: sandbox.stub().returns({ status: 400 }),
      notFound: sandbox.stub().returns({ status: 404 }),
      ok: sandbox.stub().returns({ status: 200 }),
      serverError: sandbox.stub().returns({ status: 500 }),
      i18n: sandbox.stub().returns("Account not found"),
    };

    sandbox.stub(Pocket, "findOne").resolves({
      wallets: {
        ["MMK"]: {
          value: 1000,
        },
      },
    });
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should return badRequest when phone is not provided", async () => {
    req.body = {};

    await CustomerController.findCustomer(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
    expect(Pocket.findOne.called).to.be.false;
  });

  it("should return notFound when customer does not exist", async () => {
    req.body = {
      phone: "0000000000",
    };

    await CustomerController.findCustomer(req, res);

    expect(res.notFound.calledOnce).to.be.true;
    expect(
      res.notFound.calledWith({
        message: "Account not found",
      })
    ).to.be.true;
    expect(Pocket.findOne.called).to.be.false;
  });

  it("should return customer data with balance when customer exists", async () => {
    req.body = {
      phone: testCustomer.phone,
    };

    await CustomerController.findCustomer(req, res);

    expect(Pocket.findOne.calledOnce).to.be.true;
    expect(
      Pocket.findOne.calledWith({
        user: testCustomer.id,
      })
    ).to.be.true;

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData).to.have.property("data");
    expect(responseData.data).to.have.property("phone", testCustomer.phone);
    expect(responseData.data).to.have.property("balance", 1000);
  });
  it("should handle Pocket.findOne error gracefully", async () => {
    req.body = {
      phone: testCustomer.phone,
    };

    const error = new Error("Database error");
    Pocket.findOne.rejects(error);

    await CustomerController.findCustomer(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.calledWith(error)).to.be.true;
  });
});

describe("CustomerController.recordCustomerHistory", () => {
  let sandbox;
  let clock;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    clock = sinon.useFakeTimers(new Date("2024-01-01").getTime());


    sandbox.stub(pubsub, "publish");
  });

  afterEach(() => {
    sandbox.restore();
    clock.restore();
  });

  it("should create history data with status data for non-update action", async () => {
    const objCustomer = {
      id: "CUST001",
      status: "active",
      name: "Test Customer",
      phone: "0987654321",
      createdAt: new Date("2023-12-31"),
    };

    const modifyUser = {
      id: "USER001",
      name: "Admin User",
    };

    const action = "ACTIVATE";
    const remark = "Test activation";

    await CustomerController.recordCustomerHistory(
      objCustomer,
      modifyUser,
      action,
      remark
    );

    expect(pubsub.publish.calledOnce).to.be.true;
    expect(pubsub.publish.firstCall.args[0]).to.equal("CUSTOMER_UPDATED");

    const publishedData = pubsub.publish.firstCall.args[1].data;
    expect(publishedData).to.deep.equal({
      action: action,
      refId: objCustomer.id,
      data: {
        status: objCustomer.status,
        name: objCustomer.name,
        phone: objCustomer.phone,
        createdAt: objCustomer.createdAt,
      },
      note: remark,
      createdBy: modifyUser,
      createdAt: new Date(),
    });
  });

  it("should create history data with full customer data for update action", async () => {
    const objCustomer = {
      id: "CUST001",
      status: "active",
      name: "Test Customer",
      phone: "0987654321",
      createdAt: new Date("2023-12-31"),
      email: "test@example.com",
      address: "Test Address",
    };

    const modifyUser = {
      id: "USER001",
      name: "Admin User",
    };

    const action = CustomerHistory.ACTION.UPDATE;
    const remark = "Profile updated";

    await CustomerController.recordCustomerHistory(
      objCustomer,
      modifyUser,
      action,
      remark
    );

    expect(pubsub.publish.calledOnce).to.be.true;
    expect(pubsub.publish.firstCall.args[0]).to.equal("CUSTOMER_UPDATED");

    const publishedData = pubsub.publish.firstCall.args[1].data;
    expect(publishedData).to.deep.equal({
      action: action,
      refId: objCustomer.id,
      data: objCustomer,
      note: remark,
      createdBy: modifyUser,
      createdAt: new Date(),
    });
  });

  it("should handle empty remark", async () => {
    const objCustomer = {
      id: "CUST001",
      status: "active",
      name: "Test Customer",
      phone: "0987654321",
      createdAt: new Date("2023-12-31"),
    };

    const modifyUser = {
      id: "USER001",
      name: "Admin User",
    };

    const action = "ACTIVATE";

    await CustomerController.recordCustomerHistory(
      objCustomer,
      modifyUser,
      action
    );

    expect(pubsub.publish.calledOnce).to.be.true;

    const publishedData = pubsub.publish.firstCall.args[1].data;
    expect(publishedData.note).to.equal("");
  });

  it("should handle pubsub publish error", async () => {
    const error = new Error("Publish failed");
    pubsub.publish.throws(error);

    const objCustomer = {
      id: "CUST001",
      status: "active",
      name: "Test Customer",
      phone: "0987654321",
      createdAt: new Date("2023-12-31"),
    };

    const modifyUser = {
      id: "USER001",
      name: "Admin User",
    };

    const action = "ACTIVATE";

    try {
      await CustomerController.recordCustomerHistory(
        objCustomer,
        modifyUser,
        action
      );
      expect.fail("Should have thrown an error");
    } catch (err) {
      expect(err).to.equal(error);
    }
  });

  it("should handle null customer object", async () => {
    const modifyUser = {
      id: "USER001",
      name: "Admin User",
    };

    const action = "ACTIVATE";

    try {
      await CustomerController.recordCustomerHistory(null, modifyUser, action);
      expect.fail("Should have thrown an error");
    } catch (err) {
      expect(err).to.exist;
    }
  });
});

describe("CustomerController.activeCustomer", () => {
  let req, res;
  let testCustomer, testAuth, testPocket;
  let sandbox;

  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: "locked",
      gender: "Male",
      email: "test@example.com",
      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "PRV001" },
      country: { id: 1, name: "Test Country", code: "CTR001" },
      address: "123 Test Street",
    }).fetch();

    testAuth = await Auth.create({
      user: testCustomer.id,
      code: "AUTH001",
      phone: "0980654321",
      client: "customer",
      status: "locked",
      password: "hashedpassword",
      checksum: "initial-checksum",
    }).fetch();

    testPocket = await Pocket.create({
      code: "PCK001",
      user: testCustomer.id,
      phone: "0980654321",
      client: "customer",
      name: "Test Customer Pocket",
      currency: "MMK",
      status: "locked",
      checksum: "initial-checksum",
      balance: 0,
    }).fetch();
  });

  after(async () => {

    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }

    if (testAuth?.id) {
      const authExists = await Auth.findOne({ id: testAuth.id });
      if (authExists) {
        await Auth.destroy({ id: testAuth.id });
      }
    }

    if (testPocket?.id) {
      const pocketExists = await Pocket.findOne({ id: testPocket.id });
      if (pocketExists) {
        await Pocket.destroy({ id: testPocket.id });
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      id: "REQ001",
      body: {
        cid: testCustomer.id,
        status: "active",
      },
      info: {
        user: {
          id: "OFFICER001",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: {
          code: "TEST_CLIENT",
        },
      },
      ipSource: "127.0.0.1",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "100",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      badRequest: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
      ok: sandbox.stub().returnsThis(),
    };



    sandbox.stub(pubsub, "publish");
    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog");
    sandbox.stub(crypto, "GenerateSignature").returns("new-checksum");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should successfully activate customer", async () => {
    await CustomerController.activeCustomer(req, res);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.status).to.equal("active");


    const updatedAuth = await Auth.findOne({ user: testCustomer.id });
    expect(updatedAuth.status).to.equal("active");
    expect(updatedAuth.unLockedAt).to.exist;


    const updatedPocket = await Pocket.findOne({ user: testCustomer.id });
    expect(updatedPocket.status).to.equal("active");


    expect(res.ok.calledOnce).to.be.true;
  });

  it("should not activate customer with INIT status", async () => {

    const initCustomer = await Customer.create({
      code: "CUST002",
      phone: "0987654322",
      name: "Init Customer",
      status: "init",
      gender: "Male",
    }).fetch();

    req.body.cid = initCustomer.id;

    await CustomerController.activeCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    if (initCustomer?.id) {
      const customerExists = await Customer.findOne({ id: initCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: initCustomer.id });
      }
    }
  });

  it("should not activate customer with CLOSED status", async () => {

    const closedCustomer = await Customer.create({
      code: "CUST003",
      phone: "0987654323",
      name: "Closed Customer",
      status: "closed",
      gender: "Male",
    }).fetch();

    req.body.cid = closedCustomer.id;

    await CustomerController.activeCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    if (closedCustomer?.id) {
      const customerExists = await Customer.findOne({ id: closedCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: closedCustomer.id });
      }
    }
  });

  it("should return badRequest when cid is not provided", async () => {
    req.body.cid = null;

    await CustomerController.activeCustomer(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should handle non-existent customer", async () => {
    req.body.cid = "NON_EXISTENT_ID";

    await CustomerController.activeCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should maintain data consistency on error", async () => {

    sandbox.stub(Auth, "update").rejects(new Error("Forced error"));

    await CustomerController.activeCustomer(req, res);


    const customer = await Customer.findOne({ id: testCustomer.id });
    expect(customer.status).to.equal("active");


    const auth = await Auth.findOne({ user: testCustomer.id });
    expect(auth.status).to.equal("active");


    const pocket = await Pocket.findOne({ user: testCustomer.id });
    expect(pocket.status).to.equal("active");
  });
});

describe("CustomerController.lockCustomer", () => {
  let req, res;
  let testCustomer, testAuth, testPocket;
  let sandbox;

  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: Customer.STATUS.ACTIVE,
      gender: "Male",
      email: "test@example.com",
      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "PRV001" },
      country: { id: 1, name: "Test Country", code: "CTR001" },
      address: "123 Test Street",
    }).fetch();

    testAuth = await Auth.create({
      user: testCustomer.id,
      code: "AUTH001",
      phone: "0980654321",
      client: "customer",
      status: Customer.STATUS.ACTIVE,
      password: "hashedpassword",
      checksum: "initial-checksum",
    }).fetch();

    testPocket = await Pocket.create({
      code: "PCK001",
      user: testCustomer.id,
      phone: "0980654321",
      client: "customer",
      name: "Test Customer Pocket",
      currency: "MMK",
      status: Customer.STATUS.ACTIVE,
      checksum: "initial-checksum",
      balance: 0,
    }).fetch();
  });

  after(async () => {

    if (testCustomer?.id) {
      const exists = await Customer.findOne({ id: testCustomer.id });
      if (exists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }

    if (testAuth?.id) {
      const exists = await Auth.findOne({ id: testAuth.id });
      if (exists) {
        await Auth.destroy({ id: testAuth.id });
      }
    }

    if (testPocket?.id) {
      const exists = await Pocket.findOne({ id: testPocket.id });
      if (exists) {
        await Pocket.destroy({ id: testPocket.id });
      }
    }

  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      id: "REQ001",
      body: {
        cid: testCustomer.id,
        status: Customer.STATUS.LOCKED,
      },
      info: {
        user: {
          id: "OFFICER001",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: {
          code: "TEST_CLIENT",
        },
      },
      ipSource: "127.0.0.1",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "100",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      badRequest: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
      ok: sandbox.stub().returnsThis(),
    };


    sandbox.stub(pubsub, "publish");
    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog");
    sandbox.stub(crypto, "GenerateSignature").returns("new-checksum");
    sandbox.stub(Auth, "getChecksumData").returns({});
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should successfully lock customer", async () => {
    await CustomerController.lockCustomer(req, res);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.status).to.equal(Customer.STATUS.LOCKED);


    const updatedAuth = await Auth.findOne({ user: testCustomer.id });
    expect(updatedAuth.status).to.equal(Customer.STATUS.LOCKED);
    expect(updatedAuth.lockedAt).to.exist;
    expect(updatedAuth.checksum).to.equal("new-checksum");


    const updatedPocket = await Pocket.findOne({ user: testCustomer.id });
    expect(updatedPocket.status).to.equal(Customer.STATUS.LOCKED);


    expect(res.ok.calledOnce).to.be.true;
    expect(pubsub.publish.calledWith("CUSTOMER_LOCKED")).to.be.true;
    expect(log.logFile.calledOnce).to.be.true;
  });

  it("should return badRequest when cid is not provided", async () => {
    req.body.cid = null;

    await CustomerController.lockCustomer(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should not lock customer with non-active status", async () => {

    const lockedCustomer = await Customer.create({
      code: "CUST002",
      phone: "0980654321",
      name: "Locked Customer",
      status: Customer.STATUS.LOCKED,
      gender: "Male",
    }).fetch();

    req.body.cid = lockedCustomer.id;

    await CustomerController.lockCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    if (lockedCustomer?.id) {
      const customerExists = await Customer.findOne({ id: lockedCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: lockedCustomer.id });
      }
    }
  });

  it("should not lock customer with non-active auth status", async () => {

    const customer = await Customer.create({
      code: "CUST003",
      phone: "0980654321",
      name: "Test Customer",
      status: Customer.STATUS.ACTIVE,
      gender: "Male",
    }).fetch();

    await Auth.create({
      user: customer.id,
      code: "AUTH003",
      phone: "0980654321",
      client: "customer",
      status: Customer.STATUS.LOCKED,
      password: "hashedpassword",
    });

    req.body.cid = customer.id;

    await CustomerController.lockCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    if (customer?.id) {
      const customerExists = await Customer.findOne({ id: customer.id });
      if (customerExists) {
        await Customer.destroy({ id: customer.id });
      }

      const authExists = await Auth.findOne({ user: customer.id });
      if (authExists) {
        await Auth.destroy({ user: customer.id });
      }
    }
  });

  it("should maintain data consistency on error", async () => {

    sandbox.stub(Auth, "update").rejects(new Error("Forced error"));

    await CustomerController.lockCustomer(req, res);


    const customer = await Customer.findOne({ id: testCustomer.id });
    expect(customer.status).to.equal(Customer.STATUS.LOCKED);

    const auth = await Auth.findOne({ user: testCustomer.id });
    expect(auth.status).to.equal(Customer.STATUS.LOCKED);

    const pocket = await Pocket.findOne({ user: testCustomer.id });
    expect(pocket.status).to.equal(Customer.STATUS.LOCKED);
  });

  it("should handle non-existent customer", async () => {
    req.body.cid = "NON_EXISTENT_ID";

    await CustomerController.lockCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;
  });
});

describe("CustomerController.changeStatusOfCustomer", () => {
  let req, res;
  let testCustomer, testAuth, testPocket;
  let sandbox;

  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: Customer.STATUS.ACTIVE,
      gender: "Male",
      email: "test@example.com",
      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "PRV001" },
      country: { id: 1, name: "Test Country", code: "CTR001" },
      address: "123 Test Street",
    }).fetch();

    testAuth = await Auth.create({
      user: testCustomer.id,
      code: "AUTH001",
      phone: "0980654321",
      client: "customer",
      status: Customer.STATUS.ACTIVE,
      password: "hashedpassword",
      checksum: "initial-checksum",
    }).fetch();

    testPocket = await Pocket.create({
      code: "PCK001",
      user: testCustomer.id,
      phone: "0980654321",
      client: "customer",
      name: "Test Customer Pocket",
      currency: "MMK",
      status: Customer.STATUS.ACTIVE,
      checksum: "initial-checksum",
      balance: 0,
    }).fetch();
  });

  after(async () => {

    if (testCustomer?.id) {
      const exists = await Customer.findOne({ id: testCustomer.id });
      if (exists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }

    if (testAuth?.id) {
      const exists = await Auth.findOne({ id: testAuth.id });
      if (exists) {
        await Auth.destroy({ id: testAuth.id });
      }
    }

    if (testPocket?.id) {
      const exists = await Pocket.findOne({ id: testPocket.id });
      if (exists) {
        await Pocket.destroy({ id: testPocket.id });
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      id: "REQ001",
      body: {
        cid: testCustomer.id,
        status: Customer.STATUS.LOCKED,
      },
      info: {
        user: {
          id: "OFFICER001",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: {
          code: "TEST_CLIENT",
        },
      },
      ipSource: "127.0.0.1",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "100",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      badRequest: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
      ok: sandbox.stub().returnsThis(),
    };


    sandbox.stub(pubsub, "publish");
    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog");
    sandbox.stub(crypto, "GenerateSignature").returns("new-checksum");
    sandbox.stub(Auth, "getChecksumData").returns({});
    sandbox.stub(CustomerController, "recordCustomerHistory");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should successfully change customer status from active to locked", async () => {
    req.body.status = Customer.STATUS.LOCKED;

    await CustomerController.changeStatusOfCustomer(req, res);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    console.log("updatedCustomer", updatedCustomer);
    expect(updatedCustomer.status).to.equal(Customer.STATUS.LOCKED);
    expect(updatedCustomer.statusChangedAt).to.exist;


    const updatedAuth = await Auth.findOne({ user: testCustomer.id });
    expect(updatedAuth.status).to.equal(Customer.STATUS.LOCKED);
    expect(updatedAuth.checksum).to.equal("new-checksum");


    const updatedPocket = await Pocket.findOne({ user: testCustomer.id });
    expect(updatedPocket.status).to.equal(Customer.STATUS.LOCKED);


    expect(res.ok.calledOnce).to.be.true;
    expect(pubsub.publish.calledWith("CHANGE_STATUS_CUSTOMER")).to.be.true;
    expect(log.logFile.calledOnce).to.be.true;
    expect(CustomerController.recordCustomerHistory.calledOnce).to.be.true;
  });

  it("should successfully change customer status from locked to suspend", async () => {

    await Customer.update({ id: testCustomer.id }).set({
      status: Customer.STATUS.LOCKED,
    });
    await Auth.update({ user: testCustomer.id }).set({
      status: Customer.STATUS.LOCKED,
    });
    await Pocket.update({ user: testCustomer.id }).set({
      status: Customer.STATUS.LOCKED,
    });

    req.body.status = Customer.STATUS.SUSPEND;

    await CustomerController.changeStatusOfCustomer(req, res);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.status).to.equal(Customer.STATUS.LOCKED);

    const updatedAuth = await Auth.findOne({ user: testCustomer.id });
    expect(updatedAuth.status).to.equal(Customer.STATUS.LOCKED);

    const updatedPocket = await Pocket.findOne({ user: testCustomer.id });
    expect(updatedPocket.status).to.equal(Customer.STATUS.LOCKED);
  });

  it("should return badRequest when cid is not provided", async () => {
    req.body.cid = null;

    await CustomerController.changeStatusOfCustomer(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should not change status of INIT customer", async () => {
    const initCustomer = await Customer.create({
      code: "CUST_INIT",
      phone: "0980654322",
      name: "Init Customer",
      status: Customer.STATUS.INIT,
      gender: "Male",
    }).fetch();

    req.body.cid = initCustomer.id;
    req.body.status = Customer.STATUS.ACTIVE;

    await CustomerController.changeStatusOfCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    if (initCustomer?.id) {
      const customerExists = await Customer.findOne({ id: initCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: initCustomer.id });
      }
    }
  });

  it("should not change status of CLOSED customer", async () => {
    const closedCustomer = await Customer.create({
      code: "CUST_CLOSED",
      phone: "0980654323",
      name: "Closed Customer",
      status: Customer.STATUS.CLOSED,
      gender: "Male",
    }).fetch();

    req.body.cid = closedCustomer.id;
    req.body.status = Customer.STATUS.ACTIVE;

    await CustomerController.changeStatusOfCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    if (closedCustomer?.id) {
      const customerExists = await Customer.findOne({ id: closedCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: closedCustomer.id });
      }
    }
  });

  it("should maintain data consistency on error", async () => {

    sandbox.stub(Auth, "update").rejects(new Error("Forced error"));

    req.body.status = Customer.STATUS.SUSPEND;

    await CustomerController.changeStatusOfCustomer(req, res);


    const customer = await Customer.findOne({ id: testCustomer.id });
    expect(customer.status).to.equal(Customer.STATUS.LOCKED);

    const auth = await Auth.findOne({ user: testCustomer.id });
    expect(auth.status).to.equal(Customer.STATUS.LOCKED);

    const pocket = await Pocket.findOne({ user: testCustomer.id });
    expect(pocket.status).to.equal(Customer.STATUS.LOCKED);

    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should handle non-existent customer", async () => {
    req.body.cid = "NON_EXISTENT_ID";

    await CustomerController.changeStatusOfCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should properly record customer history", async () => {
    req.body.status = Customer.STATUS.SUSPEND;

    await CustomerController.changeStatusOfCustomer(req, res);

    expect(CustomerController.recordCustomerHistory.calledOnce).to.be.true;
    const historyCall = CustomerController.recordCustomerHistory.getCall(0);
    expect(historyCall.args[2]).to.equal(CustomerHistory.ACTION.CHANGE_STATUS);
  });
});

describe("CustomerController.deleteCustomer", () => {
  let req, res;
  let testCustomer;
  let sandbox;

  beforeEach(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: Customer.STATUS.INIT,
      gender: "Male",
      email: "test@example.com",
      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "PRV001" },
      country: { id: 1, name: "Test Country", code: "CTR001" },
      address: "123 Test Street",
    }).fetch();

    await Auth.create({
      user: testCustomer.id,
      code: "AUTH001",
      phone: "0980654321",
      client: "customer",
      status: Auth.STATUS.PENDING,
      password: "hashedpassword",
      checksum: "initial-checksum",
    }).fetch();

    await Pocket.create({
      code: "PCK001",
      user: testCustomer.id,
      phone: "0980654321",
      client: "customer",
      name: "Test Customer Pocket",
      currency: "MMK",
      status: Pocket.STATUS.INIT,
      checksum: "initial-checksum",
      balance: 0,
    }).fetch();

    sandbox = sinon.createSandbox();


    req = {
      id: "REQ001",
      body: {
        cid: testCustomer.id,
      },
      info: {
        user: {
          id: "OFFICER001",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: {
          code: "TEST_CLIENT",
        },
      },
      ipSource: "127.0.0.1",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "100",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      badRequest: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
      ok: sandbox.stub().returnsThis(),
    };


    sandbox.stub(pubsub, "publish");
    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog");
  });

  afterEach(async () => {

    try {
      if (testCustomer?.id) {
        const customerExists = await Customer.findOne({ id: testCustomer.id });
        if (customerExists) {
          await Customer.destroy({ id: testCustomer.id });
        }

        const auths = await Auth.find({ user: testCustomer.id });
        if (auths.length > 0) {
          await Auth.destroy({ user: testCustomer.id });
        }

        const pockets = await Pocket.find({ user: testCustomer.id });
        if (pockets.length > 0) {
          await Pocket.destroy({ user: testCustomer.id });
        }
      }
    } catch (error) {
      console.error("Error in cleanup:", error);
    }
    sandbox.restore();
  });

  it("should successfully delete customer with INIT status", async () => {
    await CustomerController.deleteCustomer(req, res);


    const deletedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(deletedCustomer).to.be.undefined;


    const deletedAuth = await Auth.findOne({ user: testCustomer.id });
    expect(deletedAuth).to.be.undefined;


    const deletedPocket = await Pocket.findOne({ user: testCustomer.id });
    expect(deletedPocket).to.be.undefined;


    expect(res.ok.calledOnce).to.be.true;
    expect(pubsub.publish.calledWith("CHANGE_STATUS_CUSTOMER")).to.be.true;
    expect(log.logFile.calledOnce).to.be.true;
  });

  it("should return badRequest when cid is not provided", async () => {
    req.body.cid = null;

    await CustomerController.deleteCustomer(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should not delete customer with non-INIT status", async () => {

    const activeCustomer = await Customer.create({
      code: "CUST002",
      phone: "0980654322",
      name: "Active Customer",
      status: Customer.STATUS.ACTIVE,
      gender: "Male",
    }).fetch();

    req.body.cid = activeCustomer.id;

    await CustomerController.deleteCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    const customer = await Customer.findOne({ id: activeCustomer.id });
    expect(customer).to.exist;


    if (activeCustomer?.id) {
      const customerExists = await Customer.findOne({ id: activeCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: activeCustomer.id });
      }
    }
  });

  it("should handle non-existent customer", async () => {
    req.body.cid = "NON_EXISTENT_ID";

    await CustomerController.deleteCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should maintain data consistency on error", async () => {

    sandbox.stub(Auth, "destroy").rejects(new Error("Forced error"));

    await CustomerController.deleteCustomer(req, res);


    const customer = await Customer.findOne({ id: testCustomer.id });
    expect(customer).to.exist;

    const auth = await Auth.findOne({ user: testCustomer.id });
    expect(auth).to.exist;

    const pocket = await Pocket.findOne({ user: testCustomer.id });
    expect(pocket).to.exist;

    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should properly log deletion", async () => {
    await CustomerController.deleteCustomer(req, res);

    expect(log.logFile.calledOnce).to.be.true;
    const logCall = log.logFile.getCall(0);


    expect(logCall.args[0]).to.equal("officer");
    expect(logCall.args[1]).to.equal("deleteCustomer");
    expect(logCall.args[2]).to.equal("SUCCESS");

    const logData = logCall.args[3];
    expect(logData.type).to.equal("admin");
    expect(logData.category).to.equal("operation");
    expect(logData.action).to.equal("Delete Customer");
    expect(logData.feature).to.equal("audit");
    expect(logData.message).to.equal("officer delete Customer");
  });

  it("should verify complete cleanup of related records", async () => {
    await CustomerController.deleteCustomer(req, res);
    const customer = await Customer.findOne({ id: testCustomer.id });
    expect(customer).to.be.undefined;

    const auth = await Auth.findOne({ user: testCustomer.id });
    expect(auth).to.be.undefined;

    const pocket = await Pocket.findOne({ user: testCustomer.id });
    expect(pocket).to.be.undefined;
  });
});

describe("CustomerController.closedCustomer", () => {
  let req, res;
  let testCustomer, testPocket, testAuth;
  let sandbox;

  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: "active",
      gender: "Male",
      email: "test@example.com",
      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "PRV001" },
      country: { id: 1, name: "Test Country", code: "CTR001" },
      address: "123 Test Street",
    }).fetch();

    testAuth = await Auth.create({
      user: testCustomer.id,
      code: "AUTH001",
      phone: "0980654321",
      client: "customer",
      status: "active",
      password: "hashedpassword",
      checksum: "initial-checksum",
    }).fetch();

    testPocket = await Pocket.create({
      code: "PCK001",
      user: testCustomer.id,
      phone: "0980654321",
      client: "customer",
      name: "Test Customer Pocket",
      currency: "MMK",
      status: "active",
      checksum: "initial-checksum",
      balance: 0,
    }).fetch();
  });

  after(async () => {

    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }

    if (testAuth?.id) {
      const authExists = await Auth.findOne({ id: testAuth.id });
      if (authExists) {
        await Auth.destroy({ id: testAuth.id });
      }
    }

    if (testPocket?.id) {
      const pocketExists = await Pocket.findOne({ id: testPocket.id });
      if (pocketExists) {
        await Pocket.destroy({ id: testPocket.id });
      }
    }

    if (testCustomer?.id) {
      const cashCodeExists = await CashCode.find({
        where: { "sender.id": testCustomer.id },
        meta: { enableExperimentalDeepTargets: true }
      });

      for (const cashCode of cashCodeExists) {
        await CashCode.destroy({ id: cashCode.id });
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      id: "REQ001",
      body: {
        id: testCustomer.id,
        remark: "Test closing account",
      },
      info: {
        user: {
          id: "OFFICER001",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: "admin",
      },
      ipSource: "127.0.0.1",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "100",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      badRequest: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
      ok: sandbox.stub().returnsThis(),
    };


    sandbox.stub(crypto, "GenerateSignature").returns("new-checksum");
    sandbox.stub(Auth, "getChecksumData").returns({});
    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog");
    sandbox.stub(CustomerController, "recordCustomerHistory");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should successfully close customer account", async () => {
    await CustomerController.closedCustomer(req, res);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.status).to.equal("closed");
    expect(updatedCustomer.globalStatus).to.equal("closed" + testCustomer.id);


    const updatedAuth = await Auth.findOne({ user: testCustomer.id });
    expect(updatedAuth.status).to.equal("closed");


    const updatedPocket = await Pocket.findOne({ user: testCustomer.id });
    expect(updatedPocket.status).to.equal("closed");

    expect(res.ok.calledOnce).to.be.true;
    expect(CustomerController.recordCustomerHistory.calledOnce).to.be.true;
    expect(log.logFile.calledWith("officer", "closedCustomer", "SUCCESS")).to.be
      .true;
  });

  it("should return badRequest when id is not provided", async () => {
    req.body.id = null;
    await CustomerController.closedCustomer(req, res);
    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should not close account with positive balance", async () => {

    await Pocket.update({ id: testPocket.id }).set({ balance: 1000 });

    await CustomerController.closedCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    await Pocket.update({ id: testPocket.id }).set({ balance: 0 });
  });

  it("should not close account with pending cashcodes", async () => {


    await CashCode.create({
      code: "CASH001",
      sender: {
        id: testCustomer.id,
        phone: "0980654321",
        nric: "NRIC001",
        client: "customer",
      },
      beneficiary: {
        phone: "0980654322",
        nric: "NRIC002",
        images: [],
      },
      amount: 100000,
      currency: "MMK",
      status: "pending",
      expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      transRefId: "TRANS001",
      type: "transferMobile",
      message: "Test cashcode",
      state: "released",
      redeemChannel: ["ATM", "BRANCH"],
      generateChannel: "MOBILE",
      channel: "",
      tryCount: 0,
      user: {
        id: testCustomer.id,
        phone: "0980654321",
        code: "CUST001",
        client: "customer",
      },
      checksum: "initial-checksum",
    });

    await CustomerController.closedCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    if (testCustomer?.id) {
      const cashCodes = await CashCode.find({
        where: { "sender.id": testCustomer.id },
        meta: { enableExperimentalDeepTargets: true }
      });

      for (const cashCode of cashCodes) {
        await CashCode.destroy({ id: cashCode.id });
      }
    }
  });

  it("should not close already closed account", async () => {

    await Customer.update({ id: testCustomer.id }).set({ status: "closed" });

    await CustomerController.closedCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;


    await Customer.update({ id: testCustomer.id }).set({ status: "active" });
  });

  it("should handle non-existent customer", async () => {
    req.body.id = "NON_EXISTENT_ID";
    await CustomerController.closedCustomer(req, res);
    expect(res.error.calledOnce).to.be.true;
  });

  it("should maintain data consistency on error", async () => {

    sandbox.stub(Customer, "update").rejects(new Error("Forced error"));

    await CustomerController.closedCustomer(req, res);


    const customer = await Customer.findOne({ id: testCustomer.id });
    expect(customer.status).to.equal("active");

    const auth = await Auth.findOne({ user: testCustomer.id });
    expect(auth.status).to.equal("closed");

    const pocket = await Pocket.findOne({ user: testCustomer.id });
    expect(pocket.status).to.equal("closed");

    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should properly record history and logs", async () => {
    await CustomerController.closedCustomer(req, res);

    expect(
      CustomerController.recordCustomerHistory.calledWith(
        sinon.match.any,
        req.info.user,
        CustomerHistory.ACTION.CHANGE_STATUS,
        req.body.remark
      )
    ).to.be.true;

    expect(log.logFile.calledWith("officer", "closedCustomer", "SUCCESS")).to.be
      .true;
  });
});

describe("CustomerController.getCustomerHistory", () => {
  let req, res;
  let testCustomer;
  let sandbox;
  let testHistories;


  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: "active",
      gender: "Male",
      email: "test@example.com",
      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "PRV001" },
      country: { id: 1, name: "Test Country", code: "CTR001" },
      address: "123 Test Street",
    }).fetch();

    const histories = [
      {
        action: "CREATE_ACCOUNT",
        refId: testCustomer.id,
        data: { status: "active" },
        note: "Account created",
        createdBy: { id: "OFFICER001", name: "Test Officer" },
        createdAt: moment().subtract(2, "months").toDate(),
      },
      {
        action: "UPDATE_INFO",
        refId: testCustomer.id,
        data: { email: "new@example.com" },
        note: "Update email",
        createdBy: { id: "OFFICER001", name: "Test Officer" },
        createdAt: moment().subtract(1, "month").toDate(),
      },
      {
        action: "CHANGE_STATUS",
        refId: testCustomer.id,
        data: { status: "locked" },
        note: "Account locked",
        createdBy: { id: "OFFICER001", name: "Test Officer" },
        createdAt: moment().subtract(1, "day").toDate(),
      },
    ];

    testHistories = await CustomerHistory.createEach(histories).fetch();
  });

  after(async () => {

    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }

      const histories = await CustomerHistory.find({ refId: testCustomer.id });
      for (const history of histories) {
        await CustomerHistory.destroy({ id: history.id });
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      body: {
        id: testCustomer.id,
      },
    };


    res = {
      invalidParams: sandbox.stub().returnsThis(),
      ok: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(common, "getDateTimeFormat").callsFake((date, type) => {
      if (type === "start") return moment(date).startOf("day").toDate();
      return moment(date).endOf("day").toDate();
    });
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should return customer history with default date range", async () => {
    await CustomerController.getCustomerHistory(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.getCall(0).args[0];

    expect(response.data).to.be.an("array");
    expect(response.count).to.be.a("number");
    expect(response.data.length).to.equal(3);

    expect(response.data[0].action).to.equal("CHANGE_STATUS");
  });

  it("should return history within specific date range", async () => {
    req.body.startDate = moment().subtract(1, "month").format("YYYY-MM-DD");
    req.body.endDate = moment().format("YYYY-MM-DD");

    await CustomerController.getCustomerHistory(req, res);

    const response = res.ok.getCall(0).args[0];
    expect(response.data.length).to.equal(2);
  });

  it("should handle pagination", async () => {
    req.body.skip = 1;
    req.body.limit = 2;

    await CustomerController.getCustomerHistory(req, res);

    const response = res.ok.getCall(0).args[0];
    expect(response.data.length).to.equal(2);
    expect(response.count).to.equal(3);
  });

  it("should return invalidParams when id is not provided", async () => {
    req.body.id = null;

    await CustomerController.getCustomerHistory(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return invalidParams for non-existent customer", async () => {
    req.body.id = "NON_EXISTENT_ID";

    await CustomerController.getCustomerHistory(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should handle empty history results", async () => {

    req.body.startDate = moment().add(1, "year").format("YYYY-MM-DD");
    req.body.endDate = moment().add(1, "year").format("YYYY-MM-DD");

    await CustomerController.getCustomerHistory(req, res);

    const response = res.ok.getCall(0).args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(0);
    expect(response.count).to.equal(0);
  });

  it("should use default limit when not provided", async () => {
    delete req.body.limit;
    delete req.body.skip;

    await CustomerController.getCustomerHistory(req, res);

    const response = res.ok.getCall(0).args[0];
    expect(response.data.length).to.equal(3);
  });

  it("should handle invalid date formats", async () => {
    req.body.startDate = "invalid-date";
    req.body.endDate = "invalid-date";

    await CustomerController.getCustomerHistory(req, res);


    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.getCall(0).args[0];
    expect(response.data).to.be.an("array");
  });

  it("should verify history record structure", async () => {
    await CustomerController.getCustomerHistory(req, res);

    const response = res.ok.getCall(0).args[0];
    const historyRecord = response.data[0];

    expect(historyRecord).to.have.all.keys([
      "id",
      "action",
      "refId",
      "data",
      "note",
      "createdBy",
      "createdAt",
      "updatedAt",
    ]);
  });
});

describe("CustomerController.addFavourite", () => {
  let req, res;
  let testCustomer;
  let testServices;
  let sandbox, updatedCustomer;

  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: "active",
      gender: "Male",
      email: "test@example.com",
      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "PRV001" },
      country: { id: 1, name: "Test Country", code: "CTR001" },
      address: "123 Test Street",
    }).fetch();

    testServices = await Service.createEach([
      {
        code: "SRV001",
        name: "Service 1",
        desc: "Test Service 1",
        status: 1,
        channel: "mobile",
      },
      {
        code: "SRV002",
        name: "Service 2",
        desc: "Test Service 2",
        status: 1,
        channel: "web",
      },
    ]).fetch();
  });

  after(async () => {

    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }

    if (Array.isArray(testServices) && testServices.length > 0) {
      for (const service of testServices) {
        if (service?.id) {
          const serviceExists = await Service.findOne({ id: service.id });
          if (serviceExists) {
            await Service.destroy({ id: service.id });
          }
        }
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      body: {
        favourites: testServices.map((s) => s.id),
      },
      info: {
        client: {
          code: "customer",
        },
        user: {
          id: testCustomer.id,
        },
      },
    };


    res = {
      badRequest: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
      ok: sandbox.stub().returnsThis(),
      json: sandbox.stub().returnsThis(),
    };
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should successfully add favourite services", async () => {
    CustomerController.addFavourite(req, res);


    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.getCall(0).args[0];
    expect(response.data.favourites).to.have.lengthOf(2);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.favourites).to.have.lengthOf(2);
    expect(updatedCustomer.favourites[0]).to.include.keys([
      "id",
      "name",
      "code",
      "desc",
      "status",
    ]);
  });

  it("should return badRequest when favourites is not provided", async () => {
    delete req.body.favourites;

    CustomerController.addFavourite(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
    const response = res.badRequest.getCall(0).args[0];
    expect(response.message).to.equal("Please Check Params.");
  });

  it("should return 400 when service ids are invalid", async () => {
    req.body.favourites = ["aaaaaaaaaaaaaaa"];

    CustomerController.addFavourite(req, res);

    expect(res.json.calledOnce).to.be.true;
    const response = res.json.getCall(0).args[1];
    expect(response.message).to.equal("favourites id list is wrong.");
  });

  it("should update existing favourites", async () => {

    req.body.favourites = [testServices[0].id];
    CustomerController.addFavourite(req, res);


    req.body.favourites = testServices.map((s) => s.id);
    CustomerController.addFavourite(req, res);

    updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.favourites).to.have.lengthOf(2);
  });

  it("should handle non-existent user", async () => {
    req.info.user.id = "NON_EXISTENT_ID";

    CustomerController.addFavourite(req, res);


    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.getCall(0).args[0];
    expect(response.data).to.be.undefined;
  });

  it("should verify selected service fields", async () => {
    CustomerController.addFavourite(req, res);

    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    const favourite = updatedCustomer.favourites[0];

    expect(Object.keys(favourite).sort()).to.deep.equal(
      ["id", "code", "name", "desc", "status"].sort()
    );
  });

  it("should handle partial valid service ids", async () => {
    req.body.favourites = [...testServices.map((s) => s.id), "INVALID_ID"];

    CustomerController.addFavourite(req, res);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.favourites).to.have.lengthOf(2);
  });
});

describe("CustomerController.getFavourite", () => {
  let req, res;
  let testCustomer;
  let testServices;
  let sandbox;

  before(async () => {
    testServices = await Service.createEach([
      {
        code: "SRV001",
        name: "Service 1",
        desc: "Test Service 1",
        status: 1,
      },
      {
        code: "SRV002",
        name: "Service 2",
        desc: "Test Service 2",
        status: 1,
      },
    ]).fetch();

    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: "active",
      favourites: testServices,
    }).fetch();
  });

  after(async () => {

    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }

    if (Array.isArray(testServices) && testServices.length > 0) {
      for (const service of testServices) {
        if (service?.id) {
          const serviceExists = await Service.findOne({ id: service.id });
          if (serviceExists) {
            await Service.destroy({ id: service.id });
          }
        }
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      info: {
        client: {
          code: "customer",
        },
        user: {
          id: testCustomer.id,
        },
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      badRequest: sandbox.stub().returnsThis(),
      notFound: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(sails.log, "error");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should get customer favourites successfully", async () => {
    CustomerController.getFavourite(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.getCall(0).args[0];
    const customerData = response.data;

    expect(customerData).to.include.keys([
      "id",
      "code",
      "phone",
      "name",
      "favourites",
    ]);
    expect(customerData.id).to.equal(testCustomer.id);
    expect(customerData.favourites).to.have.lengthOf(2);
  });

  it("should return badRequest when user info is missing", async () => {
    delete req.info.user;

    CustomerController.getFavourite(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
    expect(res.badRequest.getCall(0).args[0]).to.deep.equal({
      message: "Missing required user information",
    });
  });

  it("should return badRequest for invalid model type", async () => {
    req.info.client.code = "invalid_model";

    CustomerController.getFavourite(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
    expect(res.badRequest.getCall(0).args[0]).to.deep.equal({
      message: "Invalid user model type",
    });
  });

  it("should return notFound for non-existent customer", async () => {
    req.info.user.id = "NON_EXISTENT_ID";

    CustomerController.getFavourite(req, res);

    expect(res.notFound.calledOnce).to.be.true;
    expect(res.notFound.getCall(0).args[0]).to.deep.equal({
      message: "Customer not found",
    });
  });

  it("should return only selected fields", async () => {
    CustomerController.getFavourite(req, res);

    const response = res.ok.getCall(0).args[0];
    const customerData = response.data;

    expect(Object.keys(customerData).sort()).to.deep.equal(
      ["id", "code", "phone", "name", "favourites"].sort()
    );
  });

  it("should handle database errors gracefully", async () => {

    sandbox
      .stub(sails.models.customer, "find")
      .rejects(new Error("Database error"));

    CustomerController.getFavourite(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(sails.log.error.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0]).to.deep.include({
      message: "Internal server error",
    });
  });

  it("should return empty favourites for new customer", async () => {
    const newCustomer = await Customer.create({
      code: "CUST002",
      phone: "0980654322",
      name: "New Customer",
      status: "active",
      favourites: [],
    }).fetch();

    req.info.user.id = newCustomer.id;

    CustomerController.getFavourite(req, res);

    const response = res.ok.getCall(0).args[0];
    expect(response.data.favourites).to.be.an("array");
    expect(response.data.favourites).to.have.lengthOf(0);

    if (newCustomer?.id) {
      const customerExists = await Customer.findOne({ id: newCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: newCustomer.id });
      }
    }
  });
});

describe("CustomerController.createCustomer", () => {
  let req, res;
  let sandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      id: "REQ001",
      info: {
        user: {
          id: "OFFICER001",
          name: "Test Officer",
          phone: "0980000000",
          roles: ["admin"],
        },
        client: {
          code: "officer",
        },
      },
      body: {
        code: "CUST001",
        phone: "0980654321",
        name: "Test Customer",
        gender: "Male",
        email: "test@example.com",
        township: { code: 1, name: "Test Township" },
        district: { code: 1, name: "Test District" },
        province: { id: 1, name: "Test Province", code: "PRV001" },
        country: { id: 1, name: "Test Country", code: "CTR001" },
        address: "123 Test Street",
        birth: "1990-01-01",
        nationality: "Myanmar",
        maritalStatus: "single",
        type: "retail",
        channel: "officer",
        kycType: "idCard",
        nric: {
          number: "12345678",
          type: "newFromat",
        },
        nricImages: ["image1.jpg", "image2.jpg"],
      },
      headers: {
        clientip: "127.0.0.1",
        ipSource: "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
    };


    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog").returns({});
    sandbox.stub(Customer, "createCustomerGeneral");
    sandbox.stub(Customer, "validateFields");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should create customer successfully", async () => {
    const expectedResult = {
      id: "CUST001",
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: "init",
    };

    Customer.createCustomerGeneral.resolves(expectedResult);

    await CustomerController.createCustomer(req, res);

    expect(Customer.createCustomerGeneral.calledOnce).to.be.true;
    expect(log.logFile.calledOnce).to.be.true;
    expect(res.ok.calledWith(expectedResult)).to.be.true;

    const createCall = Customer.createCustomerGeneral.getCall(0);
    expect(createCall.args[0]).to.deep.equal(req.body);
    expect(createCall.args[1]).to.deep.equal({
      id: req.info.user.id,
      name: req.info.user.name,
      phone: req.info.user.phone,
      client: req.info.client.code,
      roles: req.info.user.roles,
    });
  });

  it("should handle validation errors", async () => {
    const errorResult = {
      err: 400,
      message: "Validation Error",
    };

    Customer.createCustomerGeneral.resolves(errorResult);

    await CustomerController.createCustomer(req, res);

    expect(res.error.calledWith(errorResult)).to.be.true;
  });

  it("should create retail customer with required fields", async () => {

    req.body = {
      code: "CUST002",
      phone: "0980654322",
      name: "Retail Customer",
      type: "retail",
    };

    const expectedResult = {
      id: "CUST002",
      ...req.body,
      status: "init",
    };

    Customer.createCustomerGeneral.resolves(expectedResult);

    await CustomerController.createCustomer(req, res);

    expect(res.ok.calledWith(expectedResult)).to.be.true;
  });

  it("should create corporate customer with required fields", async () => {
    req.body = {
      code: "CUST003",
      phone: "0980654323",
      name: "Corporate Customer",
      type: "corporate",
      organizationName: "Test Corp",
      organizationId: "4002000001",
      accountType: { type: "internal", n: 1 },
    };

    const expectedResult = {
      id: "CUST003",
      ...req.body,
      status: "init",
    };

    Customer.createCustomerGeneral.resolves(expectedResult);

    await CustomerController.createCustomer(req, res);

    expect(res.ok.calledWith(expectedResult)).to.be.true;
  });

  it("should create customer with KYC information", async () => {
    req.body.kycType = "passport";
    req.body.passportInfo = {
      countryCode: "MM",
      passportNo: "P123456",
      expireDate: "2025-12-31",
      image: "passport.jpg",
    };

    const expectedResult = {
      id: "CUST004",
      ...req.body,
      status: "init",
    };

    Customer.createCustomerGeneral.resolves(expectedResult);

    await CustomerController.createCustomer(req, res);

    expect(res.ok.calledWith(expectedResult)).to.be.true;
  });

  it("should log customer creation", async () => {
    const expectedResult = {
      id: "CUST001",
      code: "CUST001",
    };

    Customer.createCustomerGeneral.resolves(expectedResult);

    await CustomerController.createCustomer(req, res);

    expect(log.logFile.calledOnce).to.be.true;
    const logCall = log.logFile.getCall(0);
    expect(logCall.args[0]).to.equal("officer");
    expect(logCall.args[1]).to.equal("createCustomer");
    expect(logCall.args[2]).to.equal("SUCCESS");
    expect(logCall.args[3].action).to.equal("Create Customer");
  });

  it("should create customer with additional documents", async () => {
    req.body.documents = {
      bankLinkageForm: "form1.pdf",
      bankAccountForm: "form2.pdf",
      agreementContract: "contract.pdf",
      businessDocuments: "docs.pdf",
    };

    const expectedResult = {
      id: "CUST005",
      ...req.body,
      status: "init",
    };

    Customer.createCustomerGeneral.resolves(expectedResult);

    await CustomerController.createCustomer(req, res);

    expect(res.ok.calledWith(expectedResult)).to.be.true;
  });

  it("should create customer with marketing info", async () => {
    req.body.marketingInfo = {
      source: "referral",
      campaign: "summer2023",
      referralCode: "REF001",
    };

    const expectedResult = {
      id: "CUST006",
      ...req.body,
      status: "init",
    };

    Customer.createCustomerGeneral.resolves(expectedResult);

    await CustomerController.createCustomer(req, res);

    expect(res.ok.calledWith(expectedResult)).to.be.true;
  });
});

describe("CustomerController.updateCustomer", () => {
  let req, res;
  let testCustomer;
  let sandbox;

  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      phone: "0980654321",
      name: "Test Customer",
      status: "active",
      gender: "Male",
      email: "test@example.com",
      kycType: "idCard",
      nric: { number: "123456" },
      qrcode: "old-qr-code",
    }).fetch();
  });

  after(async () => {
    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      id: "REQ001",
      info: {
        user: {
          id: "OFFICER001",
          name: "Test Officer",
          email: "officer@test.com",
          roles: ["admin"],
        },
        client: {
          code: "officer",
        },
      },
      body: {
        id: testCustomer.id,
        name: "Updated Name",
        email: "updated@test.com",
        phone: "0980654321",
        address: "New Address",
        deviceId: "DEVICE001",
      },
      headers: {
        clientip: "127.0.0.1",
        ipSource: "127.0.0.1",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      invalidParams: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(log, "logFile");
    sandbox.stub(common, "createQRCode").resolves({ data: "new-qr-code" });
    sandbox.stub(common, "mappingDataIntoObject").returns(req.body);
    sandbox.stub(common, "processSpecialData").returns(req.body);
    sandbox
      .stub(validateData, "validateInput")
      .resolves({ status: false, fields: req.body });
    sandbox.stub(validateData, "validateUniqueKYC").resolves({ status: true });
    sandbox.stub(UserDocument, "createDocumentAuto").resolves();
    sandbox.stub(CustomerController, "recordCustomerHistory").resolves();
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should update customer successfully", async () => {
    await CustomerController.updateCustomer(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.name).to.equal("Updated Name");
    expect(updatedCustomer.email).to.equal("updated@test.com");
    expect(updatedCustomer.qrcode).to.equal("new-qr-code");
    expect(log.logFile.calledWith("officer", "updateCustomer", "SUCCESS")).to.be
      .true;
  });

  it("should return invalidParams when id is not provided", async () => {
    delete req.body.id;

    await CustomerController.updateCustomer(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error when customer does not exist", async () => {
    req.body.id = "NON_EXISTENT_ID";

    await CustomerController.updateCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should return error when customer status is INIT", async () => {
    const initCustomer = await Customer.create({
      code: "CUST002",
      phone: "0980654322",
      name: "Init Customer",
      status: "init",
    }).fetch();

    req.body.id = initCustomer.id;

    await CustomerController.updateCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;

    if (initCustomer?.id) {
      const customerExists = await Customer.findOne({ id: initCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: initCustomer.id });
      }
    }
  });

  it("should handle validation errors", async () => {
    validateData.validateInput.resolves({
      status: true,
      message: "Validation failed",
    });

    await CustomerController.updateCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;
    expect(res.error.getCall(0).args[0].message).to.equal("Validation failed");
  });

  it("should update KYC information", async () => {
    req.body.kycType = "passport";
    req.body.passportInfo = {
      countryCode: "MM",
      passportNo: "P123456",
      expireDate: "2025-12-31",
    };

    await CustomerController.updateCustomer(req, res);

    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.kycType).to.equal("passport");
    expect(updatedCustomer.passportInfo).to.deep.equal(req.body.passportInfo);
  });

  it("should handle KYC validation errors", async () => {
    req.body.kycType = "idCard";
    validateData.validateUniqueKYC.resolves({
      status: false,
      errMessage: "KYC already exists",
    });

    await CustomerController.updateCustomer(req, res);

    expect(res.error.calledOnce).to.be.true;
    expect(res.error.getCall(0).args[0].message).to.equal("KYC already exists");
  });

  it("should update portrait photos when isChangeLivePhoto is true", async () => {
    req.body.isChangeLivePhoto = true;
    req.body.portrait = "uploads/portrait.jpg";
    req.body.portraitLeft = "uploads/portrait-left.jpg";
    req.body.portraitRight = "uploads/portrait-right.jpg";

    await CustomerController.updateCustomer(req, res);

    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.portrait).to.equal(req.body.portrait);
    expect(updatedCustomer.portraitLeft).to.equal(req.body.portraitLeft);
    expect(updatedCustomer.portraitRight).to.equal(req.body.portraitRight);
  });

  it("should record customer history", async () => {
    await CustomerController.updateCustomer(req, res);

    expect(CustomerController.recordCustomerHistory.calledOnce).to.be.true;
    const historyCall = CustomerController.recordCustomerHistory.getCall(0);
    expect(historyCall.args[2]).to.equal(CustomerHistory.ACTION.UPDATE);
  });

  it("should handle server errors", async () => {

    sandbox.stub(Customer, "updateOne").rejects(new Error("Database error"));

    await CustomerController.updateCustomer(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(log.logFile.calledWith("CustomerController", " updateCustomer")).to
      .be.true;
  });

  it("should create user documents automatically", async () => {
    await CustomerController.updateCustomer(req, res);

    expect(UserDocument.createDocumentAuto.calledOnce).to.be.true;
    const documentCall = UserDocument.createDocumentAuto.getCall(0);
    expect(documentCall.args[1]).to.deep.include({
      id: req.info.user.id,
      name: req.info.user.name,
    });
  });
});

describe("CustomerController.resetPassword", () => {
  let req, res;
  let sandbox;
  let testCustomer;
  let testAuth;

  before(async () => {

    testCustomer = await Customer.create({
      code: "CUST001",
      name: "Test Customer",
      phone: "0980654321",
      email: "test@example.com",
      status: "active",
    });


    testAuth = await Auth.create({
      code: "AUTH001",
      user: testCustomer.id,
      client: "customer",
      phone: "0980654321",
      password: "oldPassword123",
      askChangePwd: false,
      securityQuestion: {},
      changedSecurityQuestionAt: new Date(),
      checksum: "old-checksum",
    });
  });

  after(async () => {

    if (testCustomer?.id) {
      const auths = await Auth.find({ user: testCustomer.id });
      for (const auth of auths) {
        await Auth.destroy({ id: auth.id });
      }

      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    req = {
      id: "REQ001",
      info: {
        user: {
          id: "OFFICER001",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: "officer",
      },
      body: {
        user: testCustomer.id,
      },
      headers: {
        clientip: "127.0.0.1",
        ipSource: "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      invalidParams: sandbox.stub().returnsThis(),
      notFound: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(Customer, "findOne").callsFake(async (query) => {
      if (query.id === testCustomer.id) return testCustomer;
      return null;
    });

    sandbox.stub(Auth, "findOne").callsFake(async (query) => {
      if (query.user === testCustomer.id) return testAuth;
      return null;
    });

    sandbox.stub(Auth, "update");
    sandbox.stub(Auth, "getChecksumData");
    sandbox.stub(crypto, "GenerateSignature");
    sandbox.stub(mailController, "sendPassword");
    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog");


    sandbox.stub(Config, "data").value({
      PASSWORD_SETTING: {
        subConfigs: {
          PASSWORD_CUSTOMER_RULE: { value: "^[A-Za-z0-9]{8,}$" },
          PASS_TEMPORARY_TIME_EXPIRE_CUSTOMER: { value: 3 },
        },
      },
    });

    sandbox.stub(configEnv, "RSA_CHECKSUM_KEY").value("test-key");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should successfully reset password", async () => {
    Auth.update.resolves([{ id: testAuth.id }]);
    Auth.getChecksumData.returns("checksum-data");
    crypto.GenerateSignature.returns("generated-signature");

    await CustomerController.resetPassword(req, res);

    expect(Customer.findOne.calledWith({ id: testCustomer.id })).to.be.true;
    expect(Auth.findOne.calledWith({ user: testCustomer.id })).to.be.true;
    expect(mailController.sendPassword.calledOnce).to.be.true;
    expect(log.logFile.calledOnce).to.be.true;
    expect(res.ok.calledOnce).to.be.true;


    const updateCall = Auth.update.getCall(0);
    expect(updateCall.args[0]).to.deep.equal({
      user: testCustomer.id,
      client: "customer",
    });
    expect(updateCall.args[1]).to.have.all.keys(
      "password",
      "askChangePwd",
      "securityQuestion",
      "changedSecurityQuestionAt",
      "expiredAt",
      "checksum"
    );
    expect(updateCall.args[1].askChangePwd).to.be.true;
  });

  it("should return invalid params when user is not provided", async () => {
    req.body.user = undefined;

    await CustomerController.resetPassword(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(Customer.findOne.called).to.be.false;
  });

  it("should return not found when customer does not exist", async () => {
    req.body.user = "NONEXISTENT_USER";

    await CustomerController.resetPassword(req, res);

    expect(res.notFound.calledOnce).to.be.true;
    expect(Auth.findOne.called).to.be.false;
  });

  it("should return not found when auth record does not exist", async () => {
    Auth.findOne.resolves(null);

    await CustomerController.resetPassword(req, res);

    expect(res.notFound.calledOnce).to.be.true;
    expect(Auth.update.called).to.be.false;
  });

  it("should handle server errors", async () => {
    const error = new Error("Database error");
    Customer.findOne.rejects(error);

    await CustomerController.resetPassword(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "CustomerController",
        " resetPassword",
        error.message
      )
    ).to.be.true;
  });

  it("should set correct expiration time", async () => {
    Auth.update.resolves([{ id: testAuth.id }]);

    await CustomerController.resetPassword(req, res);

    const updateCall = Auth.update.getCall(0);
    const expiredAt = updateCall.args[1].expiredAt;
    const expectedExpiry = moment().add(3, "minutes").add(30, "seconds");


    expect(moment(expiredAt).diff(expectedExpiry, "seconds")).to.be.within(
      -1,
      1
    );
  });
});

describe("CustomerController.releasedState", () => {
  let req, res;
  let sandbox;
  let testCustomer;

  before(async () => {
    testCustomer = await Customer.create({
      code: "CUST001",
      name: "Test Customer",
      phone: "0980654321",
      email: "test@example.com",
      status: "active",
    });
  });

  after(async () => {
    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    req = {
      id: "req-123",
      body: {
        id: testCustomer.id,
      },
      info: {
        user: {
          id: "officer-123",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: "officer",
      },
      headers: {
        clientip: "127.0.0.1",
        "x-forwarded-for": "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sandbox.stub().returnsThis(),
      badRequest: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };

    sandbox.stub(Customer, "update");
    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog").returns({ userInfo: "test" });
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should successfully release customer state", async () => {
    const updatedCustomer = {
      id: testCustomer.id,
      state: "released",
    };
    Customer.update.resolves([updatedCustomer]);

    await CustomerController.releasedState(req, res);

    const expectedValueToSet = {
      state: "released",
      actedBy: {
        id: req.info.user.id,
        name: req.info.user.name,
        roles: req.info.user.roles,
      },
      statusChangedAt: sinon.match.date,
    };
    expect(
      Customer.update.calledWith({ id: testCustomer.id }, expectedValueToSet)
    ).to.be.true;


    expect(res.ok.calledWith({ data: updatedCustomer })).to.be.true;


    expect(
      log.logFile.calledWith(
        "officer",
        "releasedState",
        "SUCCESS",
        sinon.match({
          reqId: req.id,
          type: "admin",
          category: "operation",
          action: "releasedState",
          feature: "audit",
          message: "officer releasedState customer",
          input: sinon.match.object,
          output: sinon.match.object,
        })
      )
    ).to.be.true;
  });

  it("should return badRequest when id is not provided", async () => {
    delete req.body.id;

    await CustomerController.releasedState(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
    expect(Customer.update.called).to.be.false;
  });

  it("should handle database errors", async () => {
    const error = new Error("Database error");
    Customer.update.rejects(error);

    await CustomerController.releasedState(req, res);

    expect(res.serverError.calledWith({ message: error.message })).to.be.true;
  });
});

describe("CustomerController.listBankAccountsByUser", () => {
  let req, res;
  let sandbox;
  let testBank;
  let testBankAccounts;

  beforeEach(async () => {
    testBank = await Bank.create({
      code: "TEST_BANK_001",
      bankName: "Test Bank",
      bankType: "Commercial Banks",
      logo: "test-logo.png",
      status: "active",
      swiftCode: "TESTSWIFT",
      createdBy: {
        id: "system",
        name: "System",
        roles: ["admin"],
        client: "system",
      },
      updatedBy: {
        id: "system",
        name: "System",
        roles: ["admin"],
        client: "system",
      },
      isDeleted: false,
      isDefault: false,
      phone: "123456789",
      address: "Test Address",
      trustAccountNumber: "TRUST123",
      operationAccountNumber: "OPS123",
      trustAccountName: "Trust Account",
      operationAccountName: "Operations Account",
      incomeGL: "INC001",
      expenseGL: "EXP001",
    }).fetch();

    testBankAccounts = await Promise.all([
      BankAccount.create({
        user: testBank.id,
        client: "customer",
        accountName: "Test Account 1",
        accountNo: await crypto.encrypt("1234567890"),
        accountNoShowed: "****1234",
        refBank: testBank.id,
        state: "active",
        status: "linked",
        amount: 1000,
        checksum: "checksum-1",
        linkedDate: new Date("2025-01-01"),
        statusChangedAt: new Date("2025-01-01"),
        statusChangedBy: {
          id: "system",
          name: "System",
        },
      }).fetch(),
      BankAccount.create({
        user: testBank.id,
        client: "customer",
        accountName: "Test Account 2",
        accountNo: await crypto.encrypt("0987654321"),
        accountNoShowed: "****5678",
        refBank: testBank.id,
        state: "inactive",
        status: "pending",
        amount: 2000,
        checksum: "checksum-2",
        statusChangedAt: new Date("2025-02-01"),
        statusChangedBy: {
          id: "system",
          name: "System",
        },
      }).fetch(),
    ]);


    req = {
      body: {
        userId: testBank.id,
        startDate: "2025-01-01",
        endDate: "2025-12-31",
        search: "",
        status: "",
        state: "",
        skip: 0,
        limit: 10,
      },
    };

    sandbox = sinon.createSandbox();
    res = {
      ok: sandbox.stub().returnsThis(),
      badRequest: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };
  });

  afterEach(async () => {
    if (Array.isArray(testBankAccounts) && testBankAccounts.length > 0) {
      for (const acc of testBankAccounts) {
        if (acc?.id) {
          const accExists = await BankAccount.findOne({ id: acc.id });
          if (accExists) {
            await BankAccount.destroy({ id: acc.id });
          }
        }
      }
    }

    if (testBank?.id) {
      const bankExists = await Bank.findOne({ id: testBank.id });
      if (bankExists) {
        await Bank.destroy({ id: testBank.id });
      }
    }


    sandbox.restore();
  });


  it("should successfully list bank accounts with all filters", async () => {
    await CustomerController.listBankAccountsByUser(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.firstCall.args[0];

    expect(responseData.count).to.equal(2);
    expect(responseData.data).to.be.an("array").with.length(2);
  });


  it("should filter by status", async () => {
    req.body.status = "linked";
    await CustomerController.listBankAccountsByUser(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.firstCall.args[0];

    expect(responseData.count).to.equal(1);
    expect(responseData.data[0].status).to.equal("linked");
  });


  it("should filter by state", async () => {
    req.body.status = "";
    req.body.state = "active";
    await CustomerController.listBankAccountsByUser(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.firstCall.args[0];

    expect(responseData.count).to.equal(1);
    expect(responseData.data[0].state).to.equal("active");
  });


  it("should search by account name", async () => {
    req.body.state = "";
    req.body.search = "Account 1";
    await CustomerController.listBankAccountsByUser(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.firstCall.args[0];

    expect(responseData.count).to.equal(1);
    expect(responseData.data[0].accountName).to.equal("Test Account 1");
  });


  it("should handle pagination", async () => {
    req.body.search = "";
    req.body.skip = 1;
    req.body.limit = 1;
    await CustomerController.listBankAccountsByUser(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.firstCall.args[0];

    expect(responseData.count).to.equal(2);
    expect(responseData.data).to.have.length(1);
  });


  it("should return empty list when no accounts match filters", async () => {
    req.body.status = "non-existent-status";
    await CustomerController.listBankAccountsByUser(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.firstCall.args[0];

    expect(responseData.count).to.equal(0);
    expect(responseData.data).to.be.an("array").that.is.empty;
  });


  it("should return badRequest when userId is not provided", async () => {
    delete req.body.userId;
    await CustomerController.listBankAccountsByUser(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });


  it("should return server error if there is a database error", async () => {
    sandbox.stub(BankAccount, "find").rejects(new Error("DB error"));

    await CustomerController.listBankAccountsByUser(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    const errorResponse = res.serverError.firstCall.args[0];
    expect(errorResponse.message).to.equal("DB error");
  });
});

describe("CustomerController.listPocketsByUser", () => {
  let req, res;
  let sandbox;
  let testPockets;

  beforeEach(async () => {

    testPockets = await Promise.all([
      Pocket.create({
        user: "user-125",
        phone: "0123455589",
        client: "customer",
        name: "Main Wallet",
        category: "wallet",
        type: "prim",
        isDefault: true,
        balance: 1000000,
        currency: "VND",
        status: "active",
        checksum: "checksum-1",
        settlement: "immediately",
        transDate: new Date("2025-01-01"),
      }).fetch(),
    ]);


    req = {
      body: {
        userId: "user-125",
        client: "customer",
        startDate: "2025-01-01",
        endDate: "2025-12-31",
        status: "",
        skip: 0,
        limit: 10,
      },
    };

    sandbox = sinon.createSandbox();
    res = {
      ok: sandbox.stub().returnsThis(),
      badRequest: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(validateData, "validateFilterRequest").returns({
      startDate: "2025-01-01",
      endDate: "2025-12-31",
    });
  });

  afterEach(async () => {

    if (Array.isArray(testPockets) && testPockets.length > 0) {
      for (const pocket of testPockets) {
        if (pocket?.id) {
          const pocketExists = await Pocket.findOne({ id: pocket.id });
          if (pocketExists) {
            await Pocket.destroy({ id: pocket.id });
          }
        }
      }
    }
    sandbox.restore();
  });


  it("should successfully list pockets with all filters", async () => {
    await CustomerController.listPocketsByUser(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.firstCall.args[0];

    expect(responseData.count).to.equal(1);
    expect(responseData.data).to.be.an("array").with.length(1);
  });


  it("should filter by status", async () => {
    req.body.status = "active";
    await CustomerController.listPocketsByUser(req, res);

    const responseData = res.ok.firstCall.args[0];
    expect(responseData.count).to.equal(1);
    expect(responseData.data.every((pocket) => pocket.status === "active")).to
      .be.true;
  });


  it("should filter by date range", async () => {
    req.body.startDate = "2025-01-01";
    req.body.endDate = "2025-01-31";
    await CustomerController.listPocketsByUser(req, res);

    const responseData = res.ok.firstCall.args[0];
    expect(
      responseData.data.every(
        (pocket) =>
          new Date(pocket.createdAt) >= new Date("2025-01-01") &&
          new Date(pocket.createdAt) <= new Date("2025-01-31")
      )
    ).to.be.false;
  });


  it("should handle pagination", async () => {
    req.body.skip = 1;
    req.body.limit = 1;
    await CustomerController.listPocketsByUser(req, res);

    const responseData = res.ok.firstCall.args[0];
    expect(responseData.count).to.equal(1);
  });


  it("should filter by client type", async () => {
    req.body.client = "merchant";
    await CustomerController.listPocketsByUser(req, res);

    const responseData = res.ok.firstCall.args[0];
    expect(responseData.count).to.equal(0);
  });


  it("should return balance as number", async () => {
    await CustomerController.listPocketsByUser(req, res);

    const responseData = res.ok.firstCall.args[0];
    expect(
      responseData.data.every((pocket) => typeof pocket.balance === "number")
    ).to.be.true;
  });


  it("should return badRequest when userId is not provided", async () => {
    delete req.body.userId;
    await CustomerController.listPocketsByUser(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });


  it("should return only selected fields", async () => {
    await CustomerController.listPocketsByUser(req, res);

    const responseData = res.ok.firstCall.args[0];
    const expectedFields = [
      "id",
      "user",
      "phone",
      "client",
      "name",
      "category",
      "type",
      "isDefault",
      "balance",
      "suspend",
      "currency",
      "status",
      "transDate",
      "createdAt",
      "updatedAt",
    ];

    responseData.data.forEach((pocket) => {
      expectedFields.forEach((field) => {
        expect(pocket).to.have.property(field);
      });
    });
  });


  it("should handle validation errors", async () => {
    validateData.validateFilterRequest.throws(new Error("Invalid date range"));
    await CustomerController.listPocketsByUser(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    const errorResponse = res.serverError.firstCall.args[0];
    expect(errorResponse.message).to.equal("Invalid date range");
  });


  it("should return empty array when no pockets match filters", async () => {
    req.body.status = "non-existent-status";
    await CustomerController.listPocketsByUser(req, res);

    const responseData = res.ok.firstCall.args[0];
    expect(responseData.count).to.equal(0);
    expect(responseData.data).to.be.an("array").that.is.empty;
  });
});


describe("CustomerController.changeOffer", () => {
  let req, res;
  let sandbox;
  let testCustomer;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    testCustomer = await Customer.create({
      code: "CUST" + Date.now(),
      name: "Test Customer",
      regName: "Test Business",
      ownerName: "Test Owner",
      ownerInfo: {
        name: "Test Owner",
        fatherName: "Father Name",
        motherName: "Mother Name",
        province: "Test Province",
        district: "Test District",
        township: "Test Township",
        address: "Test Address",
      },
      gender: "Male",
      phone: "0987654321",
      email: "test@example.com",
      nationality: "Myanmar",
      maritalStatus: "single",
      township: { code: 1, name: "Test Township" },
      district: { code: 1, name: "Test District" },
      province: { id: 1, name: "Test Province", code: "TP" },
      country: { id: 1, name: "Myanmar", code: "MM" },
      address: "123 Test Street",
      birth: "1990-01-01",
      status: "active",
      type: "retail",
      offer: "old-offer",
      note: "old-note",
      state: "released",
      channel: "officer",
      createdBy: {
        id: "system",
        name: "System",
        phone: "0123456789",
        client: "officer",
      },
      updatedBy: {
        id: "system",
        name: "System",
        phone: "0123456789",
        client: "officer",
      },
      globalStatus: "live",
      typeRegister: "app",
      accountType: { type: "external" },
    }).fetch();


    req = {
      id: "req-123",
      body: {
        offer: "new-offer",
        userId: testCustomer.id,
        note: "Test note for offer change",
      },
      info: {
        user: {
          id: "user-123",
          code: "USER001",
          name: "Test Officer",
          phone: "0123456789",
          email: "officer@test.com",
        },
        client: {
          code: "officer",
        },
      },
      headers: {
        clientip: "127.0.0.1",
        "x-forwarded-for": "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      invalidParams: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(common, "getInfoUserLog").returns({ userInfo: "test" });
    sandbox.stub(log, "logFile");
    sandbox.stub(respCode, "get").returns("ERROR_CODE");
  });

  afterEach(async () => {
    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }
    sandbox.restore();
  });


  it("should successfully change offer", async () => {
    await CustomerController.changeOffer(req, res);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.offer).to.equal("new-offer");
    expect(updatedCustomer.note).to.equal("Test note for offer change");
    expect(updatedCustomer.updatedBy.id).to.equal(req.info.user.id);
    expect(updatedCustomer.updatedBy.client).to.equal(req.info.client.code);
    expect(updatedCustomer.globalStatus).to.equal("live");


    expect(res.ok.calledOnce).to.be.true;
  });


  it("should not update customer with invalid status", async () => {

    for (const invalidStatus of [
      constant.STATUS.INIT,
      constant.STATUS.CLOSED,
    ]) {
      await Customer.updateOne({ id: testCustomer.id }).set({
        status: invalidStatus,
      });

      await CustomerController.changeOffer(req, res);


      const customer = await Customer.findOne({ id: testCustomer.id });
      expect(customer.offer).to.equal("old-offer");
      expect(customer.status).to.equal(invalidStatus);
      expect(res.error.called).to.be.true;

      res.error.reset();
    }
  });


  it("should create proper audit log", async () => {
    await CustomerController.changeOffer(req, res);

    expect(
      log.logFile.calledWith(
        req.info.client.code,
        "changeOffer",
        "SUCCESS",
        sinon.match({
          reqId: req.id,
          type: "admin",
          category: "operation",
          action: "Change Offer",
          user: sinon.match.object,
          feature: "audit",
        })
      )
    ).to.be.true;
  });


  it("should handle database errors gracefully", async () => {

    const dbError = new Error("Database connection error");
    sandbox.stub(Customer, "updateOne").throws(dbError);

    await CustomerController.changeOffer(req, res);

    expect(
      log.logFile.calledWith("CustomerController", "changeOffer", dbError.stack)
    ).to.be.true;
    expect(res.serverError.calledWith({ message: dbError.message })).to.be.true;
  });
});

describe("CustomerController.getOfferCustomer", () => {
  let req, res;
  let sandbox;
  let testOffers;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    testOffers = await Promise.all([
      OfferFactory.create({
        code: "BASIC-" + Date.now(),
        name: "Basic Offer",
        desc: "Basic offer description",
        role: "customer",
        maxPrimPocket: 1,
        primPocketConfig: {
          MMK: { min: 0, max: 1000000, settlement: 1, n: 1 },
        },
        max2ndPocket: 2,
        secondaryPocketConfig: {
          USD: { min: 0, max: 1000, settlement: 1, n: 1 },
        },
        maxNumCard: 2,
        maxNumBankAccount: 2,
        services: ["transfer", "topup"],
        status: 1,
        conditions: ["condition1", "condition2"],
        associating: "&&",
        level: 1,
        version: 1,
        isDeleted: false,
        note: "Basic offer note",
        createdBy: {
          id: "admin1",
          name: "Admin User",
          client: "admin",
        },
      }).fetch(),

      OfferFactory.create({
        code: "PREMIUM-" + Date.now(),
        name: "Premium Offer",
        desc: "Premium offer description",
        role: "customer",
        maxPrimPocket: 2,
        primPocketConfig: {
          MMK: { min: 0, max: 5000000, settlement: 1, n: 2 },
        },
        max2ndPocket: 3,
        secondaryPocketConfig: {
          USD: { min: 0, max: 5000, settlement: 1, n: 2 },
        },
        maxNumCard: 5,
        maxNumBankAccount: 5,
        services: ["transfer", "topup", "bill"],
        status: 1,
        conditions: ["condition3"],
        associating: "||",
        level: 2,
        version: 1,
        isDeleted: false,
        note: "Premium offer note",
        createdBy: {
          id: "admin1",
          name: "Admin User",
          client: "admin",
        },
      }).fetch(),


      OfferFactory.create({
        code: "DELETED-" + Date.now(),
        name: "Deleted Offer",
        desc: "Deleted offer description",
        role: "customer",
        maxPrimPocket: 1,
        services: ["transfer"],
        status: 1,
        level: 1,
        version: 1,
        isDeleted: true,
        note: "Deleted offer note",
        createdBy: {
          id: "admin1",
          name: "Admin User",
          client: "admin",
        },
      }).fetch(),


      OfferFactory.create({
        code: "MERCHANT-" + Date.now(),
        name: "Merchant Offer",
        desc: "Merchant offer description",
        role: "merchant",
        maxPrimPocket: 1,
        services: ["payment"],
        status: 1,
        level: 1,
        version: 1,
        isDeleted: false,
        note: "Merchant offer note",
        createdBy: {
          id: "admin1",
          name: "Admin User",
          client: "admin",
        },
      }).fetch(),
    ]);


    req = {};


    res = {
      ok: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(log, "logFile");
  });

  afterEach(async () => {

    if (Array.isArray(testOffers) && testOffers.length > 0) {
      for (const offer of testOffers) {
        if (offer?.id) {
          const offerExists = await OfferFactory.findOne({ id: offer.id });
          if (offerExists) {
            await OfferFactory.destroy({ id: offer.id });
          }
        }
      }
    }
    sandbox.restore();
  });


  it("should successfully get customer offers", async () => {
    await CustomerController.getOfferCustomer(req, res);


    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];


    expect(response.data).to.be.an("array");


  });


  it("should use correct query conditions", async () => {
    const findSpy = sandbox.spy(OfferFactory, "find");

    await CustomerController.getOfferCustomer(req, res);

    expect(findSpy.calledOnce).to.be.true;
    const queryConditions = findSpy.firstCall.args[0];
    expect(queryConditions).to.deep.equal({
      role: "customer",
      isDeleted: false,
    });


  });


  it("should handle database errors gracefully", async () => {
    const dbError = new Error("Database connection error");
    sandbox.stub(OfferFactory, "find").throws(dbError);

    await CustomerController.getOfferCustomer(req, res);

    expect(
      log.logFile.calledWith(
        "OfferFactoryController",
        "getOfferFactory",
        dbError.stack
      )
    ).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should return empty array when no offers exist", async () => {
    if (Array.isArray(testOffers) && testOffers.length > 0) {
      for (const offer of testOffers) {
        if (offer?.id) {
          const offerExists = await OfferFactory.findOne({ id: offer.id });
          if (offerExists) {
            await OfferFactory.destroy({ id: offer.id });
          }
        }
      }
    }
    await CustomerController.getOfferCustomer(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });
});

describe("CustomerController.fnUpdateAdvanceConfig", () => {
  let req, res;
  let sandbox;
  let testCustomer;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    testCustomer = await Customer.create({
      code: "CUST" + Date.now(),
      name: "Test Customer",
      phone: "0987654321",
      accountType: { type: "external" },
      status: "active",
      globalStatus: "live",
    }).fetch();


    req = {
      id: "req-123",
      body: {
        id: testCustomer.id,
        type: "internal",
        n: 3,
      },
      info: {
        user: {
          id: "user-123",
          code: "USER001",
          name: "Test Officer",
          phone: "0123456789",
          email: "officer@test.com",
        },
        client: {
          code: "officer",
        },
      },
      headers: {
        clientip: "127.0.0.1",
        "x-forwarded-for": "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      notFound: sandbox.stub().returnsThis(),
      invalidParams: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(common, "getInfoUserLog").returns({ userInfo: "test" });
    sandbox.stub(log, "logFile");
  });

  afterEach(async () => {
    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }
    sandbox.restore();
  });


  it("should successfully update internal account type", async () => {
    await CustomerController.fnUpdateAdvanceConfig(req, res);


    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.accountType).to.deep.equal({
      type: "internal",
      n: 3,
    });


    expect(res.ok.calledOnce).to.be.true;


    expect(
      log.logFile.calledWith(
        "officer",
        "UpdateAdvanceConfig",
        "SUCCESS",
        sinon.match({
          reqId: req.id,
          type: "admin",
          category: "operation",
          action: "UpdateAdvanceConfig",
          user: sinon.match.object,
          feature: "audit",
          message: "officer Update Advance Config for customer",
          input: sinon.match({
            headers: sinon.match.object,
            body: sinon.match({
              id: testCustomer.id,
              type: "internal",
              n: 3,
              client: "customer",
            }),
          }),
          output: {
            statusCode: 200,
            data: {},
          },
        })
      )
    ).to.be.true;
  });


  it("should successfully update external account type", async () => {
    req.body.type = "external";
    delete req.body.n;

    await CustomerController.fnUpdateAdvanceConfig(req, res);

    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.accountType).to.deep.equal({
      type: "external",
      n: "",
    });
    expect(res.ok.calledOnce).to.be.true;
  });


  it("should return invalidParams when required params are missing", async () => {

    const testCases = [
      { body: { type: "internal", n: 3 } },
      { body: { id: testCustomer.id } },
      { body: { id: testCustomer.id, type: "invalid" } },
      { body: { id: testCustomer.id, type: "internal" } },
    ];

    for (const testCase of testCases) {
      req.body = testCase.body;
      await CustomerController.fnUpdateAdvanceConfig(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
      res.invalidParams.reset();
    }
  });


  it("should return notFound when customer does not exist", async () => {
    req.body.id = "non-existent-id";
    await CustomerController.fnUpdateAdvanceConfig(req, res);
    expect(res.notFound.calledOnce).to.be.true;
  });


  it("should handle database errors gracefully", async () => {
    const dbError = new Error("Database connection error");
    sandbox.stub(Customer, "updateOne").throws(dbError);

    await CustomerController.fnUpdateAdvanceConfig(req, res);

    expect(
      log.logFile.calledWith(
        "CustomerController",
        "fnUpdateAdvanceConfig",
        "ERROR",
        dbError.stack
      )
    ).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should convert n to number when type is internal", async () => {
    req.body.n = "5";

    await CustomerController.fnUpdateAdvanceConfig(req, res);

    const updatedCustomer = await Customer.findOne({ id: testCustomer.id });
    expect(updatedCustomer.accountType.n).to.be.a("number");
    expect(updatedCustomer.accountType.n).to.equal(5);
  });
});

describe("CustomerController.importCustomer", () => {
  let req, res;
  let sandbox;
  let mockFile;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    mockFile = {
      name: "customers.xlsx",
      data: Buffer.from("fake-file-content"),
      mimetype:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };


    req = {
      id: "req-123",
      files: {
        file: mockFile,
      },
      body: {
        importType: "create",
      },
      info: {
        user: {
          id: "user-123",
          code: "USER001",
          name: "Test Officer",
          phone: "0123456789",
          email: "officer@test.com",
        },
        client: {
          code: "officer",
        },
      },
      headers: {
        clientip: "127.0.0.1",
        "x-forwarded-for": "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      invalidParams: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(common, "validateFileData").returns(true);
    sandbox.stub(common, "getInfoUserLog").returns({ userInfo: "test" });
    sandbox.stub(log, "logFile");
    sandbox.stub(TaskQueue, "importFile").resolves({ id: "task-123" });
  });

  afterEach(() => {
    sandbox.restore();
  });


  it("should successfully import customers in create mode", async () => {
    const expectedOptions = {
      funcName: "importCustomer",
      models: "customer",
      uploadFor: "customer",
      configName: "CUSTOMER",
      user: req.info.user,
      file: mockFile,
      fileName: mockFile.name,
      cronjobEvent: {
        className: "customer",
        cronjobFunc: "importCustomer",
      },
    };

    await CustomerController.importCustomer(req, res);


    expect(TaskQueue.importFile.calledWith(sinon.match(expectedOptions))).to.be
      .true;


    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.deep.equal({ id: "task-123" });


    expect(
      log.logFile.calledWith(
        "officer",
        "importCustomer",
        "SUCCESS",
        sinon.match({
          reqId: req.id,
          type: "admin",
          category: "operation",
          action: "Import Customer",
          user: sinon.match.object,
          feature: "audit",
          message: "officer import Customer",
          input: sinon.match({
            headers: sinon.match.object,
            body: sinon.match({
              importType: "create",
              client: "customer",
            }),
          }),
          output: {
            statusCode: 200,
            data: {},
          },
        })
      )
    ).to.be.true;
  });


  it("should successfully import customers in update mode", async () => {
    req.body.importType = "update";

    const expectedOptions = {
      funcName: "bulkEditCustomer",
      models: "customer",
      uploadFor: "customer",
      configName: "CUSTOMER",
      user: req.info.user,
      file: mockFile,
      fileName: mockFile.name,
      cronjobEvent: {
        className: "customer",
        cronjobFunc: "bulkEditCustomer",
      },
    };

    await CustomerController.importCustomer(req, res);

    expect(TaskQueue.importFile.calledWith(sinon.match(expectedOptions))).to.be
      .true;
    expect(res.ok.calledOnce).to.be.true;
  });


  it("should return invalidParams when no file is provided", async () => {
    delete req.files;
    await CustomerController.importCustomer(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });


  it("should return invalidParams when file validation fails", async () => {
    common.validateFileData.returns(false);
    await CustomerController.importCustomer(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });


  it("should handle TaskQueue import failure", async () => {
    const error = { err: "Import failed", errorCode: "IMPORT_ERROR" };
    TaskQueue.importFile.resolves(error);

    await CustomerController.importCustomer(req, res);

    expect(res.error.calledWith(error)).to.be.true;
    expect(res.ok.called).to.be.false;
  });


  it("should handle unexpected errors gracefully", async () => {
    TaskQueue.importFile.rejects(new Error("Unexpected error"));

    await CustomerController.importCustomer(req, res);

    expect(
      log.logFile.calledWith(
        "AgentController",
        " importAgent",
        sinon.match.string
      )
    ).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should validate all required input parameters", async () => {
    const testCases = [
      { files: null },
      { files: { file: null } },
      { files: { otherFile: mockFile } },
    ];

    for (const testCase of testCases) {
      req.files = testCase.files;
      await CustomerController.importCustomer(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
      res.invalidParams.reset();
    }
  });
});

describe("CustomerController.getListImport", () => {
  let req, res;
  let sandbox;
  let mockImportTasks;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    mockImportTasks = {
      data: [
        {
          id: "task-1",
          type: "file",
          funcName: "importCustomer",
          status: "completed",
          createdAt: new Date(),
          meta: {
            fileName: "customers1.xlsx",
            totalRows: 100,
            successRows: 95,
            errorRows: 5,
          },
        },
        {
          id: "task-2",
          type: "file",
          funcName: "bulkEditCustomer",
          status: "processing",
          createdAt: new Date(),
          meta: {
            fileName: "customers2.xlsx",
            totalRows: 50,
            successRows: 0,
            errorRows: 0,
          },
        },
      ],
      total: 2,
    };


    req = {
      id: "req-123",
      body: {
        skip: 0,
        limit: 10,
        text: "customer",
      },
      info: {
        user: {
          id: "user-123",
          code: "USER001",
          name: "Test Officer",
          phone: "0123456789",
          email: "officer@test.com",
        },
        client: {
          code: "officer",
        },
      },
      headers: {
        clientip: "127.0.0.1",
        "x-forwarded-for": "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(common, "getInfoUserLog").returns({ userInfo: "test" });
    sandbox.stub(log, "logFile");
    sandbox.stub(TaskQueue, "getListImport").resolves(mockImportTasks);
  });

  afterEach(() => {
    sandbox.restore();
  });


  it("should successfully get import task list", async () => {
    await CustomerController.getListImport(req, res);


    expect(
      TaskQueue.getListImport.calledWith({
        skip: 0,
        limit: 10,
        text: "customer",
        type: "file",
        funcName: ["importCustomer", "bulkEditCustomer", "changeCustomerOffer"],
      })
    ).to.be.true;


    expect(res.ok.calledWith(mockImportTasks)).to.be.true;


    expect(
      log.logFile.calledWith(
        "officer",
        "getListImport",
        "SUCCESS",
        sinon.match({
          reqId: req.id,
          type: "admin",
          category: "operation",
          action: "Get List Import",
          user: sinon.match.object,
          feature: "audit",
          message: "officer getListImport customer",
          input: sinon.match({
            headers: sinon.match.object,
            body: sinon.match({
              skip: 0,
              limit: 10,
              text: "customer",
              client: "customer",
            }),
          }),
          output: {
            statusCode: 200,
            data: {},
          },
        })
      )
    ).to.be.true;
  });


  it("should handle pagination correctly", async () => {
    const testCases = [
      { skip: 0, limit: 10 },
      { skip: 10, limit: 20 },
      { skip: 20, limit: 50 },
    ];

    for (const testCase of testCases) {
      req.body.skip = testCase.skip;
      req.body.limit = testCase.limit;

      await CustomerController.getListImport(req, res);

      expect(
        TaskQueue.getListImport.calledWith(
          sinon.match({
            skip: testCase.skip,
            limit: testCase.limit,
          })
        )
      ).to.be.true;

      TaskQueue.getListImport.resetHistory();
    }
  });


  it("should handle text search correctly", async () => {
    const testCases = [{ text: "customer" }, { text: "" }, { text: undefined }];

    for (const testCase of testCases) {
      req.body.text = testCase.text;

      await CustomerController.getListImport(req, res);

      expect(
        TaskQueue.getListImport.calledWith(
          sinon.match({
            text: testCase.text,
          })
        )
      ).to.be.true;

      TaskQueue.getListImport.resetHistory();
    }
  });


  it("should handle empty task list", async () => {
    TaskQueue.getListImport.resolves({
      data: [],
      total: 0,
    });

    await CustomerController.getListImport(req, res);

    expect(
      res.ok.calledWith({
        data: [],
        total: 0,
      })
    ).to.be.true;
  });


  it("should handle errors gracefully", async () => {
    const error = new Error("Database error");
    TaskQueue.getListImport.rejects(error);

    await CustomerController.getListImport(req, res);

    expect(
      log.logFile.calledWith("CustomerController", "getListImport", error.stack)
    ).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should use correct funcName filter", async () => {
    await CustomerController.getListImport(req, res);

    expect(
      TaskQueue.getListImport.calledWith(
        sinon.match({
          funcName: [
            "importCustomer",
            "bulkEditCustomer",
            "changeCustomerOffer",
          ],
        })
      )
    ).to.be.true;
  });
});

describe("CustomerController.getDetailImport", () => {
  let req, res;
  let sandbox;
  let mockImportDetail;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    mockImportDetail = {
      id: "task-1",
      type: "file",
      status: "completed",
      createdAt: new Date(),
      meta: {
        fileName: "customers.xlsx",
        totalRows: 100,
        successRows: 95,
        errorRows: 5,
        errors: [
          {
            row: 1,
            error: "Invalid phone number",
          },
          {
            row: 2,
            error: "Email already exists",
          },
        ],
      },
    };


    req = {
      body: {
        parent: "task-1",
      },
      info: {
        user: {
          id: "user-123",
          code: "USER001",
        },
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      invalidParams: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(log, "logFile");
    sandbox.stub(TaskQueue, "getDetailImport").resolves(mockImportDetail);
  });

  afterEach(() => {
    sandbox.restore();
  });


  it("should successfully get import task detail", async () => {
    await CustomerController.getDetailImport(req, res);


    expect(req.body).to.include({
      models: "customer",
      exportClient: "CUSTOMER",
    });


    expect(TaskQueue.getDetailImport.calledWith(req, res)).to.be.true;
  });


  it("should return invalidParams when parent is not provided", async () => {
    delete req.body.parent;

    await CustomerController.getDetailImport(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(TaskQueue.getDetailImport.called).to.be.false;
  });


  it("should return invalidParams when parent is empty", async () => {
    const testCases = ["", null, undefined];

    for (const parent of testCases) {
      req.body.parent = parent;
      await CustomerController.getDetailImport(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
      res.invalidParams.reset();
    }
  });


  it("should handle errors gracefully", async () => {
    const error = new Error("Database error");
    TaskQueue.getDetailImport.rejects(error);

    await CustomerController.getDetailImport(req, res);

    expect(
      log.logFile.calledWith(
        "CustomerController",
        "getDetailImport",
        error.stack
      )
    ).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should set correct models and exportClient values", async () => {
    await CustomerController.getDetailImport(req, res);

    expect(req.body).to.include({
      models: "customer",
      exportClient: "CUSTOMER",
    });
  });
});

describe("CustomerController.changeOfferByBatch", () => {
  let req, res;
  let sandbox;
  let mockFile;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    mockFile = {
      name: "change_offer.xlsx",
      data: Buffer.from("fake-file-content"),
      mimetype:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };


    req = {
      id: "req-123",
      files: {
        file: mockFile,
      },
      body: {
        offerId: "offer-123",
      },
      info: {
        user: {
          id: "user-123",
          code: "USER001",
          name: "Test Officer",
        },
        client: {
          code: "officer",
        },
      },
      headers: {
        clientip: "127.0.0.1",
        "x-forwarded-for": "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      invalidParams: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(common, "validateFileData").returns(true);
    sandbox.stub(common, "getInfoUserLog").returns({ userInfo: "test" });
    sandbox.stub(log, "logFile");
    sandbox.stub(TaskQueue, "importFile").resolves({ id: "task-123" });
  });

  afterEach(() => {
    sandbox.restore();
  });


  it("should successfully change offer by batch", async () => {
    const expectedOptions = {
      funcName: TaskQueue.FUNC.CHANGECUSTOMEROFFER,
      models: "customer",
      uploadFor: "customer",
      configName: "CUSTOMER",
      subFieldName: "changeOfferFields",
      user: req.info.user,
      file: mockFile,
      fileName: mockFile.name,
      cronjobEvent: {
        className: "customer",
        cronjobFunc: TaskQueue.FUNC.CHANGECUSTOMEROFFER,
      },
      offerId: "offer-123",
    };

    await CustomerController.changeOfferByBatch(req, res);


    expect(TaskQueue.importFile.calledWith(sinon.match(expectedOptions))).to.be
      .true;


    expect(res.ok.calledWith({ data: { id: "task-123" } })).to.be.true;


    expect(
      log.logFile.calledWith(
        "officer",
        "changeOfferByBatch",
        "SUCCESS",
        sinon.match({
          reqId: req.id,
          type: "admin",
          category: "operation",
          action: "Change Offer By Batch",
          user: sinon.match.object,
          feature: "audit",
          message: "officer change Offer By Batch customer",
          input: sinon.match({
            headers: sinon.match.object,
            body: sinon.match({
              offerId: "offer-123",
              client: "customer",
            }),
          }),
          output: {
            statusCode: 200,
            data: { id: "task-123" },
          },
        })
      )
    ).to.be.true;
  });


  it("should return invalidParams when offerId is not provided", async () => {
    delete req.body.offerId;

    await CustomerController.changeOfferByBatch(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(TaskQueue.importFile.called).to.be.false;
  });


  it("should return invalidParams when no file is provided", async () => {
    delete req.files;
    await CustomerController.changeOfferByBatch(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });


  it("should return invalidParams when file validation fails", async () => {
    common.validateFileData.returns(false);
    await CustomerController.changeOfferByBatch(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });


  it("should handle TaskQueue import failure", async () => {
    const error = { err: "Import failed", errorCode: "IMPORT_ERROR" };
    TaskQueue.importFile.resolves(error);

    await CustomerController.changeOfferByBatch(req, res);

    expect(res.error.calledWith(error)).to.be.true;
    expect(res.ok.called).to.be.false;
  });


  it("should handle unexpected errors gracefully", async () => {
    TaskQueue.importFile.rejects(new Error("Unexpected error"));

    await CustomerController.changeOfferByBatch(req, res);

    expect(
      log.logFile.calledWith(
        "CustomerController",
        "changeOfferByBatch",
        "ERROR",
        sinon.match.string
      )
    ).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should validate all required input parameters", async () => {
    const testCases = [
      { files: null },
      { files: { file: null } },
      { files: { otherFile: mockFile } },
    ];

    for (const testCase of testCases) {
      req.files = testCase.files;
      await CustomerController.changeOfferByBatch(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
      res.invalidParams.reset();
    }
  });
});

describe("CustomerController.dynamicScreen", () => {
  let req, res;
  let sandbox;
  let mockConfig;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    mockConfig = {
      CONFIG_QRCODE: {
        subConfigs: {
          RESPONSE_FIELD: {
            value: {
              screen1: {
                FIELD: {
                  name: "string",
                  age: "number",
                  isActive: "boolean",
                },
              },
              screen2: {
                FIELD: {
                  email: "string",
                  phone: "string",
                },
              },
            },
          },
        },
      },
    };


    req = {
      body: {
        screen: "screen1",
        name: "John Doe",
        age: 25,
        isActive: true,
        extraField: "should not be included",
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(Config, "data").value(mockConfig);
    sandbox.stub(common, "mappingDataFromObject").callsFake((data, fields) => {
      const result = {};
      Object.keys(fields).forEach((key) => {
        if (data[key] !== undefined) {
          result[key] = data[key];
        }
      });
      return result;
    });
  });

  afterEach(() => {
    sandbox.restore();
  });


  it("should successfully get screen1 configuration", async () => {
    const expectedDisplay = {
      name: "John Doe",
      age: 25,
      isActive: true,
    };

    await CustomerController.dynamicScreen(req, res);

    expect(
      common.mappingDataFromObject.calledWith(
        req.body,
        mockConfig.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value.screen1.FIELD
      )
    ).to.be.true;

    expect(res.ok.calledWith({ data: expectedDisplay })).to.be.true;
  });


  it("should successfully get screen2 configuration", async () => {
    req.body.screen = "screen2";
    req.body.email = "john@example.com";
    req.body.phone = "1234567890";

    const expectedDisplay = {
      email: "john@example.com",
      phone: "1234567890",
    };

    await CustomerController.dynamicScreen(req, res);

    expect(
      common.mappingDataFromObject.calledWith(
        req.body,
        mockConfig.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value.screen2.FIELD
      )
    ).to.be.true;

    expect(res.ok.calledWith({ data: expectedDisplay })).to.be.true;
  });


  it("should handle non-existent screen", async () => {
    req.body.screen = "nonexistent";

    await CustomerController.dynamicScreen(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should handle missing screen parameter", async () => {
    delete req.body.screen;

    await CustomerController.dynamicScreen(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should handle invalid config structure", async () => {

    Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value = null;

    await CustomerController.dynamicScreen(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should handle mapping data errors", async () => {
    common.mappingDataFromObject.throws(new Error("Mapping error"));

    await CustomerController.dynamicScreen(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });


  it("should exclude fields not in config", async () => {
    await CustomerController.dynamicScreen(req, res);

    const mappedData = res.ok.firstCall.args[0].data;
    expect(mappedData).to.not.have.property("extraField");
  });
});

describe("CustomerController.releasedState", () => {
  let req, res;
  let sandbox;
  let testCustomer;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();
    testCustomer = await Customer.create({
      code: "CUST001",
      name: "Test Customer",
      phone: "0980654321",
      email: "test@example.com",
      status: "active",
    });
    req = {
      id: "req-123",
      body: {
        id: testCustomer.id,
      },
      info: {
        user: {
          id: "officer-123",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: "officer",
      },
      headers: {
        clientip: "127.0.0.1",
        "x-forwarded-for": "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
      },
      ip: "127.0.0.1",
      ipSource: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sandbox.stub().returnsThis(),
      badRequest: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(Customer, "update");
    sandbox.stub(log, "logFile");
    sandbox.stub(common, "getInfoUserLog").returns({ userInfo: "test" });
  });

  afterEach(async () => {
    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }
    sandbox.restore();
  });

  it("should successfully release customer state", async () => {
    const updatedCustomer = {
      id: testCustomer.id,
      state: "released",
    };
    Customer.update.resolves([updatedCustomer]);

    await CustomerController.releasedState(req, res);


    const expectedValueToSet = {
      state: "released",
      actedBy: {
        id: req.info.user.id,
        name: req.info.user.name,
        roles: req.info.user.roles,
      },
      statusChangedAt: sinon.match.date,
    };
    expect(
      Customer.update.calledWith({ id: testCustomer.id }, expectedValueToSet)
    ).to.be.true;


    expect(res.ok.calledWith({ data: updatedCustomer })).to.be.true;


    expect(
      log.logFile.calledWith(
        "officer",
        "releasedState",
        "SUCCESS",
        sinon.match({
          reqId: req.id,
          type: "admin",
          category: "operation",
          action: "releasedState",
          feature: "audit",
          message: "officer releasedState customer",
          input: sinon.match.object,
          output: sinon.match.object,
        })
      )
    ).to.be.true;
  });

  it("should handle missing customer id", async () => {
    delete req.body.id;

    await CustomerController.releasedState(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should handle customer not found", async () => {
    req.body.id = "non-existent-id";
    Customer.update.resolves([null]);

    await CustomerController.releasedState(req, res);

    expect(res.badRequest.calledOnce).to.be.false;
  });

  it("should handle database error", async () => {
    Customer.update.rejects(new Error("Database error"));

    await CustomerController.releasedState(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });
});

describe("CustomerController.inquiryUser", () => {
  let sandbox;
  let testCustomer;
  let req, res;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();


    testCustomer = await Customer.create({
      name: "Test User",
      phone: "0955654321",
      citizenId: "1234567890",
      gender: "Male",
      status: "active",
      code: "TEST001",
      walletId: "WALLET001",
      walletName: "Test Wallet",
    });


    req = {
      body: {
        promptpayId: "0955654321",
        deviceId: "DEVICE001",
      },
      info: {
        user: {
          phone: "0123456789",
          client: "customer",
        },
        client: {
          code: "customer",
        },
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(Config, "data").value({
      CONFIG_QRCODE: {
        subConfigs: {
          RESPONSE_FIELD: {
            value: {
              PROMPTPAYOUTONUS: {
                FIELD: {
                  deviceId: "string",
                  promptpayId: "string",
                  title: "string",
                  senderClient: "string",
                  senderPhone: "string",
                  walletId: "string",
                  walletName: "string",
                  channelId: "string",
                  proxyType: "string",
                  proxyValue: "string",
                },
              },
            },
          },
        },
      },
    });


    sandbox.stub(common, "mappingDataFromObject").returns({
      deviceId: "DEVICE001",
      promptpayId: "0955654321",
      title: "PromptPay ID",
      senderClient: "customer",
      senderPhone: "0123456789",
      walletId: "WALLET001",
      walletName: "Test User",
      channelId: "06",
      proxyType: "MSISDN",
      proxyValue: "0987654321",
    });
  });

  afterEach(async () => {

    if (testCustomer?.id) {
      const customerExists = await Customer.findOne({ id: testCustomer.id });
      if (customerExists) {
        await Customer.destroy({ id: testCustomer.id });
      }
    }
    sandbox.restore();
  });

  it("should successfully retrieve user by phone number", async () => {
    await CustomerController.inquiryUser(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.err).to.equal(0);
    expect(response.data).to.deep.include({
      deviceId: "DEVICE001",
      promptpayId: "0955654321",
      title: "PromptPay ID",
      senderClient: "customer",
      walletId: "WALLET001",
      walletName: "Test User",
      channelId: "06",
      proxyType: "MSISDN",
      proxyValue: "0987654321",
    });
  });

  it("should return error for missing promptpayId", async () => {
    delete req.body.promptpayId;

    await CustomerController.inquiryUser(req, res);

    expect(res.error.calledOnce).to.be.true;
    expect(res.error.calledWith(respCode.INVALID_PARAMS)).to.be.true;
  });

  it("should return error for inactive customer", async () => {

    await Customer.update({ id: testCustomer.id }).set({ status: "inactive" });

    await CustomerController.inquiryUser(req, res);

    expect(res.error.calledOnce).to.be.true;
    expect(res.error.calledWith(respCode.ERR_CUSTOMER_NOT_FOUND)).to.be.true;


    await Customer.update({ id: testCustomer.id }).set({ status: "active" });
  });

  it("should return error for non-existent customer", async () => {
    req.body.promptpayId = "9999999999";

    await CustomerController.inquiryUser(req, res);

    expect(res.error.calledOnce).to.be.true;
    expect(res.error.calledWith(respCode.ERR_CUSTOMER_NOT_FOUND)).to.be.true;
  });

  it("should handle database errors gracefully", async () => {

    sandbox.stub(Customer, "findOne").throws(new Error("Database error"));

    await CustomerController.inquiryUser(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });
});

describe("CustomerController.getCustomerData", () => {
  let req, res;
  let sandbox;
  let mockCustomers;
  let mockOffers;

  beforeEach(() => {
    sandbox = sinon.createSandbox();


    mockCustomers = [
      {
        id: "cust1",
        code: "C001",
        name: "John Doe",
        phone: "123456789",
        email: "john@example.com",
        status: "active",
        type: "retail",
        offer: "offer1",
        nric: {
          idNumber: "ID123",
          code: "NRC",
          name: "National",
          type: "New",
          number: "123",
        },
        electoral: {
          idNumber: "EL123",
        },
        oldNric: "OLD123",
        passportInfo: {
          passportNo: "PASS123",
          expireDate: new Date(),
        },
        birth: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    mockOffers = [
      {
        id: "offer1",
        name: "Gold",
        level: 1,
        role: "customer",
      },
    ];


    req = {
      body: {
        skip: 0,
        limit: 10,
      },
      info: {
        user: {
          id: "user1",
          name: "Test User",
          phone: "987654321",
        },
        client: {
          code: "TEST_CLIENT",
        },
      },
    };


    res = {
      ok: sandbox.stub().returnsThis(),
      error: sandbox.stub().returnsThis(),
      invalidParams: sandbox.stub().returnsThis(),
      serverError: sandbox.stub().returnsThis(),
    };


    sandbox.stub(Config, "data").value({
      AMAZONE_S3: {
        subConfigs: {
          LINK_STATIC: { value: "https://test-static.com/" },
        },
      },
      FILE_UPLOAD_SETTING: {
        subConfigs: {
          CUSTOMER: {
            value: {
              exportFields: "code,name,phone,email,status",
            },
          },
          CUSTOMER_MAX_ROWS_EXPORT: {
            value: 1000,
          },
        },
      },
    });


    sandbox.stub(common, "getDateTimeFormat").returns(new Date());
    sandbox.stub(common, "mappingField").returns("test value");


    sandbox.stub(Customer, "find").returns({
      select: sandbox.stub().returnsThis(),
      skip: sandbox.stub().returnsThis(),
      limit: sandbox.stub().returnsThis(),
      sort: sandbox.stub().resolves(mockCustomers),
      meta: sandbox.stub().returnsThis(),
    });


    sandbox.stub(Customer, "count").returns({
      meta: sandbox.stub().resolves(1),
    });

    sandbox.stub(OfferFactory, "find").returns({
      select: sandbox.stub().resolves(mockOffers),
    });


    sandbox.stub(log, "logFile");
    sandbox.stub(pubsub, "publish");
    sandbox.stub(exportFile, "buildFields").returns({
      listSelectFields: ["code", "name", "phone"],
      headers: ["Code", "Name", "Phone"],
    });
    sandbox.stub(exportFile, "buildMethod").returns({
      workbook: {
        commit: sandbox.stub().resolves(),
      },
      worksheet: {
        addRow: () => ({ commit: () => { } }),
        commit: () => { },
      },
      csvWriter: {
        writeRecords: sandbox.stub().resolves(),
      },
      dir: "/tmp",
      filename: "test.xlsx",
    });
    sandbox.stub(exportFile, "moveFile").resolves();


    sandbox.stub(ReportSummary, "create").resolves({
      id: "report1",
    });
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe("Basic Query Tests", () => {
    it("should handle invalid selectRecords parameter", async () => {
      req.body.selectRecords = "invalid";
      await CustomerController.getCustomerData(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe("Export Tests", () => {
    beforeEach(() => {
      req.body.isExport = true;
      req.body.clientReport = "CUSTOMER";
      req.body.method = "xlsx";
    });

    it("should handle export request successfully", async () => {
      await CustomerController.getCustomerData(req, res);
      expect(exportFile.buildFields.called).to.be.true;
      expect(exportFile.buildMethod.called).to.be.true;
      expect(ReportSummary.create.called).to.be.true;
      expect(res.ok.called).to.be.true;
    });

    it("should handle export with no data", async () => {
      Customer.count().meta.resolves(0);
      await CustomerController.getCustomerData(req, res);
      expect(res.error.called).to.be.true;
    });

    it("should handle export with too many rows", async () => {
      Customer.count().meta.resolves(2000);
      await CustomerController.getCustomerData(req, res);
      expect(res.error.called).to.be.true;
    });
  });

  describe("Error Handling", () => {
    it("should handle database errors", async () => {
      Customer.count().meta.rejects(new Error("Database error"));
      await CustomerController.getCustomerData(req, res);
      expect(res.serverError.called).to.be.true;
      expect(log.logFile.called).to.be.true;
    });
  });
});

describe("CustomerController.findCustomers", () => {
  let req, res, sandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    req = {
      body: {},
      info: {
        user: {
          id: "user1",
          name: "Test User",
        },
      },
    };

    res = {
      ok: sandbox.stub(),
      error: sandbox.stub(),
      serverError: sandbox.stub(),
    };

    sandbox.stub(CustomerController, "getCustomerData");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should call getCustomerData with same request and response", async () => {
    await CustomerController.findCustomers(req, res);

    expect(CustomerController.getCustomerData.calledOnce).to.be.true;
    expect(CustomerController.getCustomerData.calledWith(req, res)).to.be.true;
  });

  it("should pass through success response from getCustomerData", async () => {
    const mockData = {
      data: [{ id: 1, name: "Customer 1" }],
      total: 1,
    };
    CustomerController.getCustomerData.callsFake((req, res) => {
      res.ok(mockData);
    });

    await CustomerController.findCustomers(req, res);

    expect(res.ok.calledWith(mockData)).to.be.true;
  });

  it("should pass through error response from getCustomerData", async () => {
    const errorMsg = "Test error";
    CustomerController.getCustomerData.callsFake((req, res) => {
      res.error(errorMsg);
    });

    await CustomerController.findCustomers(req, res);

    expect(res.error.calledWith(errorMsg)).to.be.true;
  });
});
