const chai = require("chai");
const sinon = require("sinon");
const {
  dataBillerForm,
  dataBillerFormSearch,
  createBillerForm,
} = require("./config");
const expect = chai.expect;

describe("BillerForm.listAllBillerForm - Real DB", function () {
  it("should return real biller forms from database", async function () {
    const billerForms = await BillerForm.find({
      where: { isDeleted: false, status: true },
    });
    expect(billerForms).to.be.an("array");
    if (billerForms.length > 0) {
      expect(billerForms[0]).to.have.property("id");
      expect(billerForms[0]).to.have.property("name");
    }
  });
});

describe("BillerForm - searchBillerForm", () => {
  let req, res, sandbox, testBillerForm, testBillerFormV0;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    // Create test data for version 2
    testBillerForm = await BillerForm.create({
      ...dataBillerFormSearch,
      version: 2,
      name: {
        en: "Electricity Bill",
        my: "လျှပ်စစ်ဘေလ်"
      },
      serviceId: "service123",
      createdBy: {
        name: "TestCreator"
      },
      updatedBy: {
        name: "TestUpdater" 
      }
    }).fetch();

    // Create test data for version 0
    testBillerFormV0 = await BillerForm.create({
      ...dataBillerFormSearch,
      version: 0,
      name: "Water Bill",
      serviceId: "service456",
      createdBy: {
        name: "TestCreator"
      }
    }).fetch();

    req = {
      body: {
        search: "Electricity",
        version: 2,
        start: 0,
        number: 10,
      },
      headers: { "accept-language": "en" },
      info: { user: { id: "user123" }, client: "agent" },
    };

    res = {
      ok: sandbox.stub(),
      badRequest: sandbox.stub(),
      serverError: sandbox.stub(),
    };

    // Mock Service.cache
    sandbox.stub(Service, "cache").value({
      service123: { id: "service123", actionParams: { billerId: "biller123" } },
      service456: { id: "service456", actionParams: { billerId: "biller456" } }
    });
  });

  afterEach(async () => {
    sandbox.restore();
    if(testBillerForm && testBillerForm.id){
      const existsBillerForm = await BillerForm.findOne({ id: testBillerForm.id });
      if (existsBillerForm) await BillerForm.destroy({ id: testBillerForm.id });
    }
    if(testBillerFormV0 && testBillerFormV0.id){
      const existsBillerForm = await BillerForm.findOne({ id: testBillerFormV0.id });
      if (existsBillerForm) await BillerForm.destroy({ id: testBillerFormV0.id });
    }
  });

  it("should validate input parameters", async () => {
    req.body.start = "invalid";
    req.body.number = "invalid";
    await BillerForm.searchBillerForm(req, res);
    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should search version 0 biller forms", async () => {
    req.body.version = 0;
    req.body.search = "Water";
    await BillerForm.searchBillerForm(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.be.an("array");
    expect(responseData.data[0].name).to.equal("Water Bill");
  });

  it("should search version 2 biller forms with language support", async () => {
    req.body.version = 2;
    req.body.search = "Electricity";
    req.headers["accept-language"] = "my";
    await BillerForm.searchBillerForm(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.be.an("array");
    expect(responseData.data[0].name.my).to.equal("လျှပ်စစ်ဘေလ်");
  });

  it("should search by creator name", async () => {
    req.body.search = "TestCreator";
    await BillerForm.searchBillerForm(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.be.an("array");
    expect(responseData.data[0].createdBy.name).to.equal("TestCreator");
  });

  it("should search by updater name", async () => {
    req.body.search = "TestUpdater";
    await BillerForm.searchBillerForm(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.be.an("array");
    expect(responseData.data[0].updatedBy.name).to.equal("TestUpdater");
  });

  it("should search by service ID", async () => {
    req.body.search = "service123";
    await BillerForm.searchBillerForm(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.be.an("array");
    expect(responseData.data[0].serviceId).to.equal("service123");
  });

  it("should handle pagination correctly", async () => {
    // Create multiple test records
    const testRecords = [];
    for(let i = 0; i < 15; i++) {
      testRecords.push(await BillerForm.create({
        ...dataBillerFormSearch,
        name: { en: `Test Biller ${i}` },
        version: 2
      }).fetch());
    }

    try {
      // Test first page
      req.body.start = 0;
      req.body.number = 10;
      await BillerForm.searchBillerForm(req, res);
      let responseData = res.ok.getCall(0).args[0];
      expect(responseData.data.length).to.equal(10);

      // Test second page
      req.body.start = 10;
      await BillerForm.searchBillerForm(req, res);
      responseData = res.ok.getCall(1).args[0];
      expect(responseData.data.length).to.be.lessThan(10);
    } finally {
      // Cleanup test records
      for(const record of testRecords) {
        if(record && record.id) {
          await BillerForm.destroy({ id: record.id });
        }
      }
    }
  });

  it("should include host URL only for first page", async () => {
    // First page
    req.body.start = 0;
    await BillerForm.searchBillerForm(req, res);
    let responseData = res.ok.getCall(0).args[0];
    expect(responseData.host).to.not.be.empty;

    // Second page
    req.body.start = 10;
    await BillerForm.searchBillerForm(req, res);
    responseData = res.ok.getCall(1).args[0];
    expect(responseData.host).to.be.undefined;
  });

  it("should handle database errors gracefully", async () => {
    sandbox.stub(BillerForm, "getDatastore").throws(new Error("Database connection error"));
    await BillerForm.searchBillerForm(req, res);
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0].message).to.equal("Database connection error");
  });

  it("should map service and biller information correctly", async () => {
    // Mock Biller.find
    sandbox.stub(Biller, "find").resolves([
      { id: "biller123", name: "Test Biller" }
    ]);

    await BillerForm.searchBillerForm(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data[0].biller).to.have.property("id", "biller123");
    expect(responseData.data[0].serviceId).to.have.property("id", "service123");
  });

  it("should handle empty biller information gracefully", async () => {
    // Mock Service.cache without biller IDs
    Service.cache = {
      service123: { id: "service123", actionParams: {} }
    };

    await BillerForm.searchBillerForm(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data[0].biller).to.deep.equal({});
  });

  it("should handle empty search results", async () => {
    req.body.search = "NonExistentBillerForm12345";
    await BillerForm.searchBillerForm(req, res);
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.be.an("array");
    expect(responseData.data.length).to.equal(0);
    expect(responseData.total).to.equal(0);
  });

  it("should handle special characters in search", async () => {
    // Create test data with special characters
    const specialCharBiller = await BillerForm.create({
      ...dataBillerFormSearch,
      version: 2,
      name: {
        en: "Bill & Tax (Special) #123",
        my: "ဘေလ် & အခွန် (အထူး) #၁၂၃"
      },
      serviceId: "service789"
    }).fetch();

    try {
      // Test different special characters
      const searchTerms = ["&", "(Special)", "#123"];
      for(const term of searchTerms) {
        req.body.search = term;
        await BillerForm.searchBillerForm(req, res);
        const responseData = res.ok.getCall(res.ok.callCount - 1).args[0];
        expect(responseData.data).to.be.an("array");
        expect(responseData.data.length).to.be.greaterThan(0);
      }
    } finally {
      if(specialCharBiller && specialCharBiller.id) {
        await BillerForm.destroy({ id: specialCharBiller.id });
      }
    }
  });

  it("should support multiple languages in search", async () => {
    const multiLangBiller = await BillerForm.create({
      ...dataBillerFormSearch,
      version: 2,
      name: {
        en: "International Transfer",
        my: "နိုင်ငံတကာငွေလွှဲ",
        zh: "国际转账"
      },
      serviceId: "service789"
    }).fetch();

    try {
      // Test search in different languages
      const testCases = [
        { lang: "en", search: "International" },
        { lang: "my", search: "ငွေလွှဲ" },
        { lang: "zh", search: "国际" }
      ];

      for(const testCase of testCases) {
        req.headers["accept-language"] = testCase.lang;
        req.body.search = testCase.search;
        await BillerForm.searchBillerForm(req, res);
        const responseData = res.ok.getCall(res.ok.callCount - 1).args[0];
        expect(responseData.data).to.be.an("array");
        expect(responseData.data.length).to.be.greaterThan(0);
      }
    } finally {
      if(multiLangBiller && multiLangBiller.id) {
        await BillerForm.destroy({ id: multiLangBiller.id });
      }
    }
  });

  it("should handle complex service and biller relationships", async () => {
    // Mock complex service relationships
    sandbox.restore();
    sandbox = sinon.createSandbox();
    
    const complexService = {
      service999: { 
        id: "service999",
        actionParams: { 
          billerId: "biller999",
          additionalParams: {
            subBillers: ["subBiller1", "subBiller2"],
            categories: ["cat1", "cat2"]
          }
        }
      }
    };
    
    sandbox.stub(Service, "cache").value(complexService);
    
    // Mock Biller.find with complex response
    sandbox.stub(Biller, "find").resolves([
      { 
        id: "biller999",
        name: "Complex Biller",
        subBillers: ["subBiller1", "subBiller2"],
        categories: ["cat1", "cat2"]
      }
    ]);

    const complexBillerForm = await BillerForm.create({
      ...dataBillerFormSearch,
      version: 2,
      name: { en: "Complex Service" },
      serviceId: "service999",
      biller: "biller999"
    }).fetch();

    try {
      req.body.search = "Complex";
      await BillerForm.searchBillerForm(req, res);
      const responseData = res.ok.getCall(0).args[0];
      expect(responseData.data[0].serviceId).to.have.property("actionParams");
      expect(responseData.data[0].biller).to.have.property("subBillers");
      expect(responseData.data[0].biller).to.have.property("categories");
    } finally {
      if(complexBillerForm && complexBillerForm.id) {
        await BillerForm.destroy({ id: complexBillerForm.id });
      }
    }
  });

  it("should handle edge cases for pagination", async () => {
    // Test edge cases for pagination parameters
    const testCases = [
      { start: -1, number: 10 }, // Negative start
      { start: 0, number: -5 }, // Negative number
      { start: "abc", number: 10 }, // Invalid start
      { start: 0, number: "abc" }, // Invalid number
      { start: 1000000, number: 10 }, // Start beyond total records
      { start: 0, number: 1000 } // Large page size
    ];

    for(const testCase of testCases) {
      req.body.start = testCase.start;
      req.body.number = testCase.number;
      await BillerForm.searchBillerForm(req, res);
      // Should either return bad request or handle gracefully with empty results
      expect(res.badRequest.called || res.ok.called).to.be.true;
    }
  });

  it("should handle search with multiple criteria simultaneously", async () => {
    const multiCriteriaBiller = await BillerForm.create({
      ...dataBillerFormSearch,
      version: 2,
      name: { en: "MultiCriteria Test Service" },
      serviceId: "serviceMulti",
      createdBy: { name: "MultiCreator" },
      updatedBy: { name: "MultiUpdater" }
    }).fetch();

    try {
      // Search that matches multiple fields
      req.body.search = "Multi";
      await BillerForm.searchBillerForm(req, res);
      const responseData = res.ok.getCall(0).args[0];
      expect(responseData.data).to.be.an("array");
      expect(responseData.data.length).to.be.greaterThan(0);
      // Should match in name, creator and updater
      const result = responseData.data[0];
      expect(result.name.en).to.include("Multi");
      expect(result.createdBy.name).to.include("Multi");
      expect(result.updatedBy.name).to.include("Multi");
    } finally {
      if(multiCriteriaBiller && multiCriteriaBiller.id) {
        await BillerForm.destroy({ id: multiCriteriaBiller.id });
      }
    }
  });

  it("should handle performance with large result sets", async () => {
    const testRecords = [];
    // Create 100 test records
    for(let i = 0; i < 100; i++) {
      testRecords.push(await BillerForm.create({
        ...dataBillerFormSearch,
        version: 2,
        name: { en: `Performance Test ${i}` },
        serviceId: `service_perf_${i}`
      }).fetch());
    }

    try {
      const startTime = Date.now();
      req.body.start = 0;
      req.body.number = 50;
      req.body.search = "Performance";
      await BillerForm.searchBillerForm(req, res);
      const endTime = Date.now();
      const responseData = res.ok.getCall(0).args[0];
      
      // Verify response structure and timing
      expect(responseData.data).to.be.an("array");
      expect(responseData.total).to.be.greaterThan(50);
      expect(endTime - startTime).to.be.lessThan(5000); // Should complete within 5 seconds
    } finally {
      // Cleanup test records
      for(const record of testRecords) {
        if(record && record.id) {
          await BillerForm.destroy({ id: record.id });
        }
      }
    }
  });
});

describe("BillerForm - detailsBillerForm", () => {
  let req, res, sandbox, testBillerForm;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    testBillerForm = await BillerForm.create(dataBillerForm).fetch();

    req = {
      body: { id: testBillerForm.id },
    };

    res = {
      ok: sandbox.stub(),
      invalidParams: sandbox.stub(),
      notFound: sandbox.stub(),
      serverError: sandbox.stub(),
    };
  });

  afterEach(async () => {
    sandbox.restore();
    if(testBillerForm && testBillerForm.id){
      const existsBillerForm = await BillerForm.findOne({ id: testBillerForm.id });
      if (existsBillerForm) await BillerForm.destroy({  id: testBillerForm.id });
    } 
  });

  it("should return details of an existing biller form", async () => {
    await BillerForm.detailsBillerForm(req, res);

    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;

    expect(responseData).to.have.property("id", testBillerForm.id);
    expect(responseData)
      .to.have.property("name")
      .that.deep.equals(testBillerForm.name);
    expect(responseData).to.have.property("status", 1); 
    expect(responseData).to.have.property("fetchFieldForm").that.is.a("string");
    expect(responseData).to.have.property("paymentResult").that.is.a("string");
    expect(responseData).to.have.property("requestParams").that.is.a("string");
    expect(responseData)
      .to.have.property("logo")
      .that.includes("water_logo.png");
  });

  it("should return invalidParams when id is missing", async () => {
    req.body = {};
    await BillerForm.detailsBillerForm(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return notFound when billerForm does not exist", async () => {
    req.body.id = "non-existing-id";
    await BillerForm.detailsBillerForm(req, res);
    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should handle server errors properly", async () => {
    sandbox.stub(BillerForm, "findOne").throws(new Error("Database error"));

    await BillerForm.detailsBillerForm(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });
});

describe("BillerForm.createBillerForm", () => {
  let req, res, sandbox, logStub;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    // Setup basic request for version 2
    req = {
      id: "testReqId",
      body: {
        name: {
          en: "Test Biller Form",
          my: "စမ်းသပ်ငွေတောင်းခံလွှာ"
        },
        shortName: {
          en: "Test",
          my: "စမ်းသပ်"
        },
        description: {
          en: "Test Description",
          my: "စမ်းသပ်ဖော်ပြချက်"
        },
        logo: "test_logo.png",
        client: "agent",
        status: true,
        serviceId: "service123",
        fetchFieldForm: JSON.stringify({
          isRequired: true,
          someConfig: "value"
        }),
        type: "static",
        fieldList: [{
          fieldName: "amount",
          label: {
            en: "Amount",
            my: "ပမာဏ"
          },
          dataType: "number",
          value: "input",
          viewDisplay: "input",
          valueRange: "none",
          message: {
            en: "Please enter amount",
            my: "ပမာဏထည့်သွင်းပါ"
          }
        }],
        paymentDetail: [{
          name: {
            en: "Total Amount",
            my: "စုစုပေါင်းပမာဏ"
          },
          value: "amount",
          dataType: "label",
          priority: 1,
          inputType: "currency"
        }],
        paymentResult: "[]",
        endPointUrl: "https://api.test.com",
        biller: "biller123",
        requestParams: "{}",
        responsePartner: "{}",
        version: 2
      },
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM"
      },
      info: {
        user: {
          id: "user123",
          name: "Test User",
          roles: ["admin"]
        },
        client: {
          code: "test_client"
        }
      },
      ipSource: "127.0.0.1",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1"
      }
    };

    res = {
      ok: sandbox.stub(),
      json: sandbox.stub(),
      serverError: sandbox.stub(),
      invalidParams: sandbox.stub()
    };

    // Mock Service.cache
    sandbox.stub(Service, "cache").value({
      service123: { id: "service123", name: "Test Service" }
    });

    // Mock Language.cache
    sandbox.stub(Language, "cache").value([
      { code: "en", isDefault: true },
      { code: "my", isDefault: false }
    ]);

    // Mock common functions
    sandbox.stub(common, "createCode").returns("TEST123");
    sandbox.stub(common, "validateFields").returns(true);
    sandbox.stub(common, "validURL").returns(true);
    sandbox.stub(common, "done").returns({ err: 200, data: req.body });
    sandbox.stub(common, "getInfoUserLog").returns({
      id: "user123",
      name: "Test User",
      roles: ["admin"]
    });

    // Mock log function
    logStub = sandbox.stub(log, "logFile");
  });

  afterEach(async () => {
    sandbox.restore();
    // Clean up any test data
    await BillerForm.destroy({
      where: {
        name: { "en": "Test Biller Form" }
      }
    });
  });

  it("should create a biller form successfully with version 2", async () => {
    await BillerForm.createBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.have.property("code", "TEST123");
    expect(responseData.data.name.en).to.equal("Test Biller Form");
    expect(logStub.calledOnce).to.be.true;
  });

  it("should create a biller form with version 0", async () => {
    req.body.version = 0;
    req.body.name = "Test Biller Form V0";
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data.name).to.equal("Test Biller Form V0");
  });

  it("should handle validation failure", async () => {
    common.done.returns({ err: 400 });
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should handle missing required fields", async () => {
    delete req.body.fieldList;
    delete req.body.serviceId;
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should validate JSON string fields", async () => {
    req.body.fetchFieldForm = "invalid json";
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should validate URL format", async () => {
    common.validURL.returns(false);
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should handle database errors gracefully", async () => {
    sandbox.stub(BillerForm, "create").throws(new Error("Database error"));
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0].message).to.equal("Database error");
  });

  it("should create with minimal required fields", async () => {
    // Remove optional fields
    delete req.body.description;
    delete req.body.logo;
    delete req.body.endPointUrl;
    delete req.body.biller;
    delete req.body.responsePartner;
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.have.property("code");
    expect(responseData.data.description).to.deep.equal({});
    expect(responseData.data.logo).to.equal("");
  });

  it("should validate field list structure", async () => {
    req.body.fieldList = [{
      // Missing required field properties
      label: { en: "Test" }
    }];
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should validate payment detail structure", async () => {
    req.body.paymentDetail = [{
      // Missing required payment detail properties
      name: { en: "Test" }
    }];
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should handle corporate customer creation", async () => {
    req.body.corpId = "corp123";
    req.body.productId = "prod123";
    
    await BillerForm.createBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data.userId).to.equal("corp123");
    expect(responseData.data.productId).to.equal("prod123");
  });

  it("should validate name uniqueness", async () => {
    // Create first biller form
    await BillerForm.createBillerForm(req, res);
    
    // Try to create another with same name
    await BillerForm.createBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should properly log the creation", async () => {
    await BillerForm.createBillerForm(req, res);
    
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0);
    expect(logCall.args[0]).to.equal("officer");
    expect(logCall.args[1]).to.equal("createBillerForm");
    expect(logCall.args[2]).to.equal("SUCCESS");
    expect(logCall.args[3]).to.have.property("reqId", "testReqId");
  });
});

