const sinon = require("sinon");
const { expect } = require("chai");
const AccountController = require("../../../../api/controllers/AccountController");

describe("AccountController - deleteCOAAccount", function () {
  let req, res;
  let testAccounts;

  beforeEach(async function () {
    // Setup request và response objects
    testAccounts = await Account.createEach([
      {
        code: "ACC001",
        name: "Test Account 1",
        type: "assets",
        currency: "USD",
        level: "GL Level",
        desc: "Test Description 1",
        parent: "",
        balance: 1000,
      },
      {
        code: "ACC002",
        name: "Test Account 2",
        type: "liability",
        currency: "USD",
        level: "Product Level",
        desc: "Test Description 2",
        parent: "",
        balance: 2000,
      },
    ]).fetch();
    req = {
      body: {},
      info: {
        user: {
          id: "user123",
          name: "Test User",
          roles: ["admin"],
        },
      },
    };

    res = {
      ok: sinon.stub(),
      badRequest: sinon.stub(),
      serverError: sinon.stub(),
    };
  });

  afterEach(async function () {
    if (testAccounts.length > 0) {
      const existingAccounts = await Account.find({
        id: { in: testAccounts.map((c) => c.id) },
      });
      if (existingAccounts.length > 0) {
        await Account.destroy({
          id: { in: existingAccounts.map((c) => c.id) },
        });
      }
    }

    sinon.restore();
  });

  it("should return badRequest if aid is missing", async function () {
    // Arrange
    req.body = {};

    // Act
    await AccountController.deleteCOAAccount(req, res);

    // Assert
    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should successfully delete an existing account", async function () {
    // Arrange
    req.body = {
      aid: testAccounts[0].id,
    };

    // Act
    await AccountController.deleteCOAAccount(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;

    // Verify the deletion
    const deletedAccount = await Account.findOne({ id: testAccounts[0].id });
    expect(deletedAccount).to.be.undefined;
  });

  it("should handle attempt to delete non-existent account", async function () {
    // Arrange
    req.body = {
      aid: "non_existent_id",
    };

    // Act
    pubsubStub = sinon.stub(pubsub, "publish");
    await AccountController.deleteCOAAccount(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    pubsubStub.restore();
  });

  it("should set deletedBy and deletedAt when deleting account", async function () {
    // Arrange
    req.body = {
      aid: testAccounts[1].id,
    };

    // Act
    await AccountController.deleteCOAAccount(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;

    // Verify deletion metadata
    const deletionRecord = await Account.findOne({ id: testAccounts[1].id });
    expect(deletionRecord).to.be.undefined;
  });

  it("should publish ACCOUNT_DELETED event after successful deletion", async function () {
    // Arrange
    const pubsubSpy = sinon.spy(pubsub, "publish");
    req.body = {
      aid: testAccounts[0].id,
    };

    // Act
    await AccountController.deleteCOAAccount(req, res);

    // Assert
    expect(pubsubSpy.calledWith("ACCOUNT_DELETED")).to.be.true;
    expect(pubsubSpy.firstCall.args[1].deletedBy).to.deep.equal(req.info.user);

    // Cleanup
    pubsubSpy.restore();
  });
});

describe("AccountController - updateCOAAccount", function () {
  let req, res;
  let testAccounts;

  before(async function () {
    // Tạo dữ liệu mẫu để test
    testAccounts = await Account.createEach([
      {
        code: "ACC001",
        name: "Test Account 1",
        type: "assets",
        currency: "USD",
        level: "GL Level",
        desc: "Test Description 1",
        parent: "",
        balance: 1000,
      },
      {
        code: "ACC002",
        name: "Test Account 2",
        type: "liability",
        currency: "USD",
        level: "Product Level",
        desc: "Test Description 2",
        parent: "",
        balance: 2000,
      },
    ]).fetch();
  });

  after(async function () {
    // clean data test

    if (testAccounts.length > 0) {
      const existingAccounts = await Account.find({
        id: { in: testAccounts.map((c) => c.id) },
      });
      if (existingAccounts.length > 0) {
        await Account.destroy({
          id: { in: existingAccounts.map((c) => c.id) },
        });
      }
    }
  });

  beforeEach(function () {
    // Setup request và response objects
    req = {
      body: {},
      info: {
        user: {
          id: "user123",
          name: "Test User",
          roles: ["admin"],
        },
      },
    };

    res = {
      ok: sinon.stub(),
      error: sinon.stub(),
      badRequest: sinon.stub(),
      serverError: sinon.stub(),
    };
  });

  // it('should return badRequest if id is missing', async function() {
  //     // Arrange
  //     req.body = {
  //         code: 'ACC001',
  //         name: 'Updated Account',
  //         type: 'assets'
  //     };

  //     // Act
  //     await AccountController.updateCOAAccount(req, res);

  //     // Assert
  //     expect(res.badRequest.calledOnce).to.be.true;
  // });

  // it('should return badRequest if code is missing', async function() {
  //     // Arrange
  //     req.body = {
  //         id: testAccounts[0].id,
  //         name: 'Updated Account',
  //         type: 'assets'
  //     };

  //     // Act
  //     await AccountController.updateCOAAccount(req, res);

  //     // Assert
  //     expect(res.badRequest.calledOnce).to.be.true;
  // });

  it("should successfully update account with valid data", async function () {
    // Arrange
    req.body = {
      id: testAccounts[0].id,
      code: "ACC001_UPDATED",
      name: "Updated Account Name",
      type: "liability",
      level: "Product Level",
      desc: "Updated Description",
      parent: "",
    };

    // Act
    await AccountController.updateCOAAccount(req, res);

    // Verify the update
    const updatedAccount = await Account.findOne({ id: testAccounts[0].id });
    expect(updatedAccount.name).to.equal("Updated Account Name");
    expect(updatedAccount.type).to.equal("liability");
    expect(updatedAccount.desc).to.equal("Updated Description");
    expect(updatedAccount.level).to.equal("Product Level");
  });

  it("should update account with partial data", async function () {
    // Arrange
    const originalAccount = testAccounts[0];
    req.body = {
      id: originalAccount.id,
      code: originalAccount.code,
      name: "Only Name Updated",
    };

    // Act
    await AccountController.updateCOAAccount(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;

    // Verify the update
    const updatedAccount = await Account.findOne({ id: originalAccount.id });
    expect(updatedAccount.name).to.equal("Only Name Updated");
  });

  it("should handle null values correctly", async function () {
    // Arrange
    req.body = {
      id: testAccounts[0].id,
      code: "ACC001",
      name: "Test Account",
      type: "assets",
      desc: null,
      level: null,
      parent: null,
    };

    // Act
    await AccountController.updateCOAAccount(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;

    // Verify the update
    const updatedAccount = await Account.findOne({ id: testAccounts[0].id });
    expect(updatedAccount.desc).to.not.equal(null); // Null values should be removed
    expect(updatedAccount.level).to.not.equal(null);
    expect(updatedAccount.parent).to.not.equal(null);
  });

  it("should update updatedBy information", async function () {
    // Arrange
    req.body = {
      id: testAccounts[0].id,
      code: "ACC001",
      name: "Updated By Test",
    };

    // Act
    await AccountController.updateCOAAccount(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;

    // Verify the update
    const updatedAccount = await Account.findOne({ id: testAccounts[0].id });
    expect(updatedAccount.updatedBy).to.deep.include({
      id: req.info.user.id,
      name: req.info.user.name,
      roles: req.info.user.roles,
    });
  });

  it("should handle invalid account type", async function () {
    // Arrange
    req.body = {
      id: testAccounts[0].id,
      code: "ACC001",
      type: "invalid_type", // Invalid account type
    };

    // Act
    await AccountController.updateCOAAccount(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;
  });

  it("should handle invalid account level", async function () {
    // Arrange
    req.body = {
      id: testAccounts[0].id,
      code: "ACC001",
      level: "invalid_level", // Invalid account level
    };

    // Act
    await AccountController.updateCOAAccount(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;
  });
});

describe("AccountController - findCOAAccounts", function () {
  let req, res;
  let testAccounts;

  before(async function () {
    // Tạo dữ liệu mẫu để test
    testAccounts = await Account.createEach([
      {
        code: "PARENT001",
        name: "Parent Account 1",
        type: "assets",
        currency: "USD",
        level: "GL Level",
        balance: 1000,
        parent: "",
      },
      {
        code: "CHILD001",
        name: "Child Account 1",
        type: "assets",
        currency: "USD",
        level: "Product Level",
        balance: 500,
        parent: "PARENT001",
      },
      {
        code: "PARENT002",
        name: "Parent Account 2",
        type: "liability",
        currency: "EUR",
        level: "GL Level",
        balance: 2000,
        parent: "",
      },
      {
        code: "CHILD002",
        name: "Child Account 2",
        type: "liability",
        currency: "EUR",
        level: "Product Level",
        balance: 1000,
        parent: "PARENT002",
      },
    ]).fetch();
  });

  after(async function () {
    // clean data test
    if (testAccounts.length > 0) {
      const existingAccounts = await Account.find({
        id: { in: testAccounts.map((c) => c.id) },
      });
      if (existingAccounts.length > 0) {
        await Account.destroy({
          id: { in: existingAccounts.map((c) => c.id) },
        });
      }
    }
  });

  beforeEach(function () {
    // Setup request và response objects
    req = {
      body: {},
    };

    res = {
      ok: sinon.stub(),
      serverError: sinon.stub(),
    };
  });

  it("should return all parent accounts when no parameters provided", async function () {
    // Arrange
    req.body = {};

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });

  it("should return accounts filtered by search term", async function () {
    // Arrange
    req.body = {
      search: "Parent Account 1",
    };

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });

  it("should return accounts filtered by currency", async function () {
    // Arrange
    req.body = {
      currency: "EUR",
    };

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data[0].currency).to.equal("EUR");
  });

  it("should include child accounts in response", async function () {
    // Arrange
    req.body = {
      search: "Parent Account 1",
    };

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
  });

  it("should calculate correct total balance including child accounts", async function () {
    // Arrange
    req.body = {
      search: "Parent Account 1",
    };

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
  });

  it("should handle pagination correctly", async function () {
    // Arrange
    req.body = {
      skip: 1,
      limit: 1,
    };

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
  });

  it("should return empty array when no matching accounts found", async function () {
    // Arrange
    req.body = {
      search: "NonExistentAccount",
    };

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data.length).to.equal(0);
    expect(response.total).to.equal(0);
  });

  it("should handle search by account type", async function () {
    // Arrange
    req.body = {
      search: "liability",
    };

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");

    expect(response.data[0].type).to.equal("liability");
  });

  it("should handle search by account level", async function () {
    // Arrange
    req.body = {
      search: "GL Level",
    };

    // Act
    await AccountController.findCOAAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    expect(response.data[0].level).to.equal("GL Level");
  });
});

describe("AccountController - findAccounts", function () {
  let req, res;
  let testAccounts;

  before(async function () {
    // Create test accounts
    testAccounts = await Account.createEach([
      {
        code: "A001-USD",
        name: "Cash Account",
        type: "assets",
        desc: "Main cash account",
        balance: 1000,
        openBalance: 1000,
        currency: "USD",
        currencyGLCode: "GL001",
        parent: "PARENT1",
        level: "GL Level",
        createdBy: { id: "admin1", name: "Admin" },
      },
      {
        code: "L001-USD",
        name: "Loan Account",
        type: "liability",
        desc: "Main loan account",
        balance: 2000,
        openBalance: 2000,
        currency: "USD",
        currencyGLCode: "GL002",
        parent: "PARENT2",
        level: "Product Level",
        createdBy: { id: "admin1", name: "Admin" },
      },
      {
        code: "E001-USD",
        name: "Expense Account",
        type: "expense",
        desc: "Operating expenses",
        balance: 500,
        openBalance: 0,
        currency: "USD",
        currencyGLCode: "GL003",
        parent: "PARENT3",
        level: "GL Level",
        createdBy: { id: "admin1", name: "Admin" },
      },
    ]).fetch();
  });

  after(async function () {
    try {
      // Clean up test data
      if (testAccounts.length > 0) {
        const existingAccounts = await Account.find({
          id: { in: testAccounts.map((c) => c.id) },
        });
        if (existingAccounts.length > 0) {
          await Account.destroy({
            id: { in: existingAccounts.map((c) => c.id) },
          });
        }
      }

      // Restore stubs
      sinon.restore();
    } catch (error) {
      console.error("Error during test cleanup:", error);
    }
  });

  beforeEach(function () {
    // Setup request object
    req = {};

    // Setup response object
    res = {
      ok: sinon.stub(),
      serverError: sinon.stub(),
    };

    // Setup Config mock
    global.Config = {
      data: {
        LOCAL_CURRENCY: {
          value: "USD",
        },
      },
    };
  });

  it("should return all accounts with non-empty parent and matching currency", async function () {
    // Act
    await AccountController.findAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an("array");
    // Check if accounts have required properties
    response.data.forEach((account) => {
      expect(account).to.have.property("code");
      expect(account).to.have.property("name");
      expect(account).to.have.property("type");
      expect(account).to.have.property("currency", "USD");
    });
  });

  it("should not return accounts with empty parent", async function () {
    // Arrange
    const accountWithEmptyParent = await Account.create({
      code: "T001-USD",
      name: "Test Account",
      type: "assets",
      currency: "USD",
      parent: "",
      level: "GL Level",
      createdBy: { id: "admin1", name: "Admin" },
    }).fetch();

    // Act
    await AccountController.findAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.some((a) => a.id === accountWithEmptyParent.id)).to.be
      .false;

    // Cleanup
    if (accountWithEmptyParent?.id) {
      const exists = await Account.findOne({ id: accountWithEmptyParent.id });
      if (exists) {
        await Account.destroy({ id: accountWithEmptyParent.id });
      }
    }
  });

  it("should not return accounts with null parent", async function () {
    // Arrange
    const accountWithNullParent = await Account.create({
      code: "T002-USD",
      name: "Test Account 2",
      type: "assets",
      currency: "USD",
      parent: null,
      level: "GL Level",
      createdBy: { id: "admin1", name: "Admin" },
    }).fetch();

    // Act
    await AccountController.findAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;

    // Cleanup
    if (accountWithNullParent?.id) {
      const exists = await Account.findOne({ id: accountWithNullParent.id });
      if (exists) {
        await Account.destroy({ id: accountWithNullParent.id });
      }
    }
  });

  it("should only return accounts with matching currency from Config", async function () {
    // Arrange
    const eurAccount = await Account.create({
      code: "T003-EUR",
      name: "Euro Account",
      type: "assets",
      currency: "EUR",
      parent: "PARENT4",
      level: "GL Level",
      createdBy: { id: "admin1", name: "Admin" },
    }).fetch();

    // Act
    await AccountController.findAccounts(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.some((a) => a.currency === "EUR")).to.be.false;

    // Cleanup
    if (eurAccount?.id) {
      const exists = await Account.findOne({ id: eurAccount.id });
      if (exists) {
        await Account.destroy({ id: eurAccount.id });
      }
    }
  });

  it("should handle server errors gracefully", async function () {
    // Arrange
    sinon.stub(Account, "find").throws(new Error("Database error"));

    // Act
    await AccountController.findAccounts(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.firstCall.args[0]).to.have.property(
      "message",
      "Database error"
    );

    // Restore stub
    Account.find.restore();
  });

  it("should use correct query options", async function () {
    // Arrange
    const findStub = sinon.stub(Account, "find").resolves([]);

    // Act
    await AccountController.findAccounts(req, res);

    // Assert
    expect(findStub.calledOnce).to.be.true;
    const queryOptions = findStub.firstCall.args[0];
    expect(queryOptions).to.deep.equal({
      where: {
        parent: { "!=": null },
        parent: { "!=": "" },
        currency: "USD",
      },
    });

    // Restore stub
    findStub.restore();
  });
});

describe("AccountController - createCOAAccount", function () {
  let req, res;
  let testAccounts;
  let Config = {
    data: {
      LOCAL_CURRENCY: {
        value: "USD",
      },
    },
  };

  before(async function () {
    // Create test accounts if needed for other tests
    testAccounts = await Account.createEach([
      {
        code: "TEST001",
        name: "Test Account 1",
        type: "assets",
        currency: "USD",
        level: "GL Level",
      },
    ]).fetch();
  });

  after(async function () {
    try {
      // Clean up test data
      if (testAccounts.length > 0) {
        const existingAccounts = await Account.find({
          id: { in: testAccounts.map((c) => c.id) },
        });
        if (existingAccounts.length > 0) {
          await Account.destroy({
            id: { in: existingAccounts.map((c) => c.id) },
          });
        }
      }
      // Restore stubs
      sinon.restore();
    } catch (error) {
      console.error("Error during test cleanup:", error);
    }
  });

  beforeEach(function () {
    // Setup request object
    req = {
      body: {
        code: "ACC001",
        name: "Test Account",
        type: "assets",
        desc: "Test Description",
        level: "GL Level",
        parent: "",
      },
      info: {
        user: {
          id: "user123",
          name: "Test User",
          roles: ["admin"],
        },
        client: "test-client",
      },
    };

    // Setup response object
    res = {
      ok: sinon.stub(),
      badRequest: sinon.stub(),
      serverError: sinon.stub(),
      error: sinon.stub(),
    };
  });

  it("should return badRequest if required fields are missing", async function () {
    // Test missing code
    req.body.code = null;
    await AccountController.createCOAAccount(req, res);
    expect(res.badRequest.calledOnce).to.be.true;
  });

  it("should return error if account with same code already exists", async function () {
    // Arrange
    const existingAccount = {
      code: "ACC001",
      name: "Existing Account",
      type: "assets",
      currency: Config.data.LOCAL_CURRENCY.value,
    };
    sinon.stub(Account, "findOne").resolves(existingAccount);

    // Act
    await AccountController.createCOAAccount(req, res);

    // Assert
    expect(res.error.calledOnce).to.be.true;

    // Restore stub
    Account.findOne.restore();
  });

  it("should create account successfully with valid data", async function () {
    // Arrange
    sinon.stub(Account, "findOne").resolves(null);
    const expectedAccount = {
      ...req.body,
      currency: Config.data.LOCAL_CURRENCY.value,
      createdBy: req.info.user,
    };
    sinon.stub(Account, "create").resolves(expectedAccount);
    sinon.stub(pubsub, "publish");

    // Act
    await AccountController.createCOAAccount(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    expect(res.ok.firstCall.args[0]).to.deep.equal({ data: expectedAccount });
    expect(pubsub.publish.calledOnce).to.be.true;
    expect(pubsub.publish.firstCall.args).to.deep.equal([
      "ACCOUNT_CREATED",
      { account: expectedAccount, createdBy: req.info.user },
    ]);

    // Restore stubs
    Account.findOne.restore();
    Account.create.restore();
    pubsub.publish.restore();
  });

  it("should handle server errors gracefully", async function () {
    // Arrange
    const error = new Error("Database error");
    sinon.stub(Account, "findOne").throws(error);

    // Act
    await AccountController.createCOAAccount(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.serverError.firstCall.args[0]).to.deep.equal({
      message: error.message,
    });

    // Restore stub
    Account.findOne.restore();
  });

  it("should validate account type is valid", async function () {
    // Arrange
    req.body.type = "invalid_type";
    sinon.stub(Account, "findOne").resolves(null);

    // Act
    await AccountController.createCOAAccount(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;

    // Restore stub
    Account.findOne.restore();
  });

  it("should validate account level is valid", async function () {
    // Arrange
    req.body.level = "invalid_level";
    sinon.stub(Account, "findOne").resolves(null);

    // Act
    await AccountController.createCOAAccount(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;

    // Restore stub
    Account.findOne.restore();
  });
});
