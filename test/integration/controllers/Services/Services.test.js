const sinon = require("sinon");
const { expect } = require("chai");
const ServiceController = require("../../../../api/controllers/ServiceController");

describe("ServiceController - configAdvance", function () {
  let req, res;
  let testOfficer;
  let testService;

  before(async function () {
    testOfficer = {
      id: "OFFICER001",
      name: "Test Officer",
      roles: ["admin"],
    };

    testService = await Service.create({
      code: "TESTSERVICE001",
      name: "Test Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
      version: 2,
    }).fetch();
  });

  after(async function () {
    if (testService?.id) {
      const exists = await Service.findOne({ id: testService.id });
      if (exists) {
        await Service.destroy({ id: testService.id });
      }
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: testOfficer,
      },
    };

    res = {
      ok: sinon.stub(),
      invalidParams: sinon.stub(),
      error: sinon.stub(),
      serverError: sinon.stub(),
    };
  });

  it("should configure advance settings successfully with dynamic result type", async function () {
    req.body = {
      id: testService.id,
      paymentResult: {
        success: ["field1", "field2"],
        failed: ["field3"],
      },
      paymentPreview: {
        preview: [
          {
            label: "Test Label",
            value: "Test Value",
          },
        ],
      },
      paymentShortResult: {
        success: [
          {
            label: "Success Label",
            value: "Success Value",
            action: JSON.stringify({ type: "click" }),
            additionalStyle: JSON.stringify({ color: "green" }),
          },
        ],
      },
      typeResult: "dynamic",
      outputFields: ["field1", "field2"],
      historyResult: ["history1", "history2"],
    };

    await ServiceController.configAdvance(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.have.property("paymentResult");
    expect(response.data).to.have.property("paymentShortResult");
    expect(response.data.typeResult).to.equal("dynamic");
  });

  it("should configure advance settings successfully with web result type", async function () {
    req.body = {
      id: testService.id,
      paymentResult: {
        success: ["field1", "field2"],
      },
      typeResult: "web",
      webResult: {
        name: "Test Web Result",
        title: "Test Title",
        dataType: "text",
        rule: "required",
        variable: "testVar",
      },

      typeResult: "dynamic",
      outputFields: ["field1", "field2"],
      historyResult: ["history1", "history2"],
    };

    await ServiceController.configAdvance(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.typeResult).to.equal("dynamic");
  });

  it("should return error for missing required fields", async function () {
    req.body = {
      id: testService.id,
    };

    await ServiceController.configAdvance(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for invalid paymentResult type", async function () {
    req.body = {
      id: testService.id,
      paymentResult: "invalid_type",
    };

    await ServiceController.configAdvance(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for invalid web result configuration", async function () {
    req.body = {
      id: testService.id,
      paymentResult: {
        success: ["field1"],
      },
      typeResult: "web",
      webResult: {
        name: "Test Web Result",
      },
    };

    await ServiceController.configAdvance(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for invalid action JSON in paymentPreview", async function () {
    req.body = {
      id: testService.id,
      paymentResult: {
        success: ["field1"],
      },
      paymentPreview: {
        preview: [
          {
            label: "Test Label",
            action: "invalid_json",
          },
        ],
      },
    };

    await ServiceController.configAdvance(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should return error for invalid additionalStyle JSON in paymentShortResult", async function () {
    req.body = {
      id: testService.id,
      paymentResult: {
        success: ["field1"],
      },
      paymentShortResult: {
        success: [
          {
            label: "Success Label",
            additionalStyle: "invalid_json",
          },
        ],
      },
    };

    await ServiceController.configAdvance(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should handle non-array historyResult error", async function () {
    req.body = {
      id: testService.id,
      paymentResult: {
        success: ["field1"],
      },
      historyResult: "not_an_array",
    };

    await ServiceController.configAdvance(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should publish service update event", async function () {
    const pubsubStub = sinon.stub(pubsub, "publish");
    req.body = {
      id: testService.id,
      paymentResult: {
        success: ["field1", "field2"],
      },
      typeResult: "web",
      webResult: {
        name: "Test Web Result",
        title: "Test Title",
        dataType: "text",
        rule: "required",
        variable: "testVar",
      },

      typeResult: "dynamic",
      outputFields: ["field1", "field2"],
      historyResult: ["history1", "history2"],
    };

    await ServiceController.configAdvance(req, res);

    expect(pubsubStub.calledOnce).to.be.true;
    expect(pubsubStub.firstCall.args[0]).to.equal("SERVICE_UPDATED");
    const eventData = pubsubStub.firstCall.args[1];
    expect(eventData.updatedBy).to.deep.equal(testOfficer);

    pubsubStub.restore();
  });

  it("should handle server errors gracefully", async function () {
    sinon.stub(Service, "updateOne").throws(new Error("Database error"));
    req.body = {
      id: testService.id,
      paymentResult: {
        success: ["field1"],
      },
    };

    await ServiceController.configAdvance(req, res);

    expect(res.serverError.calledOnce).to.be.true;

    Service.updateOne.restore();
  });
});

describe("ServiceController - listAllServices", function () {
  let req, res;
  let testServices;
  let testServiceConfigs;

  before(async function () {
    testServices = await Service.createEach([
      {
        code: "SERVICE001",
        name: "Service 1",
        fullName: "Full Service 1",
        desc: "Test Service 1",
        channels: ["mobile", "web"],
        related: ["CLIENT001"],
        status: 1,
        transType: "normal",
        version: 2,
        limitInTransaction: {
          min: 0,
          max: 1000000,
        },
        limitInDay: {
          min: 0,
          max: 10000000,
        },
        limitInMonth: {
          min: 0,
          max: 100000000,
        },
        limitInYear: {
          min: 0,
          max: 1000000000,
        },
      },
      {
        code: "SERVICE002",
        name: "Service 2",
        fullName: "Full Service 2",
        desc: "Test Service 2",
        channels: ["mobile"],
        related: ["CLIENT001"],
        status: 1,
        transType: "biller",
        version: 2,
        limitInTransaction: {
          min: 0,
          max: 1000000,
        },
        limitInDay: {
          min: 0,
          max: 10000000,
        },
        limitInMonth: {
          min: 0,
          max: 100000000,
        },
        limitInYear: {
          min: 0,
          max: 1000000000,
        },
      },
    ]).fetch();

    testServiceConfigs = await ServiceConfig.createEach([
      {
        offer: "OFFER001",
        service: testServices[0].id,
        limitInTransaction: {
          USD: {
            min: 0,
            max: 1000000,
          },
        },
        limitInPeriod: {
          daily: {
            USD: {
              min: 0,
              max: 10000000,
            },
          },
          weekly: {
            USD: {
              min: 0,
              max: 50000000,
            },
          },
          monthly: {
            USD: {
              min: 0,
              max: 100000000,
            },
          },
        },
        limitInterval: 60,
        authentication: {
          method: "PIN",
          resultTemplate: "template_id",
        },
        serviceState: 1,
        notifications: {
          sender: {
            status: true,
            template: "sender_template",
          },
          receiver: {
            status: true,
            template: "receiver_template",
          },
        },
      },
    ]).fetch();
  });

  after(async function () {
    if (Array.isArray(testServices) && testServices.length > 0) {
      for (const s of testServices) {
        if (s?.id) {
          const exists = await Service.findOne({ id: s.id });
          if (exists) {
            await Service.destroy({ id: s.id });
          }
        }
      }
    }

    if (Array.isArray(testServiceConfigs) && testServiceConfigs.length > 0) {
      for (const sc of testServiceConfigs) {
        if (sc?.id) {
          const exists = await ServiceConfig.findOne({ id: sc.id });
          if (exists) {
            await ServiceConfig.destroy({ id: sc.id });
          }
        }
      }
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        client: {
          code: "CLIENT001",
        },
        user: {
          offer: "OFFER001",
        },
      },
    };

    res = {
      ok: sinon.stub(),
      serverError: sinon.stub(),
    };
  });

  it('should return all services when type is "all"', async function () {
    req.body = {
      type: "all",
    };

    await ServiceController.listAllServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);
    expect(response.data[0]).to.have.property("code", "SERVICE001");
    expect(response.data[1]).to.have.property("code", "SERVICE002");
  });

  it('should return services based on user offer when type is not "all"', async function () {
    req.body = {
      type: "specific",
    };

    await ServiceController.listAllServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(1);
    expect(response.data[0]).to.have.property("code", "SERVICE001");
  });

  it("should return empty array when no services found for user offer", async function () {
    req.body = {
      type: "specific",
    };
    req.info.user.offer = "NONEXISTENT_OFFER";

    await ServiceController.listAllServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(0);
  });

  it("should return empty array when no service configs found", async function () {
    req.body = {
      type: "specific",
    };

    await ServiceController.listAllServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });

  it("should handle server errors gracefully", async function () {
    req.body = {
      type: "all",
    };
    sinon.stub(Service, "find").rejects(new Error("Database error"));

    await ServiceController.listAllServices(req, res);

    expect(res.serverError.calledOnce).to.be.true;

    Service.find.restore();
  });

  it("should only return services with status 1", async function () {
    req.body = {
      type: "all",
    };

    await ServiceController.listAllServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.every((service) => service.status === 1)).to.be.true;
  });

  it("should only return services related to client code", async function () {
    req.body = {
      type: "all",
    };

    await ServiceController.listAllServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(
      response.data.every((service) =>
        service.related.includes(req.info.client.code)
      )
    ).to.be.true;
  });
});

describe("ServiceController - findServices", function () {
  let req, res;
  let testServices;
  let testBillers;

  before(async function () {
    testServices = await Service.createEach([
      {
        code: "SERVICE001",
        name: "Test Service 1",
        fullName: "Full Service 1",
        desc: "Test Service 1",
        channels: ["mobile", "web"],
        related: ["CLIENT001"],
        status: 1,
        transType: "normal",
        version: 2,
        limitInTransaction: {
          min: 0,
          max: 1000000,
        },
        limitInDay: {
          min: 0,
          max: 10000000,
        },
        limitInMonth: {
          min: 0,
          max: 100000000,
        },
        limitInYear: {
          min: 0,
          max: 1000000000,
        },
      },
      {
        code: "SERVICE002",
        name: "Another Service",
        fullName: "Full Service 2",
        desc: "Test Service 2",
        channels: ["mobile"],
        related: ["CLIENT001"],
        status: 0,
        transType: "biller",
        version: 2,
        limitInTransaction: {
          min: 0,
          max: 1000000,
        },
        limitInDay: {
          min: 0,
          max: 10000000,
        },
        limitInMonth: {
          min: 0,
          max: 100000000,
        },
        limitInYear: {
          min: 0,
          max: 1000000000,
        },
      },
    ]).fetch();

    testBillers = await Biller.createEach([
      {
        name: "Test Biller 1",
        billerCode: "BILLER001",
        type: "telco",
        logo: "https://example.com/logo1.png",
        aggID: "AGG001",
        ctg: ["mobile", "internet"],
        contract: "CONTRACT001",
        document: ["https://example.com/doc1.png"],
        country: "MM",
        city: "Yangon",
        address: "123 Test Street",
        phone: "0912345678",
        email: "test1@biller.com",
        settlement: "prepaid",
        bankAccount: "123456789",
        bankName: "Test Bank",
        ownerAggregator: "AGG001",
        referrerAggregator: "AGG002",
        status: "active",
        lockedBy: {},
        activatedBy: {
          id: "ADMIN001",
          name: "Admin User",
          roles: ["admin"],
        },
        statusChangedAt: new Date(),
        state: "released",
        stateChangedAt: new Date(),
        endPointUrl: "https://api.example.com/biller1",
        requestParams: JSON.stringify({
          amount: "required",
          phone: "required",
        }),
        paramValidations: [
          {
            name: "amount",
            datatype: "integer",
            minLen: 1,
            maxLen: 10,
            needSecured: false,
            isRequired: true,
            regex: "^[0-9]+$",
            isActive: true,
          },
        ],
        billerValidations: [],
        package: {
          amounts: [
            { amount: 1000, currency: "MMK" },
            { amount: 2000, currency: "MMK" },
          ],
        },
        createdBy: {
          id: "ADMIN001",
          name: "Admin User",
          roles: ["admin"],
        },
        updatedBy: {
          id: "ADMIN001",
          name: "Admin User",
          roles: ["admin"],
        },
        isReversible: true,
        reversalUrl: "https://api.example.com/biller1/reverse",
        reversalParams: JSON.stringify({
          transactionId: "required",
        }),
        accountType: {
          type: "external",
          n: 1,
        },
        globalStatus: "live",
      },
      {
        name: "Test Biller 2",
        billerCode: "BILLER002",
        type: "bank",
        logo: "https://example.com/logo2.png",
        aggID: "AGG001",
        ctg: ["banking"],
        contract: "CONTRACT002",
        document: ["https://example.com/doc2.png"],
        country: "MM",
        city: "Mandalay",
        address: "456 Test Street",
        phone: "0923456789",
        email: "test2@biller.com",
        settlement: "postpaid",
        bankAccount: "987654321",
        bankName: "Test Bank 2",
        ownerAggregator: "AGG001",
        referrerAggregator: null,
        status: "active",
        lockedBy: {},
        activatedBy: {
          id: "ADMIN001",
          name: "Admin User",
          roles: ["admin"],
        },
        statusChangedAt: new Date(),
        state: "released",
        stateChangedAt: new Date(),
        endPointUrl: "https://api.example.com/biller2",
        requestParams: JSON.stringify({
          accountNumber: "required",
          amount: "required",
        }),
        paramValidations: [
          {
            name: "accountNumber",
            datatype: "string",
            minLen: 8,
            maxLen: 12,
            needSecured: true,
            isRequired: true,
            regex: "^[0-9]+$",
            isActive: true,
          },
        ],
        billerValidations: [],
        package: {
          amounts: [
            { amount: 5000, currency: "MMK" },
            { amount: 10000, currency: "MMK" },
          ],
        },
        createdBy: {
          id: "ADMIN001",
          name: "Admin User",
          roles: ["admin"],
        },
        updatedBy: {
          id: "ADMIN001",
          name: "Admin User",
          roles: ["admin"],
        },
        isReversible: false,
        reversalUrl: "",
        reversalParams: "",
        accountType: {
          type: "internal",
          n: 1,
        },
        globalStatus: "live",
      },
    ]).fetch();
  });

  after(async function () {
    if (Array.isArray(testServices) && testServices.length > 0) {
      for (const s of testServices) {
        if (s?.id) {
          const exists = await Service.findOne({ id: s.id });
          if (exists) {
            await Service.destroy({ id: s.id });
          }
        }
      }
    }

    if (Array.isArray(testBillers) && testBillers.length > 0) {
      for (const b of testBillers) {
        if (b?.id) {
          const exists = await Biller.findOne({ id: b.id });
          if (exists) {
            await Biller.destroy({ id: b.id });
          }
        }
      }
    }
    s;
  });

  beforeEach(function () {
    req = {
      body: {},
    };

    res = {
      ok: sinon.stub(),
      serverError: sinon.stub(),
    };
  });

  it("should return all services with default pagination", async function () {
    req.body = {};

    await ServiceController.findServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });

  it("should filter services by text search", async function () {
    req.body = {
      text: "Test",
    };

    await ServiceController.findServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data[0].name).to.include("Test");
  });

  it("should filter services by status", async function () {
    req.body = {
      status: 0,
    };

    await ServiceController.findServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data[0].status).to.equal(0);
  });

  it("should apply pagination with skip and limit", async function () {
    req.body = {
      skip: 0,
      limit: 1,
    };

    await ServiceController.findServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });

  it("should handle biller service mapping", async function () {
    await Service.updateOne({ id: testServices[0].id }).set({
      billerService: testBillers[0].id,
    });

    req.body = {};

    await ServiceController.findServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    const serviceWithBiller = response.data.find(
      (s) => s.id === testServices[0].id
    );
    expect(serviceWithBiller.billerService).to.deep.equal(testBillers[0]);
  });

  it('should handle biller service as "none"', async function () {
    await Service.updateOne({ id: testServices[0].id }).set({
      billerService: "none",
    });

    req.body = {};

    await ServiceController.findServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    const serviceWithNoneBiller = response.data.find(
      (s) => s.id === testServices[0].id
    );
    expect(serviceWithNoneBiller.billerService).to.equal("none");
  });

  it("should sort services by _id in descending order", async function () {
    req.body = {};

    await ServiceController.findServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");

    expect(response.data[0].id).to.equal(testServices[1].id);
    expect(response.data[1].id).to.equal(testServices[0].id);
  });
});

describe("ServiceController - createService", function () {
  let req, res;
  let testOfficer;
  let createdServices = [];

  before(async function () {
    testOfficer = {
      id: "OFFICER001",
      name: "Test Officer",
      roles: ["admin"],
    };
  });

  after(async function () {
    if (Array.isArray(createdServices) && createdServices.length > 0) {
      for (const s of createdServices) {
        if (s?.id) {
          const exists = await Service.findOne({ id: s.id });
          if (exists) {
            await Service.destroy({ id: s.id });
          }
        }
      }
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: testOfficer,
        client: {
          code: "CLIENT001",
        },
      },
      id: "REQ001",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub(),
      invalidParams: sinon.stub(),
      error: sinon.stub(),
      serverError: sinon.stub(),
    };
  });

  it("should create a service successfully with valid data", async function () {
    req.body = {
      code: "NEWSERVICE001",
      name: "New Service",
      channels: ["mobile", "web"],
      status: 1,
      desc: "Test Service Description",
      transType: "normal",
      actionPriority: "before",
      category: "personal",
      amountFormula: {
        type: "fixed",
        value: 1000,
      },
    };

    await ServiceController.createService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.have.property("code", "NEWSERVICE001");
    expect(response.data).to.have.property("name", "New Service");
    expect(response.data)
      .to.have.property("createdBy")
      .that.deep.equal(testOfficer);

    createdServices.push(response.data);
  });

  it("should create a service with biller action", async function () {
    req.body = {
      code: "NEWSERVICE003",
      name: "Biller Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
      action: "biller",
      actionParams: {
        id: "BILLER001",
        name: "Test Biller",
      },
    };

    await ServiceController.createService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.actionParams).to.deep.equal({
      billerId: "BILLER001",
      billerName: "Test Biller",
    });

    createdServices.push(response.data);
  });

  it("should create a refund service", async function () {
    req.body = {
      code: "NEWSERVICE004",
      name: "Refund Service",
      channels: ["mobile"],
      status: 1,
      transType: "refund",
      actionPriority: "before",
      isRefund: true,
      serviceToRefund: "SERVICE001",
    };

    await ServiceController.createService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.have.property("isRefund", true);
    expect(response.data).to.have.property("serviceToRefund", "SERVICE001");

    createdServices.push(response.data);
  });

  it("should return error for invalid transType", async function () {
    req.body = {
      code: "NEWSERVICE005",
      name: "Invalid Service",
      channels: ["mobile"],
      status: 1,
      transType: "invalid_type",
      actionPriority: "before",
    };

    await ServiceController.createService(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should return error for missing required fields", async function () {
    req.body = {
      name: "Missing Code Service",
      channels: ["mobile"],
      status: 1,
    };

    await ServiceController.createService(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for existing service code", async function () {
    const existingService = await Service.create({
      code: "EXISTINGSERVICE",
      name: "Existing Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
    });
    createdServices.push(existingService);

    req.body = {
      code: "EXISTINGSERVICE",
      name: "Duplicate Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.createService(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should handle server errors gracefully", async function () {
    req.body = {
      code: "NEWSERVICE006",
      name: "Error Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
    };

    sinon.stub(Service, "create").rejects(new Error("Database error"));

    await ServiceController.createService(req, res);

    expect(res.serverError.calledOnce).to.be.true;

    Service.create.restore();
  });

  it("should publish service creation event", async function () {
    req.body = {
      code: "NEWSERVICE007",
      name: "Event Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
    };

    const pubsubStub = sinon.stub(pubsub, "publish");

    await ServiceController.createService(req, res);

    expect(pubsubStub.calledOnce).to.be.true;
    expect(pubsubStub.firstCall.args[0]).to.equal("SERVICE_CREATED");
    expect(pubsubStub.firstCall.args[1]).to.have.property(
      "createdBy",
      testOfficer
    );

    const response = res.ok.firstCall.args[0];
    createdServices.push(response.data);

    pubsubStub.restore();
  });
});

describe("ServiceController - updateService", function () {
  let req, res;
  let testOfficer;
  let testService;

  before(async function () {
    testOfficer = {
      id: "OFFICER001",
      name: "Test Officer",
      roles: ["admin"],
    };

    testService = await Service.create({
      code: "TESTSERVICE001",
      name: "Test Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
      amountFormula: {
        senderAmount: "TOTALAMOUNT",
        receiverAmount: "AMOUNT",
      },
    }).fetch();
  });

  after(async function () {
    if (testService?.id) {
      const exists = await Service.findOne({ id: testService.id });
      if (exists) {
        await Service.destroy({ id: testService.id });
      }
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: testOfficer,
        client: {
          code: "CLIENT001",
        },
      },
      id: "REQ001",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub(),
      invalidParams: sinon.stub(),
      error: sinon.stub(),
      serverError: sinon.stub(),
    };
  });

  it("should update service successfully with valid data", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Updated Service",
      channels: ["mobile", "web"],
      status: 1,
      desc: "Updated Description",
      transType: "normal",
      actionPriority: "before",
      amountFormula: {
        senderAmount: "TOTALAMOUNT",
        receiverAmount: "AMOUNT",
      },
    };

    await ServiceController.updateService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.have.property("name", "Updated Service");
    expect(response.data).to.have.property("desc", "Updated Description");
    expect(response.data.updatedBy).to.deep.equal({
      id: testOfficer.id,
      name: testOfficer.name,
      roles: testOfficer.roles,
    });
  });

  it("should update service with statusInfo", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      statusInfo: 2,
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.updateService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.status).to.equal(2);
  });

  it("should update service with NRIC cashcode action", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
      action: "genCashcode",
      actionParams: {
        id: "NRICtoNRIC",
      },
      cashcodeExpiry: 3600,
      formatCashcode: "CASH{NRIC}",
      formatTransId: "TRANS{NRIC}",
    };

    await ServiceController.updateService(req, res);

    expect(res.ok.calledOnce).to.be.true;
  });

  it("should update service with ATM cashcode action", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
      action: "genCashcode",
      actionParams: {
        id: "atm",
      },
      cashcodeExpiry: 3600,
      formatCashcode: "CASH{ATM}",
      expiredOTP: 300,
      formatOTP: "OTP{ATM}",
    };

    await ServiceController.updateService(req, res);

    expect(res.ok.calledOnce).to.be.true;
  });

  it("should update service with biller action", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
      action: "biller",
      actionParams: {
        id: "BILLER001",
        name: "Test Biller",
      },
    };

    await ServiceController.updateService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.actionParams).to.deep.equal({
      billerId: "BILLER001",
      billerName: "Test Biller",
    });
  });

  it("should return error for missing required fields", async function () {
    req.body = {
      id: testService.id,
      channels: ["mobile"],
    };

    await ServiceController.updateService(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for invalid transType", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "invalid",
      actionPriority: "before",
    };

    await ServiceController.updateService(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should return error for invalid actionPriority", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "invalid",
    };

    await ServiceController.updateService(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for duplicate service code", async function () {
    const anotherService = await Service.create({
      code: "ANOTHER001",
      name: "Another Service",
      transType: "normal",
      actionPriority: "before",
    }).fetch();

    req.body = {
      id: testService.id,
      code: "ANOTHER001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.updateService(req, res);

    expect(res.error.calledOnce).to.be.true;

    if (anotherService?.id) {
      const exists = await Service.findOne({ id: anotherService.id });
      if (exists) {
        await Service.destroy({ id: anotherService.id });
      }
    }
  });

  it("should publish service update event", async function () {
    const pubsubStub = sinon.stub(pubsub, "publish");
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.updateService(req, res);

    expect(pubsubStub.calledOnce).to.be.true;
    expect(pubsubStub.firstCall.args[0]).to.equal("SERVICE_UPDATED");
    const eventData = pubsubStub.firstCall.args[1];
    expect(eventData.updatedBy).to.deep.equal(testOfficer);

    pubsubStub.restore();
  });

  it("should handle server errors gracefully", async function () {
    sinon.stub(Service, "updateOne").throws(new Error("Database error"));
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.updateService(req, res);

    expect(res.serverError.calledOnce).to.be.true;

    Service.updateOne.restore();
  });
});