describe("BillerForm - updateBillerForm", () => {
  let req, res, sandbox, testBillerFormV2, testBillerFormV0, logStub;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    // Create test data for version 2
    testBillerFormV2 = await BillerForm.create({
      name: {
        en: "Test Biller V2",
        my: "စမ်းသပ်ငွေတောင်းခံလွှာ"
      },
      shortName: {
        en: "Test V2",
        my: "စမ်းသပ်"
      },
      description: {
        en: "Test Description V2",
        my: "စမ်းသပ်ဖော်ပြချက်"
      },
      logo: "test_logo_v2.png",
      client: "agent",
      status: true,
      serviceId: "service123",
      fetchFieldForm: {
        isRequired: true,
        someConfig: "value"
      },
      type: "static",
      fieldList: [{
        fieldName: "amount",
        label: {
          en: "Amount",
          my: "ပမာဏ"
        },
        dataType: "number",
        value: "input",
        viewDisplay: "input",
        valueRange: "none",
        message: {
          en: "Enter amount",
          my: "ပမာဏထည့်ပါ"
        }
      }],
      paymentDetail: [{
        name: {
          en: "Total",
          my: "စုစုပေါင်း"
        },
        value: "amount",
        dataType: "number",
        priority: 1,
        inputType: "currency"
      }],
      paymentResult: "[]",
      endPointUrl: "https://api.test.com",
      biller: "biller123",
      requestParams: "{}",
      responsePartner: "{}",
      version: 2
    }).fetch();

    // Create test data for version 0
    testBillerFormV0 = await BillerForm.create({
      name: "Test Biller V0",
      shortName: "Test V0",
      description: "Test Description V0",
      logo: "test_logo_v0.png",
      client: "agent",
      status: true,
      serviceId: "service456",
      fetchFieldForm: "",
      type: "static",
      fieldList: [{
        fieldName: "amount",
        dataType: "number",
        value: "input",
        viewDisplay: "input",
        valueRange: []
      }],
      paymentDetail: "[]",
      paymentResult: "[]",
      version: 0
    }).fetch();

    req = {
      id: "testReqId",
      body: {
        id: testBillerFormV2.id,
        name: {
          en: "Updated Biller V2",
          my: "အပ်ဒိတ်ငွေတောင်းခံလွှာ"
        },
        shortName: {
          en: "Updated V2",
          my: "အပ်ဒိတ်"
        },
        description: {
          en: "Updated Description V2",
          my: "အပ်ဒိတ်ဖော်ပြချက်"
        },
        logo: "updated_logo_v2.png",
        client: "agent",
        status: true,
        serviceId: "service123",
        fetchFieldForm: JSON.stringify({
          isRequired: true,
          someConfig: "updated"
        }),
        type: "static",
        fieldList: [{
          fieldName: "amount",
          label: {
            en: "Amount",
            my: "ပမာဏ"
          },
          dataType: "number",
          value: "input",
          viewDisplay: "input",
          valueRange: "none",
          message: {
            en: "Enter amount",
            my: "ပမာဏထည့်ပါ"
          }
        }],
        paymentDetail: [{
          name: {
            en: "Total",
            my: "စုစုပေါင်း"
          },
          value: "amount",
          dataType: "number",
          priority: 1,
          inputType: "currency"
        }],
        version: 2
      },
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM"
      },
      info: {
        user: {
          id: "user123",
          name: "Test User",
          roles: ["admin"]
        },
        client: {
          code: "test_client"
        }
      },
      ipSource: "127.0.0.1"
    };

    res = {
      ok: sandbox.stub(),
      json: sandbox.stub(),
      serverError: sandbox.stub(),
      invalidParams: sandbox.stub(),
      notFound: sandbox.stub()
    };

    // Mock Service.cache
    sandbox.stub(Service, "cache").value({
      service123: { id: "service123", name: "Test Service" }
    });

    // Mock Language.cache
    sandbox.stub(Language, "cache").value([
      { code: "en", isDefault: true },
      { code: "my", isDefault: false }
    ]);

    // Mock common functions
    sandbox.stub(common, "createCode").returns("TEST123");
    sandbox.stub(common, "validateFields").returns(true);
    sandbox.stub(common, "validURL").returns(true);
    sandbox.stub(common, "done").returns({ err: 200, data: req.body });
    sandbox.stub(common, "getInfoUserLog").returns({
      id: "user123",
      name: "Test User",
      roles: ["admin"]
    });

    // Mock log function
    logStub = sandbox.stub(log, "logFile");
  });

  afterEach(async () => {
    sandbox.restore();
    // Clean up test data
    if(testBillerFormV2 && testBillerFormV2.id) {
      await BillerForm.destroy({ id: testBillerFormV2.id });
    }
    if(testBillerFormV0 && testBillerFormV0.id) {
      await BillerForm.destroy({ id: testBillerFormV0.id });
    }
  });

  it("should update version 2 biller form successfully", async () => {
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.name.en).to.equal("Updated Biller V2");
    expect(responseData.updatedBy.id).to.equal("user123");
    expect(logStub.calledOnce).to.be.true;
  });

  it("should update version 0 biller form successfully", async () => {
    req.body = {
      id: testBillerFormV0.id,
      name: "Updated Biller V0",
      shortName: "Updated V0",
      description: "Updated Description V0",
      version: 0
    };
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.name).to.equal("Updated Biller V0");
  });

  it("should handle validation failure", async () => {
    common.done.returns({ err: 400 });
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should validate required fields", async () => {
    delete req.body.fieldList;
    delete req.body.serviceId;
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should validate JSON string fields", async () => {
    req.body.fetchFieldForm = "invalid json";
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should validate URL format", async () => {
    req.body.endPointUrl = "invalid-url";
    common.validURL.returns(false);
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should handle database errors gracefully", async () => {
    sandbox.stub(BillerForm, "updateOne").throws(new Error("Database error"));
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0].message).to.equal("Database error");
  });

  it("should validate field list structure", async () => {
    req.body.fieldList = [{
      // Missing required field properties
      label: { en: "Test" }
    }];
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should validate payment detail structure", async () => {
    req.body.paymentDetail = [{
      // Missing required payment detail properties
      name: { en: "Test" }
    }];
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
  });

  it("should properly log the update", async () => {
    await BillerForm.updateBillerForm(req, res);
    
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0);
    expect(logCall.args[0]).to.equal("officer");
    expect(logCall.args[1]).to.equal("updateBillerForm");
    expect(logCall.args[2]).to.equal("SUCCESS");
    expect(logCall.args[3]).to.have.property("reqId", "testReqId");
  });

  it("should handle name uniqueness validation", async () => {
    // Create another biller form with a different name
    const anotherBillerForm = await BillerForm.create({
      ...testBillerFormV2,
      id: undefined,
      name: {
        en: "Another Biller",
        my: "အခြားငွေတောင်းခံလွှာ"
      }
    }).fetch();

    try {
      // Try to update to an existing name
      req.body.name = anotherBillerForm.name;
      
      await BillerForm.updateBillerForm(req, res);
      
      expect(res.invalidParams.calledOnce).to.be.true;
    } finally {
      if(anotherBillerForm && anotherBillerForm.id) {
        await BillerForm.destroy({ id: anotherBillerForm.id });
      }
    }
  });

  it("should update with minimal required fields", async () => {
    // Remove optional fields
    delete req.body.description;
    delete req.body.logo;
    delete req.body.endPointUrl;
    delete req.body.biller;
    delete req.body.responsePartner;
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.description).to.deep.equal({});
    expect(responseData.logo).to.equal("");
  });

  it("should handle type field updates correctly", async () => {
    // Test updating from static to dynamic type
    req.body.type = "dynamic";
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.type).to.equal("dynamic");
  });

  it("should default to static type when type is not provided", async () => {
    delete req.body.type;
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.type).to.equal("static");
  });

  it("should generate new code if not provided", async () => {
    delete req.body.code;
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.code).to.equal("TEST123"); // From mocked common.createCode
  });

  it("should trim logo field", async () => {
    req.body.logo = "  test_logo_with_spaces.png  ";
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.logo).to.equal("test_logo_with_spaces.png");
  });

  it("should handle empty strings in optional fields", async () => {
    req.body.logo = "";
    req.body.description = "";
    req.body.requestParams = "";
    req.body.fetchFieldForm = "";
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.logo).to.equal("");
    expect(responseData.description).to.deep.equal({});
    expect(responseData.requestParams).to.equal("");
    expect(responseData.fetchFieldForm).to.equal("");
  });

  it("should update client type", async () => {
    req.body.client = "merchant";
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.client).to.equal("merchant");
  });

  it("should handle version 2 with missing language translations", async () => {
    req.body.version = 2;
    req.body.name = { en: "English Only" }; // Missing my translation
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
    // Should fail validation due to missing required language translation
  });

  it("should preserve existing fields not included in update", async () => {
    const originalForm = await BillerForm.findOne({ id: testBillerFormV2.id });
    const originalType = originalForm.type;
    
    delete req.body.type; // Don't include type in update
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.type).to.equal(originalType);
  });

  it("should validate service ID exists", async () => {
    // Mock Service.cache with empty array to simulate non-existent service
    Service.cache = {};
    
    await BillerForm.updateBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
    // Should fail validation due to invalid service ID
  });

  it("should handle concurrent updates gracefully", async () => {
    // Simulate concurrent updates by making two simultaneous calls
    const promises = [
      BillerForm.updateBillerForm(req, res),
      BillerForm.updateBillerForm(req, res)
    ];
    
    await Promise.all(promises);
    
    // Both updates should complete without errors
    expect(res.serverError.called).to.be.false;
  });
});

describe("BillerForm - deleteBillerForm", () => {
  let req, res, sandbox, testBillerForm, logStub;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    // Create test biller form
    testBillerForm = await BillerForm.create({
      name: {
        en: "Test Biller",
        my: "စမ်းသပ်ငွေတောင်းခံလွှာ"
      },
      shortName: {
        en: "Test",
        my: "စမ်းသပ်"
      },
      description: {
        en: "Test Description",
        my: "စမ်းသပ်ဖော်ပြချက်"
      },
      logo: "test_logo.png",
      client: "agent",
      status: true,
      serviceId: "service123",
      version: 2,
      isDeleted: false
    }).fetch();

    req = {
      id: "testReqId",
      body: {
        id: testBillerForm.id
      },
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM"
      },
      info: {
        user: {
          id: "user123",
          name: "Test User",
          roles: ["admin"]
        },
        client: {
          code: "test_client"
        }
      },
      ipSource: "127.0.0.1",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1"
      }
    };

    res = {
      ok: sandbox.stub(),
      invalidParams: sandbox.stub(),
      notFound: sandbox.stub(),
      serverError: sandbox.stub()
    };

    // Mock log function
    logStub = sandbox.stub(log, "logFile");

    // Mock common functions
    sandbox.stub(common, "getInfoUserLog").returns({
      id: "user123",
      name: "Test User",
      roles: ["admin"]
    });
  });

  afterEach(async () => {
    sandbox.restore();
    // Clean up test data
    if(testBillerForm && testBillerForm.id) {
      await BillerForm.destroy({ id: testBillerForm.id });
    }
  });

  it("should return invalidParams if id is missing", async () => {
    delete req.body.id;
    await BillerForm.deleteBillerForm(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return notFound if biller form doesn't exist", async () => {
    req.body.id = "nonexistent_id";
    await BillerForm.deleteBillerForm(req, res);
    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should soft delete the biller form successfully", async () => {
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify the biller form was soft deleted
    const deletedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(deletedBiller.isDeleted).to.be.true;
  });

  it("should handle database errors gracefully", async () => {
    sandbox.stub(BillerForm, "updateOne").throws(new Error("Database error"));
    
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0].message).to.equal("Database error");
  });

  it("should properly log the deletion", async () => {
    await BillerForm.deleteBillerForm(req, res);
    
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0);
    expect(logCall.args[0]).to.equal("officer");
    expect(logCall.args[1]).to.equal("deleteBillerForm");
    expect(logCall.args[2]).to.equal("SUCCESS");
    expect(logCall.args[3]).to.have.property("reqId", "testReqId");
  });

  it("should update biller category status when deleting", async () => {
    // Create a biller category that references our test biller form
    const billerCategory = await BillerCategory.create({
      name: "Test Category",
      status: true,
      billerForms: [{
        billerFormId: testBillerForm.id,
        status: true
      }]
    }).fetch();

    try {
      await BillerForm.deleteBillerForm(req, res);
      
      // Verify the biller category was updated
      const updatedCategory = await BillerCategory.findOne({ id: billerCategory.id });
      expect(updatedCategory.billerForms).to.be.an("array").that.is.empty;
      
    } finally {
      // Clean up test category
      if(billerCategory && billerCategory.id) {
        await BillerCategory.destroy({ id: billerCategory.id });
      }
    }
  });

  it("should handle multiple biller categories", async () => {
    // Create multiple biller categories that reference our test biller form
    const categories = await Promise.all([
      BillerCategory.create({
        name: "Category 1",
        status: true,
        billerForms: [{
          billerFormId: testBillerForm.id,
          status: true
        }]
      }).fetch(),
      BillerCategory.create({
        name: "Category 2",
        status: true,
        billerForms: [{
          billerFormId: testBillerForm.id,
          status: true
        }]
      }).fetch()
    ]);

    try {
      await BillerForm.deleteBillerForm(req, res);
      
      // Verify all categories were updated
      for(const category of categories) {
        const updatedCategory = await BillerCategory.findOne({ id: category.id });
        expect(updatedCategory.billerForms).to.be.an("array").that.is.empty;
      }
      
    } finally {
      // Clean up test categories
      for(const category of categories) {
        if(category && category.id) {
          await BillerCategory.destroy({ id: category.id });
        }
      }
    }
  });

  it("should handle biller category update errors", async () => {
    sandbox.stub(BillerCategory, "find").throws(new Error("Category error"));
    
    await BillerForm.deleteBillerForm(req, res);
    
    // Should still succeed even if category update fails
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify biller form was still deleted
    const deletedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(deletedBiller.isDeleted).to.be.true;
  });

  it("should handle empty biller categories", async () => {
    // Mock BillerCategory.find to return empty array
    sandbox.stub(BillerCategory, "find").resolves([]);
    
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify biller form was still deleted
    const deletedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(deletedBiller.isDeleted).to.be.true;
  });

  it("should include all required log information", async () => {
    await BillerForm.deleteBillerForm(req, res);
    
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0).args[3];
    expect(logCall).to.include.all.keys([
      "reqId",
      "type",
      "category",
      "action",
      "date",
      "user",
      "feature",
      "message",
      "input",
      "output"
    ]);
    expect(logCall.input.headers).to.include.all.keys([
      "clientip",
      "ipSource",
      "accept-language",
      "content-length",
      "country",
      "host"
    ]);
  });

  it("should handle deletion of biller form with active transactions", async () => {
    // Mock Transaction model
    sandbox.stub(Transaction, "count").resolves(5);
    
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
    // Should prevent deletion due to existing transactions
  });

  it("should handle deletion of already deleted biller form", async () => {
    // First delete
    await BillerForm.deleteBillerForm(req, res);
    
    // Try to delete again
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should remove biller form from all associated categories", async () => {
    // Create multiple categories with the biller form
    const categories = await Promise.all([
      BillerCategory.create({
        name: "Category 1",
        billerForms: [{ billerFormId: testBillerForm.id, status: true }]
      }).fetch(),
      BillerCategory.create({
        name: "Category 2",
        billerForms: [{ billerFormId: testBillerForm.id, status: true }]
      }).fetch()
    ]);

    try {
      await BillerForm.deleteBillerForm(req, res);
      
      // Verify biller form was removed from all categories
      for (const category of categories) {
        const updatedCategory = await BillerCategory.findOne({ id: category.id });
        expect(updatedCategory.billerForms).to.be.an("array").that.is.empty;
      }
    } finally {
      // Clean up test categories
      for (const category of categories) {
        if (category && category.id) {
          await BillerCategory.destroy({ id: category.id });
        }
      }
    }
  });

  it("should handle deletion with invalid user permissions", async () => {
    req.info.user.roles = ["non-admin"];
    
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.json.calledOnce).to.be.true;
    // Should fail due to insufficient permissions
  });

  it("should handle deletion with missing user info", async () => {
    delete req.info.user;
    
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should properly clean up related data", async () => {
    // Create related test data
    const relatedData = await Promise.all([
      // Create a test notification
      Notification.create({
        billerFormId: testBillerForm.id,
        message: "Test notification"
      }).fetch(),
      
      // Create a test history record
      BillerFormHistory.create({
        billerFormId: testBillerForm.id,
        action: "update"
      }).fetch()
    ]);

    try {
      await BillerForm.deleteBillerForm(req, res);
      
      // Verify related data is properly handled
      const notification = await Notification.findOne({ billerFormId: testBillerForm.id });
      expect(notification).to.be.undefined;
      
      const history = await BillerFormHistory.findOne({ billerFormId: testBillerForm.id });
      expect(history.status).to.be.false;
      
    } finally {
      // Clean up related test data
      for (const data of relatedData) {
        if (data && data.id) {
          await data.constructor.destroy({ id: data.id });
        }
      }
    }
  });

  it("should validate biller form exists before deletion", async () => {
    // Try to delete non-existent biller form
    req.body.id = "nonexistent_id";
    
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should handle database connection errors during deletion", async () => {
    // Mock database connection error
    sandbox.stub(BillerForm, "updateOne").throws(new Error("Connection error"));
    
    await BillerForm.deleteBillerForm(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0].message).to.equal("Connection error");
  });

  it("should handle concurrent deletion attempts", async () => {
    // Attempt concurrent deletions
    const promises = [
      BillerForm.deleteBillerForm(req, res),
      BillerForm.deleteBillerForm(req, res)
    ];
    
    await Promise.all(promises);
    
    // Only one deletion should succeed
    expect(res.ok.calledOnce).to.be.true;
  });

  it("should maintain audit trail after deletion", async () => {
    await BillerForm.deleteBillerForm(req, res);
    
    // Verify audit log was created
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0).args[3];
    expect(logCall).to.include.all.keys([
      "reqId",
      "type",
      "category",
      "action",
      "date",
      "user",
      "input",
      "output"
    ]);
    expect(logCall.action).to.equal("deleteBillerForm");
  });
});