describe("ServiceController - createServiceNewVersion", function () {
  let req, res;
  let testOfficer;
  let createdServices = [];

  before(async function () {
    testOfficer = {
      id: "OFFICER001",
      name: "Test Officer",
      roles: ["admin"],
    };
  });

  after(async function () {
    if (Array.isArray(createdServices) && createdServices.length > 0) {
      for (const s of createdServices) {
        if (s?.id) {
          const exists = await Service.findOne({ id: s.id });
          if (exists) {
            await Service.destroy({ id: s.id });
          }
        }
      }
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: testOfficer,
        client: {
          code: "CLIENT001",
        },
      },
      id: "REQ001",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub(),
      invalidParams: sinon.stub(),
      error: sinon.stub(),
      serverError: sinon.stub(),
    };

    sinon.stub(Service, "validateActionConfigs").returns({ err: 0 });
  });

  afterEach(function () {
    Service.validateActionConfigs.restore();
  });

  it("should create new version service successfully with valid data", async function () {
    req.body = {
      code: "NEWSERVICE001",
      name: "New Service V2",
      channels: ["mobile", "web"],
      status: 1,
      desc: "Test Service Description",
      transType: "normal",
      actionPriority: "before",
      category: "personal",
      actions: [
        {
          id: "action1",
          name: "Action 1",
          type: "normal",
        },
      ],
      startAction: "action1",
      amountFormula: {
        senderAmount: "TOTALAMOUNT",
        receiverAmount: "AMOUNT",
      },
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.have.property("code", "NEWSERVICE001");
    expect(response.data).to.have.property("version", 2);
    expect(response.data)
      .to.have.property("createdBy")
      .that.deep.equal(testOfficer);

    createdServices.push(response.data);
  });

  it("should create refund service with serviceToRefund", async function () {
    req.body = {
      code: "REFUNDSERVICE001",
      name: "Refund Service",
      channels: ["mobile"],
      transType: "refund",
      actionPriority: "before",
      isRefund: true,
      serviceToRefund: "SERVICE001",
      actions: [],
      startAction: "",
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.have.property("isRefund", true);
    expect(response.data).to.have.property("serviceToRefund", "SERVICE001");

    createdServices.push(response.data);
  });

  it("should return error for missing required fields", async function () {
    req.body = {
      name: "Missing Fields Service",
      channels: ["mobile"],
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for invalid transType", async function () {
    req.body = {
      code: "INVALID001",
      name: "Invalid Service",
      channels: ["mobile"],
      transType: "invalid_type",
      actionPriority: "before",
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should return error for invalid category", async function () {
    req.body = {
      code: "INVALID002",
      name: "Invalid Category Service",
      channels: ["mobile"],
      transType: "normal",
      actionPriority: "before",
      category: "invalid_category",
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for invalid action configurations", async function () {
    Service.validateActionConfigs.restore();
    sinon.stub(Service, "validateActionConfigs").returns({
      err: 1,
      message: "Invalid action configuration",
    });

    req.body = {
      code: "INVALID003",
      name: "Invalid Actions Service",
      channels: ["mobile"],
      transType: "normal",
      actionPriority: "before",
      actions: [
        {
          id: "invalid_action",
          type: "invalid",
        },
      ],
      startAction: "invalid_action",
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(res.invalidParams.firstCall.args[0].message).to.equal(
      "Invalid action configuration"
    );
  });

  it("should return error for missing serviceToRefund in refund service", async function () {
    req.body = {
      code: "REFUND002",
      name: "Invalid Refund Service",
      channels: ["mobile"],
      transType: "refund",
      actionPriority: "before",
      isRefund: true,
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(res.invalidParams.firstCall.args[0].message).to.equal(
      "Missing serviceToRefund"
    );
  });

  it("should return error for existing service code", async function () {
    const existingService = await Service.create({
      code: "EXISTING001",
      name: "Existing Service",
      transType: "normal",
      actionPriority: "before",
      version: 2,
    }).fetch();
    createdServices.push(existingService);

    req.body = {
      code: "EXISTING001",
      name: "Duplicate Service",
      channels: ["mobile"],
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should publish service creation event", async function () {
    const pubsubStub = sinon.stub(pubsub, "publish");
    req.body = {
      code: "EVENT001",
      name: "Event Test Service",
      channels: ["mobile"],
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(pubsubStub.calledOnce).to.be.true;
    expect(pubsubStub.firstCall.args[0]).to.equal("SERVICE_CREATED");
    const eventData = pubsubStub.firstCall.args[1];
    expect(eventData.createdBy).to.deep.equal(testOfficer);

    const response = res.ok.firstCall.args[0];
    createdServices.push(response.data);

    pubsubStub.restore();
  });

  it("should handle server errors gracefully", async function () {
    sinon.stub(Service, "create").throws(new Error("Database error"));
    req.body = {
      code: "ERROR001",
      name: "Error Service",
      channels: ["mobile"],
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.createServiceNewVersion(req, res);

    expect(res.serverError.calledOnce).to.be.true;

    Service.create.restore();
  });
});

describe("ServiceController - updateServiceNewVersion", function () {
  let req, res;
  let testOfficer;
  let testService;

  before(async function () {
    testOfficer = {
      id: "OFFICER001",
      name: "Test Officer",
      roles: ["admin"],
    };

    testService = await Service.create({
      code: "TESTSERVICE001",
      name: "Test Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
      version: 2,
      actions: [],
      startAction: "",
      amountFormula: {
        senderAmount: "TOTALAMOUNT",
        receiverAmount: "AMOUNT",
      },
    }).fetch();

    Service.cache = {
      TESTSERVICE001: testService,
      REFUNDSERVICE: {
        isRefund: true,
        serviceToRefund: testService.id,
      },
    };
  });

  after(async function () {
    if (testService?.id) {
      const exists = await Service.findOne({ id: testService.id });
      if (exists) {
        await Service.destroy({ id: testService.id });
      }
    }
    Service.cache = {};
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: testOfficer,
        client: {
          code: "CLIENT001",
        },
      },
      id: "REQ001",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub(),
      invalidParams: sinon.stub(),
      error: sinon.stub(),
      serverError: sinon.stub(),
    };

    sinon.stub(Service, "validateActionConfigs").returns({ err: 0 });
  });

  afterEach(function () {
    Service.validateActionConfigs.restore();
  });

  it("should update service successfully with valid data", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Updated Service V2",
      channels: ["mobile", "web"],
      status: 1,
      desc: "Updated Description",
      transType: "normal",
      actionPriority: "before",
      actions: [
        {
          id: "action1",
          name: "Action 1",
          type: "normal",
        },
      ],
      startAction: "action1",
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.have.property("name", "Updated Service V2");
    expect(response.data).to.have.property("version", 2);
    expect(response.data.updatedBy).to.deep.equal(testOfficer);
  });

  it("should validate action configurations", async function () {
    Service.validateActionConfigs.restore();
    sinon.stub(Service, "validateActionConfigs").returns({
      err: 1,
      message: "Invalid action configuration",
    });

    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
      actions: [
        {
          id: "invalid_action",
          type: "invalid",
        },
      ],
      startAction: "invalid_action",
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(res.invalidParams.firstCall.args[0].message).to.equal(
      "Invalid action configuration"
    );
  });

  it("should return error when updating service that is already refunded", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "refund",
      actionPriority: "before",
      isRefund: true,
      serviceToRefund: "SERVICE001",
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for missing required fields", async function () {
    req.body = {
      id: testService.id,
      channels: ["mobile"],
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for invalid transType", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "invalid_type",
      actionPriority: "before",
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should return error for invalid category", async function () {
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
      category: "invalid_category",
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return error for duplicate service code", async function () {
    const anotherService = await Service.create({
      code: "ANOTHER001",
      name: "Another Service",
      transType: "normal",
      actionPriority: "before",
      version: 2,
    }).fetch();

    req.body = {
      id: testService.id,
      code: "ANOTHER001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(res.error.calledOnce).to.be.true;

    if (anotherService?.id) {
      const exists = await Service.findOne({ id: anotherService.id });
      if (exists) {
        await Service.destroy({ id: anotherService.id });
      }
    }
  });

  it("should publish service update event", async function () {
    const pubsubStub = sinon.stub(pubsub, "publish");
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(pubsubStub.calledOnce).to.be.true;
    expect(pubsubStub.firstCall.args[0]).to.equal("SERVICE_UPDATED");
    const eventData = pubsubStub.firstCall.args[1];
    expect(eventData.updatedBy).to.deep.equal(testOfficer);

    pubsubStub.restore();
  });

  it("should handle server errors gracefully", async function () {
    sinon.stub(Service, "updateOne").throws(new Error("Database error"));
    req.body = {
      id: testService.id,
      code: "TESTSERVICE001",
      name: "Test Service",
      transType: "normal",
      actionPriority: "before",
    };

    await ServiceController.updateServiceNewVersion(req, res);

    expect(res.serverError.calledOnce).to.be.true;

    Service.updateOne.restore();
  });
});

describe("ServiceController - lockService", function () {
  let req, res;
  let testOfficer;
  let testService;

  before(async function () {
    testOfficer = {
      id: "OFFICER001",
      name: "Test Officer",
      roles: ["admin"],
    };

    testService = await Service.create({
      code: "TESTSERVICE001",
      name: "Test Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
      version: 2,
    }).fetch();
  });

  after(async function () {
    if (testService?.id) {
      const exists = await Service.findOne({ id: testService.id });
      if (exists) {
        await Service.destroy({ id: testService.id });
      }
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: testOfficer,
        client: {
          code: "CLIENT001",
        },
      },
      id: "REQ001",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub(),
      badRequest: sinon.stub(),
      serverError: sinon.stub(),
    };

    this.clock = sinon.useFakeTimers(new Date("2024-01-01T00:00:00Z"));
  });

  afterEach(function () {
    this.clock.restore();
    sinon.restore();
  });

  it("should lock service successfully", async function () {
    const pubsubStub = sinon.stub(pubsub, "publish");
    const updateStub = sinon.stub(Service, "update").returns({
      fetch: () => [
        {
          id: testService.id,
          status: 0,
          lockedBy: {
            id: testOfficer.id,
            name: testOfficer.name,
            roles: testOfficer.roles,
          },
          statusChangedAt: new Date("2024-01-01T00:00:00Z"),
        },
      ],
    });

    req.body = {
      sid: testService.id,
      status: 0,
    };

    await ServiceController.lockService(req, res);

    expect(res.ok.calledOnce).to.be.true;

    expect(updateStub.calledOnce).to.be.true;
    expect(updateStub.firstCall.args[0]).to.deep.equal({ id: testService.id });
    expect(updateStub.firstCall.args[1]).to.deep.include({
      status: 0,
      lockedBy: {
        id: testOfficer.id,
        name: testOfficer.name,
        roles: testOfficer.roles,
      },
    });

    expect(pubsubStub.calledOnce).to.be.true;
    expect(pubsubStub.firstCall.args[0]).to.equal("SERVICE_LOCKED");
    expect(pubsubStub.firstCall.args[1].service).to.have.property(
      "id",
      testService.id
    );

    pubsubStub.restore();
    updateStub.restore();
  });

  it("should handle database error gracefully", async function () {
    const updateStub = sinon
      .stub(Service, "update")
      .throws(new Error("Database error"));
    req.body = {
      sid: testService.id,
      status: 0,
    };

    await ServiceController.lockService(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.firstCall.args[0].message).to.equal(
      "Database error"
    );

    updateStub.restore();
  });

  it("should handle service not found", async function () {
    const updateStub = sinon.stub(Service, "update").returns({
      fetch: () => [],
    });
    const pubsubStub = sinon.stub(pubsub, "publish");

    req.body = {
      sid: "NONEXISTENT_ID",
      status: 0,
    };

    await ServiceController.lockService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    expect(pubsubStub.called).to.be.false;

    updateStub.restore();
    pubsubStub.restore();
  });

  it("should return bad request when sid is missing", async function () {
    req.body = {
      status: 0,
    };

    await ServiceController.lockService(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });
});

describe("ServiceController - activeService", function () {
  let req, res;
  let testOfficer;
  let testService;

  before(async function () {
    testOfficer = {
      id: "OFFICER001",
      name: "Test Officer",
      roles: ["admin"],
    };

    testService = await Service.create({
      code: "TESTSERVICE001",
      name: "Test Service",
      channels: ["mobile"],
      status: 0,
      transType: "normal",
      actionPriority: "before",
      version: 2,
    }).fetch();
  });

  after(async function () {
    if (testService?.id) {
      const exists = await Service.findOne({ id: testService.id });
      if (exists) {
        await Service.destroy({ id: testService.id });
      }
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: testOfficer,
        client: {
          code: "CLIENT001",
        },
      },
      id: "REQ001",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub(),
      badRequest: sinon.stub(),
      serverError: sinon.stub(),
    };

    this.clock = sinon.useFakeTimers(new Date("2024-01-01T00:00:00Z"));
  });

  afterEach(function () {
    this.clock.restore();
    sinon.restore();
  });

  it("should activate service successfully", async function () {
    const updateStub = sinon.stub(Service, "update").returns({
      set: () =>
        Promise.resolve([
          {
            id: testService.id,
            status: 1,
            activatedBy: {
              id: testOfficer.id,
              name: testOfficer.name,
              roles: testOfficer.roles,
            },
            updatedBy: {
              id: testOfficer.id,
              name: testOfficer.name,
              roles: testOfficer.roles,
            },
            statusChangedAt: new Date("2024-01-01T00:00:00Z"),
          },
        ]),
    });

    req.body = {
      sid: testService.id,
      status: 1,
    };

    await ServiceController.activeService(req, res);

    expect(res.ok.calledOnce).to.be.true;

    expect(updateStub.calledOnce).to.be.true;
    expect(updateStub.firstCall.args[0]).to.deep.equal({ id: testService.id });
  });

  it("should handle database error gracefully", async function () {
    const updateStub = sinon.stub(Service, "update").returns({
      set: () => Promise.reject(new Error("Database error")),
    });
    req.body = {
      sid: testService.id,
      status: 1,
    };

    await ServiceController.activeService(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.firstCall.args[0].message).to.equal(
      "Database error"
    );
  });

  it("should handle service not found", async function () {
    const updateStub = sinon.stub(Service, "update").returns({
      set: () => Promise.resolve([]),
    });

    req.body = {
      sid: "NONEXISTENT_ID",
      status: 1,
    };

    await ServiceController.activeService(req, res);

    expect(res.ok.calledOnce).to.be.true;
  });

  it("should return bad request when sid is missing", async function () {
    req.body = {
      status: 1,
    };

    await ServiceController.activeService(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });
});

describe("ServiceController - deleteService", function () {
  let req, res;
  let testService;

  before(async function () {
    testService = await Service.create({
      code: "TEST_DELETE_SERVICE",
      name: "Test Delete Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
      version: 2,
      limitInTransaction: {
        min: 10000,
        max: 100000000,
      },
      limitInDay: {
        min: 10000,
        max: 100000000,
      },
      limitInMonth: {
        min: 10000,
        max: 1000000000,
      },
      limitInYear: {
        min: 10000,
        max: 10000000000,
      },
    }).fetch();
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: {
          id: "TEST_OFFICER",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: {
          code: "TEST_CLIENT",
        },
      },
      id: "TEST_REQ_ID",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      badRequest: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(pubsub, "publish");
    sinon.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should successfully delete an existing service", async function () {
    req.body.sid = testService.id;

    await ServiceController.deleteService(req, res);

    expect(res.ok.calledOnce).to.be.true;

    const deletedService = await Service.findOne({ id: testService.id });
    expect(deletedService).to.be.undefined;

    expect(pubsub.publish.calledOnce).to.be.true;
    expect(pubsub.publish.firstCall.args[0]).to.equal("SERVICE_DELETED");
    expect(pubsub.publish.firstCall.args[1]).to.deep.include({
      deletedBy: req.info.user,
    });

    expect(
      log.logFile.calledWith(
        "officer",
        "deleteService",
        "SUCCESS",
        sinon.match.object
      )
    ).to.be.true;

    testService = await Service.create({
      code: "TEST_DELETE_SERVICE",
      name: "Test Delete Service",
      channels: ["mobile"],
      status: 1,
      transType: "normal",
      actionPriority: "before",
      version: 2,
      limitInTransaction: {
        min: 10000,
        max: 100000000,
      },
      limitInDay: {
        min: 10000,
        max: 100000000,
      },
      limitInMonth: {
        min: 10000,
        max: 1000000000,
      },
      limitInYear: {
        min: 10000,
        max: 10000000000,
      },
    }).fetch();
  });

  it("should return bad request when sid is missing", async function () {
    req.body = {};

    await ServiceController.deleteService(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
    expect(pubsub.publish.called).to.be.false;
  });

  it("should handle non-existent service gracefully", async function () {
    req.body.sid = "NON_EXISTENT_ID";

    await ServiceController.deleteService(req, res);

    expect(res.ok.calledOnce).to.be.true;

    expect(pubsub.publish.calledOnce).to.be.true;
    expect(pubsub.publish.firstCall.args[1].service).to.be.null;
  });

  it("should handle database errors properly", async function () {
    const deleteStub = sinon
      .stub(Service, "delete")
      .throws(new Error("Database connection error"));

    req.body.sid = testService.id;

    await ServiceController.deleteService(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "serviceController",
        "deleteService",
        "Database connection error"
      )
    ).to.be.true;

    deleteStub.restore();
  });

  after(async function () {
    if (testService?.id) {
      const exists = await Service.findOne({ id: testService.id });
      if (exists) {
        await Service.destroy({ id: testService.id });
      }
    }
  });
});

describe("ServiceController-getDetailConfig", function () {
  let req, res;
  let testService;
  let testDefinition;
  let testValidations;
  let testFields;
  let testVersion;

  this.timeout(10000);

  before(async function () {
    try {
      testService = await Service.create({
        code: "TEST_SERVICE_CONFIG",
        name: "Test Service Config",
        channels: ["mobile"],
        status: 1,
        transType: "normal",
        actionPriority: "before",
        version: 2,
        limitInTransaction: {
          min: 10000,
          max: 100000000,
        },
        limitInDay: {
          min: 10000,
          max: 100000000,
        },
        limitInMonth: {
          min: 10000,
          max: 1000000000,
        },
        limitInYear: {
          min: 10000,
          max: 10000000000,
        },
      }).fetch();

      testDefinition = await TransDefinition.create({
        code: testService.id,
        name: "Test Definition",
        desc: "Test Description",
        glSteps: [
          {
            amount: 100000,
            desc: "Test GL Step",
            debit: {
              type: "productLevel",
              rule: "POCKET_001",
              target: "sender",
            },
            credit: {
              type: "productLevel",
              rule: "POCKET_002",
              target: "receiver",
            },
            isMultiComponents: false,
          },
        ],
        createdBy: {
          id: "TEST_ADMIN",
          name: "Test Admin",
          roles: ["admin"],
          client: "TEST_CLIENT",
        },
      }).fetch();

      testValidations = await TransValidation.createEach([
        {
          service: testService.id,
          validateFunc: "validateAmount",
          validateFields: "amount",
          order: 1,
          status: 1,
          errorCode: 400,
          errorMsg: "Invalid amount",
        },
        {
          service: testService.id,
          validateFunc: "validateReceiver",
          validateFields: "receiver",
          order: 2,
          status: 1,
          errorCode: 401,
          errorMsg: "Invalid receiver",
        },
      ]).fetch();

      testFields = await TransField.createEach([
        {
          service: testService.id,
          fieldName: "amount",
          order: 1,
          fieldFormat: "number",
          minLength: 5,
          maxLength: 10,
          regex: "^[0-9]+$",
          needSecured: false,
          isRequired: true,
          status: 1,
          errorCode: 400,
          errorMsg: "Invalid amount format",
        },
        {
          service: testService.id,
          fieldName: "receiver",
          order: 2,
          fieldFormat: "string",
          minLength: 10,
          maxLength: 20,
          regex: "",
          needSecured: true,
          isRequired: true,
          status: 1,
          errorCode: 401,
          errorMsg: "Invalid receiver format",
        },
      ]).fetch();

      testVersion = await TransactionDesignVersion.create({
        service: testService.id,
        version: 1,
        transDefinition: [testDefinition],
        transField: testFields,
        transValidation: testValidations,
        desc: "Test Version",
        isUsing: true,
        status: "active",
        fieldBuilder: [],
        actionResult: [],
        createdBy: {
          id: "TEST_ADMIN",
          name: "Test Admin",
          roles: ["admin"],
        },
      }).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: {
          id: "TEST_OFFICER",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: {
          code: "TEST_CLIENT",
        },
      },
      id: "TEST_REQ_ID",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(common, "getInfoUserLog").returns({
      id: "TEST_OFFICER",
      name: "Test Officer",
      roles: ["admin"],
    });

    sinon.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return complete service configuration with all related data", async function () {
    req.body.serviceId = testService.id;

    await ServiceController.getDetailConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;

    const response = res.ok.firstCall.args[0];
    expect(response).to.have.property("data");

    expect(response.data).to.deep.include({
      id: testService.id,
      code: testService.code,
      name: testService.name,
      status: testService.status,
      transType: testService.transType,
    });

    expect(response.data.definition).to.deep.include({
      code: testDefinition.code,
      name: testDefinition.name,
      desc: testDefinition.desc,
    });

    expect(response.data.validation).to.be.an("array").with.lengthOf(2);
    const validation = response.data.validation[0];
    expect(validation).to.have.all.keys(TransValidation.PUBLIC_FIELDS);
    expect(validation).to.deep.include({
      service: testService.id,
      validateFunc: "validateAmount",
      validateFields: "amount",
    });

    expect(response.data.field).to.be.an("array").with.lengthOf(2);
    const field = response.data.field[0];
    expect(field).to.have.all.keys(TransField.PUBLIC_FIELDS);
    expect(field).to.deep.include({
      service: testService.id,
      fieldName: "receiver",
      fieldFormat: "string",
    });

    expect(
      log.logFile.calledWith(
        "officer",
        "getDetailConfig",
        "SUCCESS",
        sinon.match.object
      )
    ).to.be.true;
  });

  it("should return empty object when service not found", async function () {
    req.body.serviceId = "NON_EXISTENT_ID";

    await ServiceController.getDetailConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    expect(res.ok.firstCall.args[0]).to.deep.equal({});
  });

  it("should return invalid params when serviceId is missing", async function () {
    req.body = {};

    await ServiceController.getDetailConfig(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should handle database errors properly", async function () {
    req.body.serviceId = testService.id;
    const findOneStub = sinon
      .stub(Service, "findOne")
      .throws(new Error("Database error"));

    await ServiceController.getDetailConfig(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "ServiceController",
        "getDetail",
        sinon.match.string
      )
    ).to.be.true;
  });

  it("should handle case when no current version exists", async function () {
    await TransactionDesignVersion.update({ service: testService.id }).set({
      isUsing: false,
    });

    req.body.serviceId = testService.id;

    await ServiceController.getDetailConfig(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.currentVersion).to.deep.include({
      version: 1,
      createdAt: null,
      updatedAt: null,
      updatedBy: {},
      createdBy: {},
    });
  });

  after(async function () {
    try {
      if (testService?.id) {
        const serviceExists = await Service.findOne({ id: testService.id });
        if (serviceExists) {
          await Service.destroy({ id: testService.id });
        }

        const transDefinitionExists = await TransDefinition.findOne({
          code: testService.id,
        });
        if (transDefinitionExists) {
          await TransDefinition.destroy({ code: testService.id });
        }

        const transValidationExists = await TransValidation.findOne({
          service: testService.id,
        });
        if (transValidationExists) {
          await TransValidation.destroy({ service: testService.id });
        }

        const transFieldExists = await TransField.findOne({
          service: testService.id,
        });
        if (transFieldExists) {
          await TransField.destroy({ service: testService.id });
        }

        const designVersionExists = await TransactionDesignVersion.findOne({
          service: testService.id,
        });
        if (designVersionExists) {
          await TransactionDesignVersion.destroy({ service: testService.id });
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - detailService", function () {
  let req, res;
  let testService;
  let originalServiceController;

  before(async function () {
    try {
      originalServiceController = Object.assign({}, ServiceController);

      testService = await Service.create({
        code: "TEST_SERVICE_DETAIL",
        name: "Test Service Detail",
        channels: ["mobile"],
        status: 1,
        transType: "normal",
        actionPriority: "before",
        version: 2,
        paymentPreview: {
          preview: [
            {
              action: { type: "click", value: "submit" },
              additionalStyle: { color: "red", size: "14px" },
            },
          ],
          result: [
            {
              action: { type: "redirect", url: "/success" },
              additionalStyle: { background: "green" },
            },
          ],
        },
        limitInTransaction: {
          min: 10000,
          max: 100000000,
        },
        limitInDay: {
          min: 10000,
          max: 100000000,
        },
        limitInMonth: {
          min: 10000,
          max: 1000000000,
        },
        limitInYear: {
          min: 10000,
          max: 10000000000,
        },
      }).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    const mockConfig = {
      data: {
        AMAZONE_S3: {
          subConfigs: {
            LINK_STATIC: {
              value: "http://test-static.com",
            },
          },
        },
      },
    };

    ServiceController.Config = mockConfig;

    req = {
      body: {},
      info: {
        user: {
          id: "TEST_OFFICER",
          name: "Test Officer",
          roles: ["admin"],
        },
        client: {
          code: "TEST_CLIENT",
        },
      },
      id: "TEST_REQ_ID",
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      notFound: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should get service detail successfully", async function () {
    req.body.serviceId = testService.id;

    await ServiceController.detailService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.include({
      id: testService.id,
      code: testService.code,
      name: testService.name,
    });

    expect(response.data.paymentPreview.preview[0].action).to.be.a("string");
    expect(response.data.paymentPreview.preview[0].additionalStyle).to.be.a(
      "string"
    );
    expect(response.data.paymentPreview.result[0].action).to.be.a("string");
    expect(response.data.paymentPreview.result[0].additionalStyle).to.be.a(
      "string"
    );

    expect(
      log.logFile.calledWith(
        "officer",
        "detailService",
        "SUCCESS",
        sinon.match.object
      )
    ).to.be.true;
  });

  it("should return invalidParams when serviceId is missing", async function () {
    req.body = {};

    await ServiceController.detailService(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return notFound when service does not exist", async function () {
    req.body.serviceId = "INVALID_SERVICE_ID";

    await ServiceController.detailService(req, res);

    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should handle service without paymentPreview", async function () {
    const serviceWithoutPreview = await Service.create({
      code: "TEST_NO_PREVIEW",
      name: "Test No Preview",
      channels: ["mobile"],
      status: 1,
    }).fetch();

    req.body.serviceId = serviceWithoutPreview.id;

    await ServiceController.detailService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.paymentPreview).to.be.an("object").to.deep.equal({});

    if (serviceWithoutPreview?.id) {
      const exists = await Service.findOne({ id: serviceWithoutPreview.id });
      if (exists) {
        await Service.destroy({ id: serviceWithoutPreview.id });
      }
    }
  });

  it("should handle database error", async function () {
    req.body.serviceId = testService.id;
    sinon.stub(Service, "findOne").throws(new Error("Database error"));

    await ServiceController.detailService(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "ServiceController",
        "getDetail",
        sinon.match.string
      )
    ).to.be.true;
  });

  it("should handle empty action and additionalStyle in paymentPreview", async function () {
    const serviceWithEmptyFields = await Service.create({
      code: "TEST_EMPTY_FIELDS",
      name: "Test Empty Fields",
      channels: ["mobile"],
      status: 1,
      paymentPreview: {
        preview: [
          {
            action: null,
            additionalStyle: null,
          },
        ],
      },
    }).fetch();

    req.body.serviceId = serviceWithEmptyFields.id;

    await ServiceController.detailService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.paymentPreview.preview[0].action).to.equal("");
    expect(response.data.paymentPreview.preview[0].additionalStyle).to.equal(
      ""
    );

    if (serviceWithEmptyFields?.id) {
      const exists = await Service.findOne({ id: serviceWithEmptyFields.id });
      if (exists) {
        await Service.destroy({ id: serviceWithEmptyFields.id });
      }
    }
  });

  after(async function () {
    try {
      Object.assign(ServiceController, originalServiceController);

      if (testService?.id) {
        const exists = await Service.findOne({ id: testService.id });
        if (exists) {
          await Service.destroy({ id: testService.id });
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - findBillerByType", function () {
  let req, res;
  let testBillers;

  before(async function () {
    try {
      testBillers = await Biller.createEach([
        {
          name: "Test Telco Biller",
          billerCode: "TELCO00122222",
          type: "telco",
          status: "active",
          ownerAggregator: "AGG001",
          phone: "912938312",
          globalStatus: "live",
        },
        {
          name: "Test Bank Biller",
          billerCode: "BANK0012222",
          type: "bank",
          status: "active",
          ownerAggregator: "AGG001",
          phone: "9129383122",
          globalStatus: "live",
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      body: {},
    };

    res = {
      ok: sinon.stub().returns(true),
      badRequest: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should find billers by type successfully", async function () {
    req.body.billerType = "telco";

    await ServiceController.findBillerByType(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });

  it("should find billers by partial type match", async function () {
    req.body.billerType = "tel";

    await ServiceController.findBillerByType(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");

    expect(response.data[0].type).to.include("tel");
  });

  it("should return bad request when billerType is missing", async function () {
    req.body = {};

    await ServiceController.findBillerByType(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it("should return empty array when no billers match type", async function () {
    req.body.billerType = "nonexistent";

    await ServiceController.findBillerByType(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(0);
  });

  it("should handle database error", async function () {
    req.body.billerType = "telco";
    const findStub = sinon
      .stub(Biller, "find")
      .throws(new Error("Database error"));

    await ServiceController.findBillerByType(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "ServiceController",
        "findBillerByType",
        sinon.match.string
      )
    ).to.be.true;

    findStub.restore();
  });

  after(async function () {
    try {
      if (Array.isArray(testBillers) && testBillers.length > 0) {
        for (const b of testBillers) {
          if (b?.id) {
            const exists = await Biller.findOne({ id: b.id });
            if (exists) {
              await Biller.destroy({ id: b.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - allService", function () {
  let req, res;
  let testServices;

  before(async function () {
    try {
      testServices = await Service.createEach([
        {
          code: "SERVICE001",
          name: "Test Service 1",
          channels: ["mobile"],
          status: 1,
          transType: "normal",
          actionPriority: "before",
          version: 2,
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
        {
          code: "SERVICE002",
          name: "Test Service 2",
          channels: ["web"],
          status: 1,
          transType: "normal",
          actionPriority: "after",
          version: 1,
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {};
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return all services with public fields", async function () {
    await ServiceController.allService(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response).to.have.property("data");
    expect(response.data).to.be.an("array");
  });

  after(async function () {
    try {
      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - findServerByCode", function () {
  let req, res;
  let testService;

  before(async function () {
    try {
      testService = await Service.create({
        code: "TEST_SERVICE_CODE",
        name: "Test Service",
        channels: ["mobile"],
        status: 1,
        transType: "normal",
        actionPriority: "before",
        version: 2,
        limitInTransaction: {
          min: 10000,
          max: 100000000,
        },
        limitInDay: {
          min: 10000,
          max: 100000000,
        },
        limitInMonth: {
          min: 10000,
          max: 1000000000,
        },
        limitInYear: {
          min: 10000,
          max: 10000000000,
        },
      }).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      body: {},
    };

    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should find service by code successfully", async function () {
    req.body.code = "TEST_SERVICE_CODE";

    await ServiceController.findServerByCode(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response).to.have.property("data");
    expect(response.data).to.include({
      code: "TEST_SERVICE_CODE",
      name: "Test Service",
    });
  });

  it("should return invalidParams when code is missing", async function () {
    req.body = {};

    await ServiceController.findServerByCode(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it("should return null data when service not found", async function () {
    req.body.code = "NONEXISTENT_CODE";

    await ServiceController.findServerByCode(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.undefined;
  });

  it("should handle empty code string", async function () {
    req.body.code = "";

    await ServiceController.findServerByCode(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it("should handle database error", async function () {
    req.body.code = "TEST_SERVICE_CODE";
    const findOneStub = sinon
      .stub(Service, "findOne")
      .throws(new Error("Database error"));

    await ServiceController.findServerByCode(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "ServiceController",
        "findServerByCode",
        sinon.match.string
      )
    ).to.be.true;

    findOneStub.restore();
  });

  it("should find service case sensitive", async function () {
    req.body.code = "test_service_code";

    await ServiceController.findServerByCode(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.undefined;
  });

  after(async function () {
    try {
      if (testService?.id) {
        const exists = await Service.findOne({ id: testService.id });
        if (exists) {
          await Service.destroy({ id: testService.id });
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - listServiceNonRefund", function () {
  let req, res;
  let testServices;

  before(async function () {
    try {
      testServices = await Service.createEach([
        {
          code: "NON_REFUND_1",
          name: "Test Non Refund Service 1",
          channels: ["mobile"],
          status: 1,
          transType: "normal",
          isRefund: false,
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
        {
          code: "NON_REFUND_2",
          name: "Test Non Refund Service 2",
          channels: ["web"],
          status: 1,
          transType: "normal",
          isRefund: false,
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
        {
          code: "REFUND_1",
          name: "Test Refund Service",
          channels: ["mobile"],
          status: 1,
          transType: "refund",
          isRefund: true,
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {};
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(log, "logFile");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return only non-refund services", async function () {
    await ServiceController.listServiceNonRefund(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response).to.have.property("data");
    expect(response.data).to.be.an("array");
  });

  it("should handle database error", async function () {
    const findStub = sinon
      .stub(Service, "find")
      .throws(new Error("Database error"));

    await ServiceController.listServiceNonRefund(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "ServiceController",
        "listServiceNonRefund",
        sinon.match.string
      )
    ).to.be.true;

    findStub.restore();
  });

  it("should exclude services with isRefund=true", async function () {
    await ServiceController.listServiceNonRefund(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    const hasRefundService = response.data.some(
      (service) => service.isRefund === true
    );
    expect(hasRefundService).to.be.false;

    const hasRefundCode = response.data.some((service) =>
      service.code.startsWith("REFUND")
    );
    expect(hasRefundCode).to.be.false;
  });

  after(async function () {
    try {
      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - listRefundServices", function () {
  let req, res;
  let testServices;
  let testServiceConfigs;
  let testRelatedServices;

  before(async function () {
    try {
      testRelatedServices = await Service.createEach([
        {
          code: "RELATED_SERVICE_1",
          name: "Related Service 1",
          status: 1,
          related: ["CLIENT001"],
          channels: ["mobile"],
          transType: "normal",
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
        {
          code: "RELATED_SERVICE_2",
          name: "Related Service 2",
          status: 1,
          related: ["CLIENT001"],
          channels: ["web"],
          transType: "normal",
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
      ]).fetch();

      testServices = await Service.createEach([
        {
          code: "REFUND_SERVICE_1",
          name: "Refund Service 1",
          status: 1,
          serviceToRefund: testRelatedServices[0].id,
          channels: ["mobile"],
          transType: "refund",
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
        {
          code: "REFUND_SERVICE_2",
          name: "Refund Service 2",
          status: 1,
          serviceToRefund: testRelatedServices[1].id,
          channels: ["web"],
          transType: "refund",
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
        {
          code: "INACTIVE_REFUND",
          name: "Inactive Refund Service",
          status: 0,
          serviceToRefund: testRelatedServices[0].id,
          channels: ["mobile"],
          transType: "refund",
          limitInTransaction: {
            min: 10000,
            max: 100000000,
          },
          limitInDay: {
            min: 10000,
            max: 100000000,
          },
          limitInMonth: {
            min: 10000,
            max: 1000000000,
          },
          limitInYear: {
            min: 10000,
            max: 10000000000,
          },
        },
      ]).fetch();

      testServiceConfigs = await ServiceConfig.createEach([
        {
          offer: "OFFER001",
          service: testServices[0].id,
          limitInTransaction: {
            USD: {
              min: 0,
              max: 1000000,
            },
          },
          limitInPeriod: {
            daily: {
              USD: {
                min: 0,
                max: 10000000,
              },
            },
            weekly: {
              USD: {
                min: 0,
                max: 50000000,
              },
            },
            monthly: {
              USD: {
                min: 0,
                max: 100000000,
              },
            },
          },
          limitInterval: 60,
          authentication: {
            method: "PIN",
            resultTemplate: "template_id",
          },
          serviceState: 1,
          notifications: {
            sender: {
              status: true,
              template: "sender_template",
            },
            receiver: {
              status: true,
              template: "receiver_template",
            },
          },
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      info: {
        client: {
          code: "CLIENT001",
        },
        user: {
          offer: "OFFER001",
        },
      },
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

  it("should return refund services for user with offer and related services", async function () {
    await ServiceController.listRefundServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
  });

  it("should return empty array when user has no offer", async function () {
    req.info.user.offer = null;

    await ServiceController.listRefundServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should return empty array when no services match criteria", async function () {
    req.info.client.code = "NONEXISTENT_CLIENT";

    await ServiceController.listRefundServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should handle database error in ServiceConfig.find", async function () {
    const findStub = sinon
      .stub(ServiceConfig, "find")
      .throws(new Error("Database error"));

    await ServiceController.listRefundServices(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "ServiceController",
        "listRefundServices",
        sinon.match.string
      )
    ).to.be.true;

    findStub.restore();
  });

  it("should handle database error in Service.find", async function () {
    const findStub = sinon
      .stub(Service, "find")
      .throws(new Error("Database error"));

    await ServiceController.listRefundServices(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "ServiceController",
        "listRefundServices",
        sinon.match.string
      )
    ).to.be.true;

    findStub.restore();
  });

  it("should only return active services", async function () {
    await ServiceController.listRefundServices(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    const hasInactiveService = response.data.some(
      (service) => service.code === "INACTIVE_REFUND"
    );
    expect(hasInactiveService).to.be.false;
  });

  after(async function () {
    try {
      const allServiceIds = [
        ...(testServices?.map((s) => s?.id) || []),
        ...(testRelatedServices?.map((s) => s?.id) || []),
      ];

      for (const id of allServiceIds) {
        if (id) {
          const exists = await Service.findOne({ id });
          if (exists) {
            await Service.destroy({ id });
          }
        }
      }

      if (Array.isArray(testServiceConfigs) && testServiceConfigs.length > 0) {
        for (const sc of testServiceConfigs) {
          if (sc?.id) {
            const exists = await ServiceConfig.findOne({ id: sc.id });
            if (exists) {
              await ServiceConfig.destroy({ id: sc.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - createFieldBuilder", function () {
  let req, res;
  let testService;
  let testVersion;
  let pubsubStub;

  before(async function () {
    try {
      testService = await Service.create({
        code: "TEST_SERVICE",
        name: "Test Service",
        channels: ["mobile"],
        status: 1,
        transType: "normal",
        fieldBuilder: [],
      }).fetch();

      testVersion = await TransactionDesignVersion.create({
        service: testService.id,
        version: 1,
        transDefinition: [],
        transField: [],
        transValidation: [],
        isUsing: true,
        status: "active",
        fieldBuilder: [],
      }).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      id: "REQ_001",
      body: {},
      info: {
        user: {
          id: "USER_001",
          name: "Test User",
          roles: ["admin"],
        },
        client: {
          code: "CLIENT_001",
        },
      },
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en-US",
        "content-length": "1000",
        "cloudfront-viewer-country": "VN",
        "x-forwarded-for": "127.0.0.1",
      },
      ipSource: "web",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1",
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(log, "logFile");

    pubsubStub = sinon.stub(pubsub, "publish");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should create field builder successfully", async function () {
    const validFieldBuilder = [
      {
        name: "field1",
        order: 1,
        rule: "fixed",
        datatype: "string",
        source: "value1",
        errorCode: 400,
        errorMsg: "Invalid field",
      },
      {
        name: "field2",
        order: 2,
        rule: "query",
        datatype: "number",
        query: "SELECT * FROM table",
        errorCode: 401,
        errorMsg: "Invalid query",
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      arr: validFieldBuilder,
    };

    await ServiceController.createFieldBuilder(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);
    expect(response.data[0]).to.include({
      name: "field1",
      order: 1,
      rule: "fixed",
    });

    expect(pubsubStub.calledOnce).to.be.true;
    expect(pubsubStub.firstCall.args[0]).to.equal("TRANSACTION_DESIGN_UPDATE");

    expect(
      log.logFile.calledWith(
        "officer",
        "transactionDesignUpdate",
        "SUCCESS",
        sinon.match.object
      )
    ).to.be.true;
  });

  it("should handle invalid parameters - missing required fields", async function () {
    const invalidFieldBuilder = [
      {
        name: "field1",

        rule: "fixed",
        datatype: "string",
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      arr: invalidFieldBuilder,
    };

    await ServiceController.createFieldBuilder(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should handle invalid parameters - missing query for query rule", async function () {
    const invalidFieldBuilder = [
      {
        name: "field1",
        order: 1,
        rule: "query",
        datatype: "string",
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      arr: invalidFieldBuilder,
    };

    await ServiceController.createFieldBuilder(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should handle invalid parameters - missing source for fixed/mapping rule", async function () {
    const invalidFieldBuilder = [
      {
        name: "field1",
        order: 1,
        rule: "fixed",
        datatype: "string",
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      arr: invalidFieldBuilder,
    };

    await ServiceController.createFieldBuilder(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should handle invalid parameters - invalid error code", async function () {
    const invalidFieldBuilder = [
      {
        name: "field1",
        order: 1,
        rule: "fixed",
        datatype: "string",
        source: "value1",
        errorCode: "not a number",
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      arr: invalidFieldBuilder,
    };

    await ServiceController.createFieldBuilder(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should handle non-existent service", async function () {
    req.body = {
      serviceId: "NONEXISTENT_ID",
      version: testVersion.id,
      arr: [
        {
          name: "field1",
          order: 1,
          rule: "fixed",
          datatype: "string",
          source: "value1",
        },
      ],
    };

    await ServiceController.createFieldBuilder(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should handle database error", async function () {
    const validFieldBuilder = [
      {
        name: "field1",
        order: 1,
        rule: "fixed",
        datatype: "string",
        source: "value1",
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      arr: validFieldBuilder,
    };

    sinon
      .stub(TransactionDesignVersion, "updateOne")
      .throws(new Error("Database error"));

    await ServiceController.createFieldBuilder(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "TransValidationController",
        "createTransVal",
        sinon.match.string
      )
    ).to.be.true;
  });

  after(async function () {
    try {
      if (testService?.id) {
        const serviceExists = await Service.findOne({ id: testService.id });
        if (serviceExists) {
          await Service.destroy({ id: testService.id });
        }
      }

      if (testVersion?.id) {
        const versionExists = await TransactionDesignVersion.findOne({
          id: testVersion.id,
        });
        if (versionExists) {
          await TransactionDesignVersion.destroy({ id: testVersion.id });
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - createActionResult", function () {
  let req, res;
  let testService;
  let testVersion;
  let testDataSource;
  let pubsubStub;

  before(async function () {
    try {
      testService = await Service.create({
        code: "TEST_SERVICE",
        name: "Test Service",
        channels: ["mobile"],
        status: 1,
        transType: "normal",
        actionResult: [],
      }).fetch();

      testVersion = await TransactionDesignVersion.create({
        service: testService.id,
        version: 1,
        transDefinition: [],
        transField: [],
        transValidation: [],
        isUsing: true,
        status: "active",
        actionResult: [],
      }).fetch();

      testDataSource = await DataSource.create({
        name: "Test Data Source",
        collection: "test_collection",
        method: ["find", "findOne", "create"],
        select: ["field1", "field2"],
      }).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: {
          id: "USER_001",
          name: "Test User",
          roles: ["admin"],
        },
        client: {
          code: "CLIENT_001",
        },
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      invalidParams: sinon.stub().returns(false),
      serverError: sinon.stub().returns(false),
      error: sinon.stub().returns(false),
    };

    sinon.stub(log, "logFile");

    pubsubStub = sinon.stub(pubsub, "publish");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should create builder type action result successfully", async function () {
    const builderAction = [
      {
        order: 1,
        type: "builder",
        source: "source1",
        name: "action1",
        rule: "fixed",
        dataType: "string",
        needSecured: false,
        isRequired: true,
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      actionResult: builderAction,
    };

    await ServiceController.createActionResult(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data[0]).to.include({
      type: "builder",
      source: "source1",
      name: "action1",
    });
  });

  it("should create queryDatabase type action result successfully", async function () {
    const queryAction = [
      {
        order: 1,
        type: "queryDatabase",
        collection: "test_collection",
        method: "find",
        documents: [
          {
            name: "doc1",
            order: 1,
            rule: "fixed",
            datatype: "string",
            source: "value1",
          },
        ],
        queryCondition: {},
        isRequired: true,
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      actionResult: queryAction,
    };

    await ServiceController.createActionResult(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data[0]).to.include({
      type: "queryDatabase",
      collection: "test_collection",
      method: "find",
    });
  });

  it("should validate builder type required fields", async function () {
    const invalidBuilder = [
      {
        type: "builder",

        name: "action1",
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      actionResult: invalidBuilder,
    };

    await ServiceController.createActionResult(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should validate queryDatabase type required fields", async function () {
    const invalidQuery = [
      {
        type: "queryDatabase",

        documents: [],
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      actionResult: invalidQuery,
    };

    await ServiceController.createActionResult(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should validate documents structure", async function () {
    const invalidDocuments = [
      {
        type: "queryDatabase",
        collection: "test_collection",
        method: "find",
        documents: [
          {
            name: "doc1",
          },
        ],
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      actionResult: invalidDocuments,
    };

    await ServiceController.createActionResult(req, res);

    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should validate data source existence", async function () {
    const nonExistentDataSource = [
      {
        type: "queryDatabase",
        collection: "nonexistent_collection",
        method: "find",
        documents: [
          {
            name: "doc1",
            order: 1,
            rule: "fixed",
            datatype: "string",
            source: "value1",
          },
        ],
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      actionResult: nonExistentDataSource,
    };

    await ServiceController.createActionResult(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should validate data source method", async function () {
    const invalidMethod = [
      {
        type: "queryDatabase",
        collection: "test_collection",
        method: "invalidMethod",
        documents: [
          {
            name: "doc1",
            order: 1,
            rule: "fixed",
            datatype: "string",
            source: "value1",
          },
        ],
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      actionResult: invalidMethod,
    };

    await ServiceController.createActionResult(req, res);

    expect(res.error.calledOnce).to.be.true;
  });

  it("should handle database error", async function () {
    const validAction = [
      {
        type: "builder",
        source: "source1",
        name: "action1",
        rule: "fixed",
        order: 1,
      },
    ];

    req.body = {
      serviceId: testService.id,
      version: testVersion.id,
      actionResult: validAction,
    };

    sinon
      .stub(TransactionDesignVersion, "updateOne")
      .throws(new Error("Database error"));

    await ServiceController.createActionResult(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "TransValidationController",
        "createActionResult",
        sinon.match.string
      )
    ).to.be.true;
  });

  after(async function () {
    try {
      if (testService?.id) {
        const serviceExists = await Service.findOne({ id: testService.id });
        if (serviceExists) {
          await Service.destroy({ id: testService.id });
        }
      }

      if (testVersion?.id) {
        const versionExists = await TransactionDesignVersion.findOne({
          id: testVersion.id,
        });
        if (versionExists) {
          await TransactionDesignVersion.destroy({ id: testVersion.id });
        }
      }

      if (testDataSource?.id) {
        const dataSourceExists = await DataSource.findOne({
          id: testDataSource.id,
        });
        if (dataSourceExists) {
          await DataSource.destroy({ id: testDataSource.id });
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - getListServiceOprtCashOut", function () {
  let req, res;
  let testServices;
  let originalConfig;

  before(async function () {
    try {
      originalConfig = { ...Config };

      testServices = await Service.createEach([
        {
          code: "CASHOUT_SERVICE_1",
          name: "Cash Out Service 1",
          channels: ["mobile"],
          status: 1,
          transType: "normal",
        },
        {
          code: "CASHOUT_SERVICE_2",
          name: "Cash Out Service 2",
          channels: ["web"],
          status: 1,
          transType: "normal",
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {};
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };

    sinon.stub(log, "logFile");

    Config = {
      data: {
        SERVICE: {
          subConfigs: {
            OPERATOR_CASHOUT_SERVICES: {
              value: [
                {
                  serviceCode: "CASHOUT_SERVICE_1",
                  maxAmount: 1000000,
                  minAmount: 10000,
                },
                {
                  serviceCode: "CASHOUT_SERVICE_2",
                  maxAmount: 2000000,
                  minAmount: 20000,
                },
              ],
            },
          },
        },
      },
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return services with config successfully", async function () {
    await ServiceController.getListServiceOprtCashOut(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);

    expect(response.data[0]).to.include({
      serviceCode: "CASHOUT_SERVICE_1",
      maxAmount: 1000000,
      minAmount: 10000,
    });
    expect(response.data[0].service).to.include({
      code: "CASHOUT_SERVICE_1",
      name: "Cash Out Service 1",
    });

    expect(response.data[1]).to.include({
      serviceCode: "CASHOUT_SERVICE_2",
      maxAmount: 2000000,
      minAmount: 20000,
    });
    expect(response.data[1].service).to.include({
      code: "CASHOUT_SERVICE_2",
      name: "Cash Out Service 2",
    });
  });

  it("should return empty array when no config exists", async function () {
    Config.data.SERVICE.subConfigs.OPERATOR_CASHOUT_SERVICES.value = null;

    await ServiceController.getListServiceOprtCashOut(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should return configs with null service for non-existent services", async function () {
    Config.data.SERVICE.subConfigs.OPERATOR_CASHOUT_SERVICES.value = [
      {
        serviceCode: "NONEXISTENT_SERVICE",
        maxAmount: 1000000,
        minAmount: 10000,
      },
    ];

    await ServiceController.getListServiceOprtCashOut(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data[0].service).to.be.undefined;
  });

  it("should handle database error", async function () {
    sinon.stub(Service, "find").throws(new Error("Database error"));

    await ServiceController.getListServiceOprtCashOut(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(
      log.logFile.calledWith(
        "ServiceController",
        "getListServiceOprtCashOut",
        "error",
        sinon.match.string
      )
    ).to.be.true;
  });

  it("should return only PUBLIC_FIELDS of services", async function () {
    await ServiceController.getListServiceOprtCashOut(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    response.data.forEach((config) => {
      if (config.service) {
        expect(Object.keys(config.service)).to.have.members(
          Service.PUBLIC_FIELDS
        );
      }
    });
  });

  after(async function () {
    try {
      Config = originalConfig;

      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - getListServiceRelatedAgent", function () {
  let req, res;
  let testServices;
  let originalConfig;

  before(async function () {
    try {
      originalConfig = { ...Config };

      testServices = await Service.createEach([
        {
          code: "AGENT_SERVICE_1",
          name: "Agent Service 1",
          channels: ["mobile"],
          status: 1,
          transType: "normal",
        },
        {
          code: "AGENT_SERVICE_2",
          name: "Agent Service 2",
          channels: ["web"],
          status: 1,
          transType: "normal",
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {};
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };

    Config = {
      data: {
        SERVICE: {
          subConfigs: {
            SERVICES_RELATED_AGENT: {
              value: [testServices[0].id, testServices[1].id],
            },
          },
        },
      },
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return related agent services successfully", async function () {
    await ServiceController.getListServiceRelatedAgent(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);

    response.data.forEach((service, index) => {
      expect(service).to.have.property("name");
      expect(service.name).to.equal(testServices[index].name);

      expect(Object.keys(service)).to.have.lengthOf(2);
      expect(Object.keys(service)).to.include("name");
    });
  });

  it("should return empty array when no config exists", async function () {
    Config.data.SERVICE.subConfigs.SERVICES_RELATED_AGENT.value = null;

    await ServiceController.getListServiceRelatedAgent(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should return empty array when services not found", async function () {
    Config.data.SERVICE.subConfigs.SERVICES_RELATED_AGENT.value = [
      "NONEXISTENT_ID",
    ];

    await ServiceController.getListServiceRelatedAgent(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should handle database error", async function () {
    sinon.stub(Service, "find").throws(new Error("Database error"));

    await ServiceController.getListServiceRelatedAgent(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should only return name field", async function () {
    await ServiceController.getListServiceRelatedAgent(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    response.data.forEach((service) => {
      expect(Object.keys(service)).to.have.lengthOf(2);
      expect(service).to.have.property("name");
      expect(service).to.have.property("id");
    });
  });

  it("should handle empty config value array", async function () {
    Config.data.SERVICE.subConfigs.SERVICES_RELATED_AGENT.value = [];

    await ServiceController.getListServiceRelatedAgent(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  after(async function () {
    try {
      Config = originalConfig;

      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - findServicesByClient", function () {
  let req, res;
  let testServices;

  before(async function () {
    try {
      testServices = await Service.createEach([
        {
          code: "TEST_SERVICE_1",
          name: "Test Service 1",
          status: 1,
          related: "CLIENT001",
        },
        {
          code: "TEST_SERVICE_2",
          name: "Test Service 2",
          status: 0,
          related: "CLIENT001",
        },
        {
          code: "OTHER_SERVICE",
          name: "Other Service",
          status: 1,
          related: "CLIENT002",
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {
      body: {},
      info: {
        user: {
          id: "USER001",
          name: "Test User",
        },
      },
    };

    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
      invalidParams: sinon.stub(),
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return services for a specific client", async function () {
    req.body = {
      client: "CLIENT001",
    };

    await ServiceController.findServicesByClient(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);

    response.data.forEach((service) => {
      expect(service).to.have.all.keys(["id", "code", "name"]);
    });
  });

  it("should filter services by status", async function () {
    req.body = {
      client: "CLIENT001",
      status: 1,
    };

    await ServiceController.findServicesByClient(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(1);
    expect(response.data[0].code).to.equal("TEST_SERVICE_1");
  });

  it("should filter services by text search", async function () {
    req.body = {
      client: "CLIENT001",
      text: "Service 1",
    };

    await ServiceController.findServicesByClient(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(1);
    expect(response.data[0].name).to.equal("Test Service 1");
  });

  it("should handle database errors", async function () {
    req.body = {
      client: "CLIENT001",
    };
    sinon.stub(Service, "find").throws(new Error("Database error"));

    await ServiceController.findServicesByClient(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });

  after(async function () {
    try {
      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - getListServiceOprtCashIn", function () {
  let req, res;
  let testServices;
  let originalConfig;

  before(async function () {
    try {
      originalConfig = { ...Config };

      testServices = await Service.createEach([
        {
          code: "CASHIN_SERVICE_1",
          name: "Cash In Service 1",
          channels: ["mobile"],
          status: 1,
        },
        {
          code: "CASHIN_SERVICE_2",
          name: "Cash In Service 2",
          channels: ["web"],
          status: 1,
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {};
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };

    Config = {
      data: {
        SERVICE: {
          subConfigs: {
            OPERATOR_CASHIN_SERVICES: {
              value: [
                {
                  serviceCode: "CASHIN_SERVICE_1",
                  operatorCode: "OP1",
                  operatorName: "Operator 1",
                },
                {
                  serviceCode: "CASHIN_SERVICE_2",
                  operatorCode: "OP2",
                  operatorName: "Operator 2",
                },
              ],
            },
          },
        },
      },
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return cash-in services with configurations", async function () {
    await ServiceController.getListServiceOprtCashIn(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);

    response.data.forEach((config) => {
      expect(config).to.have.property("serviceCode");
      expect(config).to.have.property("operatorCode");
      expect(config).to.have.property("operatorName");
      expect(config).to.have.property("service");

      expect(config.service).to.be.an("object");
      expect(config.service).to.have.property("code");
      expect(config.service).to.have.property("name");
    });
  });

  it("should return empty array when no configurations exist", async function () {
    Config.data.SERVICE.subConfigs.OPERATOR_CASHIN_SERVICES.value = null;

    await ServiceController.getListServiceOprtCashIn(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should handle services not found", async function () {
    Config.data.SERVICE.subConfigs.OPERATOR_CASHIN_SERVICES.value = [
      {
        serviceCode: "NONEXISTENT_SERVICE",
        operatorCode: "OP1",
        operatorName: "Operator 1",
      },
    ];

    await ServiceController.getListServiceOprtCashIn(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data[0].service).to.be.undefined;
  });

  it("should handle database error", async function () {
    sinon.stub(Service, "find").throws(new Error("Database error"));

    await ServiceController.getListServiceOprtCashIn(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should only return public fields of services", async function () {
    await ServiceController.getListServiceOprtCashIn(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    response.data.forEach((config) => {
      expect(config.service).to.have.all.keys(Service.PUBLIC_FIELDS);
    });
  });

  after(async function () {
    try {
      Config = originalConfig;

      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - getListServiceRelatedMerchant", function () {
  let req, res;
  let testServices;
  let originalConfig;

  before(async function () {
    try {
      originalConfig = { ...Config };

      testServices = await Service.createEach([
        {
          code: "MERCHANT_SERVICE_1",
          name: "Merchant Service 1",
          status: 1,
        },
        {
          code: "MERCHANT_SERVICE_2",
          name: "Merchant Service 2",
          status: 1,
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {};
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };

    Config = {
      data: {
        SERVICE: {
          subConfigs: {
            SERVICES_RELATED_MERCHANT: {
              value: [testServices[0].id, testServices[1].id],
            },
          },
        },
      },
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return merchant related services successfully", async function () {
    await ServiceController.getListServiceRelatedMerchant(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);

    response.data.forEach((service, index) => {
      expect(service).to.have.property("name");
      expect(service.name).to.equal(testServices[index].name);
    });
  });

  it("should return empty array when no config exists", async function () {
    Config.data.SERVICE.subConfigs.SERVICES_RELATED_MERCHANT.value = null;

    await ServiceController.getListServiceRelatedMerchant(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should return empty array when services not found", async function () {
    Config.data.SERVICE.subConfigs.SERVICES_RELATED_MERCHANT.value = [
      "NONEXISTENT_ID",
    ];

    await ServiceController.getListServiceRelatedMerchant(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should handle database error", async function () {
    sinon.stub(Service, "find").throws(new Error("Database error"));

    await ServiceController.getListServiceRelatedMerchant(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should only return name field", async function () {
    await ServiceController.getListServiceRelatedMerchant(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    response.data.forEach((service) => {
      expect(service).to.have.property("name");
      expect(service).to.not.have.property("code");
      expect(service).to.not.have.property("status");
    });
  });

  it("should handle empty config value array", async function () {
    Config.data.SERVICE.subConfigs.SERVICES_RELATED_MERCHANT.value = [];

    await ServiceController.getListServiceRelatedMerchant(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  after(async function () {
    try {
      Config = originalConfig;

      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - getServiceForCashCollection", function () {
  let req, res;
  let testServices;
  let originalConfig;

  before(async function () {
    try {
      originalConfig = { ...Config };

      testServices = await Service.createEach([
        {
          code: "CASH_COLLECT_1",
          name: "Cash Collection Service 1",
          status: 1,
        },
        {
          code: "CASH_COLLECT_2",
          name: "Cash Collection Service 2",
          status: 1,
        },
        {
          code: "CASH_COLLECT_3",
          name: "Cash Collection Service 3",
          status: 0,
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {};
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };

    Config = {
      data: {
        SERVICE: {
          subConfigs: {
            CASH_COLLECTION: {
              value: ["CASH_COLLECT_1", "CASH_COLLECT_2", "CASH_COLLECT_3"],
            },
          },
        },
      },
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return active cash collection services", async function () {
    await ServiceController.getServiceForCashCollection(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);

    response.data.forEach((service) => {
      expect(service).to.have.property("name");

      expect(Object.keys(service)).to.include("name");
    });
  });

  it("should return empty array when no config exists", async function () {
    Config.data.SERVICE.subConfigs.CASH_COLLECTION.value = null;

    await ServiceController.getServiceForCashCollection(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should return empty array when no services match codes", async function () {
    Config.data.SERVICE.subConfigs.CASH_COLLECTION.value = ["NONEXISTENT_CODE"];

    await ServiceController.getServiceForCashCollection(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should handle database error", async function () {
    sinon.stub(Service, "find").throws(new Error("Database error"));

    await ServiceController.getServiceForCashCollection(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should only return active services", async function () {
    await ServiceController.getServiceForCashCollection(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    response.data.forEach((service) => {
      const originalService = testServices.find((s) => s.name === service.name);
      expect(originalService.status).to.equal(1);
    });
  });

  it("should handle empty config value array", async function () {
    Config.data.SERVICE.subConfigs.CASH_COLLECTION.value = [];

    await ServiceController.getServiceForCashCollection(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  after(async function () {
    try {
      Config = originalConfig;

      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});

describe("ServiceController - listAllServicesBA", function () {
  let req, res;
  let testServices;
  let originalConfig;

  before(async function () {
    try {
      originalConfig = { ...Config };

      testServices = await Service.createEach([
        {
          code: "BA_SERVICE_1",
          name: "Business Account Service 1",
          status: 1,
          channels: ["web"],
          type: "business",
        },
        {
          code: "BA_SERVICE_2",
          name: "Business Account Service 2",
          status: 1,
          channels: ["mobile"],
          type: "business",
        },
        {
          code: "BA_SERVICE_3",
          name: "Business Account Service 3",
          status: 0,
          channels: ["web"],
          type: "business",
        },
      ]).fetch();
    } catch (error) {
      console.error("Error in test setup:", error);
      throw error;
    }
  });

  beforeEach(function () {
    req = {};
    res = {
      ok: sinon.stub().returns(true),
      serverError: sinon.stub().returns(false),
    };

    Config = {
      data: {
        SERVICE: {
          subConfigs: {
            BUSINESS_ACCOUNT_SERVICES: {
              value: ["BA_SERVICE_1", "BA_SERVICE_2", "BA_SERVICE_3"],
            },
          },
        },
      },
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should return active business account services", async function () {
    await ServiceController.listAllServicesBA(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(2);

    response.data.forEach((service) => {
      expect(service.status).to.equal(1);
      expect(Service.PUBLIC_FIELDS).to.include.members(Object.keys(service));
    });
  });

  it("should return empty array when no config exists", async function () {
    Config.data.SERVICE.subConfigs.BUSINESS_ACCOUNT_SERVICES.value = null;

    await ServiceController.listAllServicesBA(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should return empty array when no services match codes", async function () {
    Config.data.SERVICE.subConfigs.BUSINESS_ACCOUNT_SERVICES.value = [
      "NONEXISTENT_CODE",
    ];

    await ServiceController.listAllServicesBA(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  it("should handle database error", async function () {
    sinon.stub(Service, "find").throws(new Error("Database error"));

    await ServiceController.listAllServicesBA(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should only return public fields", async function () {
    await ServiceController.listAllServicesBA(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    response.data.forEach((service) => {
      expect(Object.keys(service).sort()).to.deep.equal(
        Service.PUBLIC_FIELDS.sort()
      );
    });
  });

  it("should only return active services", async function () {
    await ServiceController.listAllServicesBA(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];

    response.data.forEach((service) => {
      expect(service.status).to.equal(1);
    });
  });

  it("should handle empty config value array", async function () {
    Config.data.SERVICE.subConfigs.BUSINESS_ACCOUNT_SERVICES.value = [];

    await ServiceController.listAllServicesBA(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data).to.be.empty;
  });

  after(async function () {
    try {
      Config = originalConfig;

      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error in test cleanup:", error);
      throw error;
    }
  });
});