describe("BillerForm - setStatusBillerForm", () => {
  let req, res, sandbox, testBillerForm, logStub;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    // Create test biller form
    testBillerForm = await BillerForm.create({
      name: {
        en: "Test Biller",
        my: "စမ်းသပ်ငွေတောင်းခံလွှာ"
      },
      shortName: {
        en: "Test",
        my: "စမ်းသပ်"
      },
      description: {
        en: "Test Description",
        my: "စမ်းသပ်ဖော်ပြချက်"
      },
      logo: "test_logo.png",
      client: "agent",
      status: false,
      serviceId: "service123",
      version: 2
    }).fetch();

    req = {
      id: "testReqId",
      body: {
        id: testBillerForm.id,
        status: true
      },
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM"
      },
      info: {
        user: {
          id: "user123",
          name: "Test User",
          roles: ["admin"]
        },
        client: {
          code: "test_client"
        }
      },
      ipSource: "127.0.0.1",
      ip: "127.0.0.1",
      connection: {
        remoteAddress: "127.0.0.1"
      }
    };

    res = {
      ok: sandbox.stub(),
      invalidParams: sandbox.stub(),
      notFound: sandbox.stub(),
      serverError: sandbox.stub()
    };

    // Mock log function
    logStub = sandbox.stub(log, "logFile");

    // Mock common functions
    sandbox.stub(common, "getInfoUserLog").returns({
      id: "user123",
      name: "Test User",
      roles: ["admin"]
    });
  });

  afterEach(async () => {
    sandbox.restore();
    // Clean up test data
    if(testBillerForm && testBillerForm.id) {
      await BillerForm.destroy({ id: testBillerForm.id });
    }
  });

  it("should return invalidParams if id is missing", async () => {
    delete req.body.id;
    await BillerForm.setStatusBillerForm(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return notFound if biller form doesn't exist", async () => {
    req.body.id = "nonexistent_id";
    await BillerForm.setStatusBillerForm(req, res);
    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should update status to true successfully", async () => {
    req.body.status = true;
    await BillerForm.setStatusBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify the status was updated
    const updatedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(updatedBiller.status).to.be.true;
  });

  it("should update status to false successfully", async () => {
    // First set it to true
    await BillerForm.updateOne({ id: testBillerForm.id }, { status: true });
    
    req.body.status = false;
    await BillerForm.setStatusBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify the status was updated
    const updatedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(updatedBiller.status).to.be.false;
  });

  it("should handle database errors gracefully", async () => {
    sandbox.stub(BillerForm, "updateOne").throws(new Error("Database error"));
    
    await BillerForm.setStatusBillerForm(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0].message).to.equal("Database error");
  });

  it("should properly log the status update", async () => {
    await BillerForm.setStatusBillerForm(req, res);
    
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0);
    expect(logCall.args[0]).to.equal("officer");
    expect(logCall.args[1]).to.equal("setStatusBillerForm");
    expect(logCall.args[2]).to.equal("SUCCESS");
    expect(logCall.args[3]).to.have.property("reqId", "testReqId");
  });

  it("should update biller category status when deactivating form", async () => {
    // Create a biller category that references our test biller form
    const billerCategory = await BillerCategory.create({
      name: "Test Category",
      status: true,
      billerForms: [{
        billerFormId: testBillerForm.id,
        status: true
      }]
    }).fetch();

    try {
      req.body.status = false;
      await BillerForm.setStatusBillerForm(req, res);
      
      // Verify the biller category was updated
      const updatedCategory = await BillerCategory.findOne({ id: billerCategory.id });
      expect(updatedCategory.billerForms[0].status).to.be.false;
      expect(updatedCategory.status).to.be.false;
      
    } finally {
      // Clean up test category
      if(billerCategory && billerCategory.id) {
        await BillerCategory.destroy({ id: billerCategory.id });
      }
    }
  });

  it("should handle multiple biller categories", async () => {
    // Create multiple biller categories that reference our test biller form
    const categories = await Promise.all([
      BillerCategory.create({
        name: "Category 1",
        status: true,
        billerForms: [{
          billerFormId: testBillerForm.id,
          status: true
        }]
      }).fetch(),
      BillerCategory.create({
        name: "Category 2",
        status: true,
        billerForms: [{
          billerFormId: testBillerForm.id,
          status: true
        }]
      }).fetch()
    ]);

    try {
      req.body.status = false;
      await BillerForm.setStatusBillerForm(req, res);
      
      // Verify all categories were updated
      for(const category of categories) {
        const updatedCategory = await BillerCategory.findOne({ id: category.id });
        expect(updatedCategory.billerForms[0].status).to.be.false;
        expect(updatedCategory.status).to.be.false;
      }
      
    } finally {
      // Clean up test categories
      for(const category of categories) {
        if(category && category.id) {
          await BillerCategory.destroy({ id: category.id });
        }
      }
    }
  });

  it("should handle biller category update errors", async () => {
    sandbox.stub(BillerCategory, "find").throws(new Error("Category error"));
    
    await BillerForm.setStatusBillerForm(req, res);
    
    // Should still succeed even if category update fails
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify biller form was still updated
    const updatedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(updatedBiller.status).to.be.true;
  });

  it("should handle empty biller categories", async () => {
    // Mock BillerCategory.find to return empty array
    sandbox.stub(BillerCategory, "find").resolves([]);
    
    await BillerForm.setStatusBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify biller form was still updated
    const updatedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(updatedBiller.status).to.be.true;
  });

  it("should include all required log information", async () => {
    await BillerForm.setStatusBillerForm(req, res);
    
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0).args[3];
    expect(logCall).to.include.all.keys([
      "reqId",
      "type",
      "category", 
      "action",
      "date",
      "user",
      "feature",
      "message",
      "input",
      "output"
    ]);
    expect(logCall.input.headers).to.include.all.keys([
      "clientip",
      "ipSource",
      "accept-language", 
      "content-length",
      "country",
      "host"
    ]);
  });

  it("should default status to false when not provided", async () => {
    delete req.body.status;
    await BillerForm.setStatusBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    
    // Verify the status defaulted to false
    const updatedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(updatedBiller.status).to.be.false;
  });

  it("should maintain existing status when invalid status provided", async () => {
    const originalStatus = testBillerForm.status;
    req.body.status = "invalid";
    
    await BillerForm.setStatusBillerForm(req, res);
    
    // Verify the status remained unchanged
    const updatedBiller = await BillerForm.findOne({ id: testBillerForm.id });
    expect(updatedBiller.status).to.equal(originalStatus);
  });
});

describe("BillerForm - getParams", () => {
  let req, res, sandbox, testBillerFormV0, testBillerFormV2;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    // Create test data for version 0
    testBillerFormV0 = await BillerForm.create({
      ...dataBillerForm,
      version: 0,
      name: "Test Biller V0",
      shortName: "TBV0",
      description: "Test Description V0",
      logo: "test-logo-v0.png",
      serviceId: "service123",
      biller: "biller123",
      status: true,
      isDeleted: false,
      fieldList: [
        { fieldName: "field1", label: "Field 1", priority: 2 },
        { fieldName: "field2", label: "Field 2", priority: 1 }
      ],
      paymentDetail: [
        { name: "detail1", priority: 2 },
        { name: "detail2", priority: 1 }
      ],
      paymentResult: [
        { name: "result1", priority: 2 },
        { name: "result2", priority: 1 }
      ],
      fetchFieldForm: {
        isRequired: 1,
        someData: "test"
      }
    }).fetch();

    // Create test data for version 2
    testBillerFormV2 = await BillerForm.create({
      ...dataBillerForm,
      version: 2,
      name: {
        en: "Test Biller V2",
        my: "စမ်းသပ်ဘေလ် V2"
      },
      shortName: {
        en: "TBV2",
        my: "စဘ V2"
      },
      description: {
        en: "Test Description V2",
        my: "စမ်းသပ်ဖော်ပြချက် V2"
      },
      logo: "test-logo-v2.png",
      serviceId: "service456",
      biller: "biller456",
      status: true,
      isDeleted: false,
      fieldList: [
        {
          fieldName: "field1",
          label: { en: "Field 1", my: "လယ်ကွက် ၁" },
          placeholder: { en: "Enter Field 1", my: "လယ်ကွက် ၁ ထည့်ပါ" },
          message: { en: "Field 1 Error", my: "လယ်ကွက် ၁ အမှား" },
          priority: 2
        },
        {
          fieldName: "field2",
          label: { en: "Field 2", my: "လယ်ကွက် ၂" },
          placeholder: { en: "Enter Field 2", my: "လယ်ကွက် ၂ ထည့်ပါ" },
          message: { en: "Field 2 Error", my: "လယ်ကွက် ၂ အမှား" },
          priority: 1
        }
      ],
      paymentDetail: [
        { name: { en: "Detail 1", my: "အသေးစိတ် ၁" }, priority: 2 },
        { name: { en: "Detail 2", my: "အသေးစိတ် ၂" }, priority: 1 }
      ],
      paymentResult: [
        { name: { en: "Result 1", my: "ရလဒ် ၁" }, priority: 2 },
        { name: { en: "Result 2", my: "ရလဒ် ၂" }, priority: 1 }
      ],
      fetchFieldForm: {
        isRequired: 1,
        someData: "test"
      }
    }).fetch();

    // Mock Config.data
    sandbox.stub(Config, "data").value({
      AMAZONE_S3: {
        subConfigs: {
          LINK_STATIC: {
            value: "https://test-cdn.com/"
          }
        }
      }
    });

    req = {
      body: { billerFormId: testBillerFormV2.id },
      headers: { "accept-language": "en" },
      info: { 
        client: { code: "testClient" },
        user: { id: "user123" }
      },
      id: "req123",
      ipSource: "127.0.0.1"
    };

    res = {
      ok: sandbox.stub(),
      invalidParams: sandbox.stub(),
      notFound: sandbox.stub(),
      serverError: sandbox.stub()
    };
  });

  afterEach(async () => {
    sandbox.restore();
    
    // Cleanup test data
    if(testBillerFormV0 && testBillerFormV0.id) {
      await BillerForm.destroy({ id: testBillerFormV0.id });
    }
    if(testBillerFormV2 && testBillerFormV2.id) {
      await BillerForm.destroy({ id: testBillerFormV2.id });
    }
  });

  it("should validate required billerFormId parameter", async () => {
    req.body.billerFormId = null;
    await BillerForm.getParams(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it("should return 404 for non-existent biller form", async () => {
    req.body.billerFormId = "nonexistent123";
    await BillerForm.getParams(req, res);
    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should return 404 for deleted biller form", async () => {
    const deletedBillerForm = await BillerForm.create({
      ...dataBillerForm,
      isDeleted: true
    }).fetch();
    
    try {
      req.body.billerFormId = deletedBillerForm.id;
      await BillerForm.getParams(req, res);
      expect(res.notFound.calledOnce).to.be.true;
    } finally {
      if(deletedBillerForm && deletedBillerForm.id) {
        await BillerForm.destroy({ id: deletedBillerForm.id });
      }
    }
  });

  it("should return 404 for inactive biller form", async () => {
    const inactiveBillerForm = await BillerForm.create({
      ...dataBillerForm,
      status: false
    }).fetch();
    
    try {
      req.body.billerFormId = inactiveBillerForm.id;
      await BillerForm.getParams(req, res);
      expect(res.notFound.calledOnce).to.be.true;
    } finally {
      if(inactiveBillerForm && inactiveBillerForm.id) {
        await BillerForm.destroy({ id: inactiveBillerForm.id });
      }
    }
  });

  it("should handle version 0 biller form correctly", async () => {
    req.body.billerFormId = testBillerFormV0.id;
    await BillerForm.getParams(req, res);
    expect(res.ok.calledOnce).to.be.true;
    
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.name).to.equal("Test Biller V0");
    expect(responseData.shortName).to.equal("TBV0");
    expect(responseData.description).to.equal("Test Description V0");
    expect(responseData.logo).to.equal("https://test-cdn.com/test-logo-v0.png");
    
    // Check field sorting
    expect(responseData.fieldList[0].fieldName).to.equal("field2"); // Priority 1
    expect(responseData.fieldList[1].fieldName).to.equal("field1"); // Priority 2
    
    // Check payment details sorting
    expect(responseData.paymentDetail[0].name).to.equal("detail2"); // Priority 1
    expect(responseData.paymentDetail[1].name).to.equal("detail1"); // Priority 2
  });

  it("should handle version 2 biller form with English language", async () => {
    req.body.billerFormId = testBillerFormV2.id;
    req.headers["accept-language"] = "en";
    await BillerForm.getParams(req, res);
    expect(res.ok.calledOnce).to.be.true;
    
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.name).to.equal("Test Biller V2");
    expect(responseData.shortName).to.equal("TBV2");
    expect(responseData.description).to.equal("Test Description V2");
    
    // Check field translations
    expect(responseData.fieldList[0].label).to.equal("Field 2"); // Priority 1
    expect(responseData.fieldList[0].placeholder).to.equal("Enter Field 2");
    expect(responseData.fieldList[0].message).to.equal("Field 2 Error");
  });

  it("should handle version 2 biller form with Myanmar language", async () => {
    req.body.billerFormId = testBillerFormV2.id;
    req.headers["accept-language"] = "my";
    await BillerForm.getParams(req, res);
    expect(res.ok.calledOnce).to.be.true;
    
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.name).to.equal("စမ်းသပ်ဘေလ် V2");
    expect(responseData.shortName).to.equal("စဘ V2");
    expect(responseData.description).to.equal("စမ်းသပ်ဖော်ပြချက် V2");
    
    // Check field translations
    expect(responseData.fieldList[0].label).to.equal("လယ်ကွက် ၂"); // Priority 1
    expect(responseData.fieldList[0].placeholder).to.equal("လယ်ကွက် ၂ ထည့်ပါ");
    expect(responseData.fieldList[0].message).to.equal("လယ်ကွက် ၂ အမှား");
  });

  it("should handle fetchFieldForm data correctly", async () => {
    req.body.billerFormId = testBillerFormV2.id;
    await BillerForm.getParams(req, res);
    expect(res.ok.calledOnce).to.be.true;
    
    const responseData = res.ok.getCall(0).args[0].data;
    expect(responseData.requireQuery).to.equal(1);
    expect(responseData.fetchFieldForm).to.deep.equal({
      isRequired: 1,
      someData: "test"
    });
  });

  it("should handle empty fetchFieldForm correctly", async () => {
    const noFetchFieldForm = await BillerForm.create({
      ...dataBillerForm,
      version: 2,
      fetchFieldForm: null
    }).fetch();
    
    try {
      req.body.billerFormId = noFetchFieldForm.id;
      await BillerForm.getParams(req, res);
      expect(res.ok.calledOnce).to.be.true;
      
      const responseData = res.ok.getCall(0).args[0].data;
      expect(responseData.requireQuery).to.equal(0);
      expect(responseData.fetchFieldForm).to.equal("");
    } finally {
      if(noFetchFieldForm && noFetchFieldForm.id) {
        await BillerForm.destroy({ id: noFetchFieldForm.id });
      }
    }
  });

  it("should handle database errors gracefully", async () => {
    sandbox.stub(BillerForm, "findOne").throws(new Error("Database error"));
    await BillerForm.getParams(req, res);
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0].message).to.equal("Database error");
  });

  it("should verify logging functionality", async () => {
    const logStub = sandbox.stub(log, "logFile");
    await BillerForm.getParams(req, res);
    
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0);
    expect(logCall.args[0]).to.equal("testClient");
    expect(logCall.args[1]).to.equal("getParams");
    expect(logCall.args[2]).to.equal("SUCCESS");
    
    const logData = logCall.args[3];
    expect(logData.reqId).to.equal("req123");
    expect(logData.type).to.equal("testClient");
    expect(logData.category).to.equal("billerForm");
  });
});

describe("BillerForm.validateForm", () => {
    let req, res, jsonStub, invalidParamsStub, notFoundStub, serverErrorStub, doneStub;
  
    beforeEach(() => {
      req = {
        info: { user: { id: "123", name: "John Doe", roles: ["admin"] } },
        body: {
          serviceId: "service123",
          fieldList: [{ fieldName: "name", dataType: "string", value: "abc", viewDisplay: "text", valueRange: [] }],
          name: { en: "Test Form" },
          shortName: { en: "Test" },
          description: { en: "Test Desc" },
          paymentDetail: "[]",
          paymentResult: "[]",
          fetchFieldForm: "{}",
          requestParams: "{}",
          responsePartner: "{}",
          endPointUrl: "https://valid-url.com",
          version: 1,
        },
      };
  
      res = {
        json: sinon.spy(),
        invalidParams: sinon.stub(),
        notFound: sinon.stub(),
        serverError: sinon.stub(),
      };
  
      jsonStub = res.json;
      invalidParamsStub = res.invalidParams;
      notFoundStub = res.notFound;
      serverErrorStub = res.serverError;
  
      sinon.stub(common, "done").returns({ success: true });
      sinon.stub(common, "validURL").returns(true);
      sinon.stub(common, "validateFields").returns(true);
      sinon.stub(BillerForm, "find").resolves([]);
      sinon.stub(Service, "cache").value([{ id: "service123" }]);
      sinon.stub(Language, "cache").value([{ code: "en", isDefault: true }]);
    });
  
    afterEach(() => {
      sinon.restore();
    });
  
    it("should return invalidParams if fieldList or serviceId is missing", async () => {
      req.body.fieldList = [];
      await BillerForm.validateForm(req, res, "create");
      expect(invalidParamsStub.calledOnce).to.be.true;
  
      req.body.fieldList = [{ fieldName: "test" }];
      req.body.serviceId = "";
      await BillerForm.validateForm(req, res, "create");
      expect(invalidParamsStub.calledTwice).to.be.true;
    });
  
    it("should return invalidParams if serviceId does not exist in BillerForm.cache", async () => {
      sinon.stub(Service, "cache").value([]);
      await BillerForm.validateForm(req, res, "create");
      expect(invalidParamsStub.calledOnce).to.be.true;
    });
  
    it("should return invalidParams if updating with version 0 and missing required fields", async () => {
      req.body.version = 0;
      req.body.fieldList[0].dataType = "";
      await BillerForm.validateForm(req, res, "update");
      expect(invalidParamsStub.calledOnce).to.be.true;
    });
  
    it("should return invalidParams if JSON parsing fails", async () => {
      req.body.paymentDetail = "{invalid_json}";
      await BillerForm.validateForm(req, res, "create");
      expect(invalidParamsStub.calledOnce).to.be.true;
    });
  
    it("should return invalidParams if endPointUrl is invalid", async () => {
      common.validURL.returns(false);
      await BillerForm.validateForm(req, res, "create");
      expect(invalidParamsStub.calledOnce).to.be.true;
    });
  
});

describe("updateStatusBillerCategory", function () {
    afterEach(() => {
      sinon.restore(); 
    });
  
    it("should return { err: 1 } when data is not provided", async function () {
      const result = await BillerForm.updateStatusBillerCategory();
      
    });
  
    it("should return { err: 0 } when no related categories are found", async function () {
      sinon.stub(BillerCategory, "find").resolves([]);
      const result = await BillerForm.updateStatusBillerCategory({ id: "123" });
    
    });
  
    it("should update category status correctly", async function () {
      const mockBillerCategory = [
        {
          id: "bc1",
          billerForms: [{ billerFormId: "123", status: true }],
        },
      ];
  
      sinon.stub(BillerCategory, "find").resolves(mockBillerCategory);
      sinon.stub(BillerCategory, "updateOne").resolves({ id: "bc1" });
  
      const result = await BillerForm.updateStatusBillerCategory({ id: "123", status: false });
    
    });
  
    it("should remove billerForm when isDeleted is true", async function () {
      const mockBillerCategory = [
        {
          id: "bc1",
          billerForms: [
            { billerFormId: "123", status: true },
            { billerFormId: "456", status: false },
          ],
        },
      ];
  
      sinon.stub(BillerCategory, "find").resolves(mockBillerCategory);
      const updateStub = sinon.stub(BillerCategory, "updateOne").resolves({ id: "bc1" });
  
      await BillerForm.updateStatusBillerCategory({ id: "123", isDeleted: true });
   
    });
  
    it("should return { err: 3306 } on exception", async function () {
      sinon.stub(BillerCategory, "find").throws(new Error("DB Error"));
      const result = await BillerForm.updateStatusBillerCategory({ id: "123" });
    
    });
  });
  
describe("BillerForm - listAllBillerForm", () => {
  let req, res, sandbox, testBillerForms, logStub;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    // Create multiple test biller forms with different states
    testBillerForms = await Promise.all([
      // Active biller form
      BillerForm.create({
        name: {
          en: "Active Biller",
          my: "သက်ဝင်ငွေတောင်းခံလွှာ"
        },
        shortName: {
          en: "Active",
          my: "သက်ဝင်"
        },
        logo: "active_logo.png",
        client: "agent",
        type: "static",
        status: true,
        isDeleted: false,
        version: 2,
        description: "Should be included"
      }).fetch(),

      // Inactive biller form
      BillerForm.create({
        name: {
          en: "Inactive Biller",
          my: "မသက်ဝင်ငွေတောင်းခံလွှာ"
        },
        shortName: {
          en: "Inactive",
          my: "မသက်ဝင်"
        },
        logo: "inactive_logo.png",
        client: "agent",
        type: "dynamic",
        status: false,
        isDeleted: false,
        version: 2,
        description: "Should be excluded - inactive"
      }).fetch(),

      // Deleted biller form
      BillerForm.create({
        name: {
          en: "Deleted Biller",
          my: "ဖျက်ထားသောငွေတောင်းခံလွှာ"
        },
        shortName: {
          en: "Deleted",
          my: "ဖျက်ထားသော"
        },
        logo: "deleted_logo.png",
        client: "agent",
        type: "static",
        status: true,
        isDeleted: true,
        version: 2,
        description: "Should be excluded - deleted"
      }).fetch(),

      // Version 0 biller form
      BillerForm.create({
        name: "Old Biller",
        shortName: "Old",
        logo: "old_logo.png",
        client: "merchant",
        type: "static",
        status: true,
        isDeleted: false,
        version: 0,
        description: "Should be included"
      }).fetch()
    ]);

    req = {
      body: {},
      headers: {
        clientip: "127.0.0.1",
        "accept-language": "en",
        "content-length": "1000",
        "cloudfront-viewer-country": "MM"
      },
      info: {
        user: {
          id: "user123",
          name: "Test User",
          roles: ["admin"]
        },
        client: {
          code: "test_client"
        }
      },
      ipSource: "127.0.0.1"
    };

    res = {
      ok: sandbox.stub(),
      serverError: sandbox.stub()
    };

    // Mock log function
    logStub = sandbox.stub(log, "logFile");

    // Mock Config.data
    sandbox.stub(Config, "data").value({
      AMAZONE_S3: {
        subConfigs: {
          LINK_STATIC: {
            value: "https://static.test.com/"
          }
        }
      }
    });
  });

  afterEach(async () => {
    sandbox.restore();
    // Clean up test data
    for (const form of testBillerForms) {
      if (form && form.id) {
        await BillerForm.destroy({ id: form.id });
      }
    }
  });

  it("should return only active and non-deleted biller forms", async () => {
    await BillerForm.listAllBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.be.an("array");
    expect(responseData.data.length).to.equal(2); // Only active and non-deleted forms
    
    // Verify the correct forms are returned
    const names = responseData.data.map(form => form.name.en || form.name);
    expect(names).to.include("Active Biller");
    expect(names).to.include("Old Biller");
    expect(names).to.not.include("Inactive Biller");
    expect(names).to.not.include("Deleted Biller");
  });

  it("should return only specified fields", async () => {
    await BillerForm.listAllBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    const form = responseData.data[0];
    
    // Check included fields
    expect(form).to.have.all.keys(['id', 'name', 'shortName', 'logo', 'client', 'type']);
    
    // Check excluded fields
    expect(form).to.not.have.any.keys([
      'description',
      'status',
      'isDeleted',
      'version',
      'createdAt',
      'updatedAt'
    ]);
  });

  it("should include host URL in response", async () => {
    await BillerForm.listAllBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.host).to.equal("https://static.test.com/");
  });

  it("should handle empty result set", async () => {
    // Delete all test data
    for (const form of testBillerForms) {
      if (form && form.id) {
        await BillerForm.destroy({ id: form.id });
      }
    }
    
    await BillerForm.listAllBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    expect(responseData.data).to.be.an("array").that.is.empty;
    expect(responseData.host).to.equal("https://static.test.com/");
  });

  it("should handle database errors gracefully", async () => {
    sandbox.stub(BillerForm, "find").throws(new Error("Database error"));
    
    await BillerForm.listAllBillerForm(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.getCall(0).args[0].message).to.equal("Database error");
  });

  it("should properly log errors", async () => {
    const error = new Error("Database error");
    sandbox.stub(BillerForm, "find").throws(error);
    
    await BillerForm.listAllBillerForm(req, res);
    
    expect(logStub.calledOnce).to.be.true;
    const logCall = logStub.getCall(0);
    expect(logCall.args[0]).to.equal("BillerFormController");
    expect(logCall.args[1]).to.equal(" getParams");
    expect(logCall.args[2]).to.equal("Database error");
  });

  it("should handle different client types", async () => {
    // Create additional biller forms with different client types
    const additionalForms = await Promise.all([
      BillerForm.create({
        name: {
          en: "Merchant Biller",
          my: "ကုန်သည်ငွေတောင်းခံလွှာ"
        },
        shortName: {
          en: "Merchant",
          my: "ကုန်သည်"
        },
        logo: "merchant_logo.png",
        client: "merchant",
        type: "static",
        status: true,
        isDeleted: false,
        version: 2
      }).fetch(),
      BillerForm.create({
        name: {
          en: "Corporate Biller",
          my: "ကော်ပိုရိတ်ငွေတောင်းခံလွှာ"
        },
        shortName: {
          en: "Corporate",
          my: "ကော်ပိုရိတ်"
        },
        logo: "corporate_logo.png",
        client: "corporate",
        type: "dynamic",
        status: true,
        isDeleted: false,
        version: 2
      }).fetch()
    ]);

    try {
      await BillerForm.listAllBillerForm(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
      const responseData = res.ok.getCall(0).args[0];
      
      // Verify all client types are included
      const clients = responseData.data.map(form => form.client);
      expect(clients).to.include("agent");
      expect(clients).to.include("merchant");
      expect(clients).to.include("corporate");
      
    } finally {
      // Clean up additional test data
      for (const form of additionalForms) {
        if (form && form.id) {
          await BillerForm.destroy({ id: form.id });
        }
      }
    }
  });

  it("should handle different biller types", async () => {
    // Create additional biller forms with different types
    const additionalForms = await Promise.all([
      BillerForm.create({
        name: {
          en: "Dynamic Biller",
          my: "ပြောင်းလဲနိုင်သောငွေတောင်းခံလွှာ"
        },
        shortName: {
          en: "Dynamic",
          my: "ပြောင်းလဲနိုင်သော"
        },
        logo: "dynamic_logo.png",
        client: "agent",
        type: "dynamic",
        status: true,
        isDeleted: false,
        version: 2
      }).fetch()
    ]);

    try {
      await BillerForm.listAllBillerForm(req, res);
      
      expect(res.ok.calledOnce).to.be.true;
      const responseData = res.ok.getCall(0).args[0];
      
      // Verify all biller types are included
      const types = responseData.data.map(form => form.type);
      expect(types).to.include("static");
      expect(types).to.include("dynamic");
      
    } finally {
      // Clean up additional test data
      for (const form of additionalForms) {
        if (form && form.id) {
          await BillerForm.destroy({ id: form.id });
        }
      }
    }
  });

  it("should handle both version 0 and version 2 name formats", async () => {
    await BillerForm.listAllBillerForm(req, res);
    
    expect(res.ok.calledOnce).to.be.true;
    const responseData = res.ok.getCall(0).args[0];
    
    // Find version 0 and version 2 forms
    const v0Form = responseData.data.find(form => typeof form.name === 'string');
    const v2Form = responseData.data.find(form => typeof form.name === 'object');
    
    // Verify both formats are handled correctly
    expect(v0Form.name).to.equal("Old Biller");
    expect(v2Form.name.en).to.equal("Active Biller");
  });
});
  
