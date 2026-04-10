const chai = require("chai");
const sinon = require("sinon");
const CurrencyController = require("../../../../api/controllers/CurrencyController");

const expect = chai.expect;

describe("CurrencyController", function () {
  describe("CurrencyController Test Create Update Delete", function () {
    let req, res, createdCurrency;

    beforeEach(() => {
      req = {
        body: {
          code: "DEV",
          name: "DEV",
          glCode: "DEV-123",
          exRate: 1.0,
        },
        info: {
          user: { id: "user1", name: "Admin", roles: ["admin"] },
          client: { code: "VN" },
        },
      };

      res = {
        badRequest: sinon.stub(),
        error: sinon.stub(),
        ok: sinon.stub().callsFake((data) => {
          createdCurrency = data; 
        }),
        serverError: sinon.stub(),
      };
    });

    after(async () => {
      if (createdCurrency && createdCurrency.data) {
        const exists = await Currency.findOne({ id: createdCurrency.data.id });
        if (exists) {
          await Currency.destroy({ id: createdCurrency.data.id });
        }
      }
    });

    it("should create a new currency successfully", async function () {
      await CurrencyController.createCurrency(req, res);

      sinon.assert.calledOnce(res.ok);
      expect(createdCurrency.data).to.have.property("id");

      const currencyInDb = await Currency.findOne({
        id: createdCurrency.data.id,
      });
      expect(currencyInDb).to.not.be.undefined;
    });

    it("should update currency successfully", async function () {
      req.body = {
        cid: createdCurrency.data.id,
        code: "DEV",
        name: "Updated US Dollar",
        glCode: "1001",
        exRate: 1.2,
      };

      res.ok = sinon.stub();

      await CurrencyController.updateCurrency(req, res);
      const updatedCurrency = await Currency.findOne({
        id: createdCurrency.data.id,
      });

      expect(updatedCurrency.name).to.equal("Updated US Dollar");
      expect(updatedCurrency.glCode).to.equal("1001");
      expect(updatedCurrency.exRate).to.equal(1.2);
    });

    it("should lock currency successfully", async function () {
      req.body = {
        cid: createdCurrency.data.id,
        code: "DEV",
      };

      res.ok = sinon.stub();

      await CurrencyController.lockCurrency(req, res);
      const lockedCurrency = await Currency.findOne({
        id: createdCurrency.data.id,
      });

      expect(lockedCurrency.status).to.equal(constant.STATUS_INT.INACTIVE);
      expect(lockedCurrency.lockedBy).to.have.property("id", req.info.user.id);
      expect(lockedCurrency.lockedBy).to.have.property(
        "name",
        req.info.user.name
      );
      expect(lockedCurrency.lockedBy)
        .to.have.property("roles")
        .that.includes("admin");
    });

    it("should activate currency successfully", async function () {
      req.body = {
        cid: createdCurrency.data.id,
        code: "DEV",
      };

      res.ok = sinon.stub();

      await CurrencyController.activeCurrency(req, res);
      const activatedCurrency = await Currency.findOne({
        id: createdCurrency.data.id,
      });

      expect(activatedCurrency.status).to.equal(constant.STATUS_INT.ACTIVE);
      expect(activatedCurrency.activatedBy).to.have.property(
        "id",
        req.info.user.id
      );
      expect(activatedCurrency.activatedBy).to.have.property(
        "name",
        req.info.user.name
      );
      expect(activatedCurrency.activatedBy)
        .to.have.property("roles")
        .that.includes("admin");
    });

    it("should set a currency as default successfully", async function () {
      req.body = {
        curId: createdCurrency.data.id,
      };

      res.ok = sinon.stub();

      await CurrencyController.addCurrencyDefault(req, res);
      const defaultCurrency = await Currency.findOne({
        id: createdCurrency.data.id,
      });

      expect(defaultCurrency.isDefault).to.be.true;
    });

    it("should delete currency successfully", async function () {
      req.body = { cid: createdCurrency.data.id };
      res.ok = sinon.stub();
      await Currency.update(
        { id: createdCurrency.data.id },
        {
          isDefault: false,
        }
      );
      await CurrencyController.deleteCurrency(req, res);
      const deletedCurrency = await Currency.findOne({
        id: createdCurrency.data.id,
      });
      expect(deletedCurrency).to.be.undefined;
    });
  });

  describe("listCurrency", function () {
    let req, res, findStub;

    beforeEach(() => {
      req = {};

      res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    afterEach(() => {
      if (findStub) findStub.restore();
    });

    it("should return a list of currencies successfully", async function () {
      const mockCurrencies = [
        { id: "1", code: "USD", name: "US Dollar" },
        { id: "2", code: "EUR", name: "Euro" },
      ];

      findStub = sinon.stub(Currency, "find").resolves(mockCurrencies);

      await CurrencyController.listCurrency(req, res);

      sinon.assert.calledOnce(findStub);
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: mockCurrencies });
    });

    it("should handle errors when fetching currencies", async function () {
      const mockError = new Error("Database error");
      findStub = sinon.stub(Currency, "find").rejects(mockError);

      await CurrencyController.listCurrency(req, res);

      sinon.assert.calledOnce(findStub);
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.calledWith(res.serverError, { message: "Database error" });
    });
  });

  describe("listDefault", function () {
    let req, res, findOneStub;

    beforeEach(() => {
      req = {};

      res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    afterEach(() => {
      if (findOneStub) findOneStub.restore();
    });

    it("should return the default currency successfully", async function () {
      const mockCurrency = {
        id: "1",
        code: "USD",
        name: "US Dollar",
        isDefault: true,
      };

      findOneStub = sinon.stub(Currency, "findOne").resolves(mockCurrency);

      await CurrencyController.listDefault(req, res);

      sinon.assert.calledOnce(findOneStub);
      sinon.assert.calledWith(findOneStub, { isDefault: true });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: mockCurrency });
    });

    it("should return null if no default currency is found", async function () {
      findOneStub = sinon.stub(Currency, "findOne").resolves(null);

      await CurrencyController.listDefault(req, res);

      sinon.assert.calledOnce(findOneStub);
      sinon.assert.calledWith(findOneStub, { isDefault: true });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: null });
    });

    it("should handle errors when fetching the default currency", async function () {
      const mockError = new Error("Database error");
      findOneStub = sinon.stub(Currency, "findOne").rejects(mockError);

      await CurrencyController.listDefault(req, res);

      sinon.assert.calledOnce(findOneStub);
      sinon.assert.calledWith(findOneStub, { isDefault: true });
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.calledWith(res.serverError, { message: "Database error" });
    });
  });

  describe("CurrencyController Active Currency List", function () {
    let req, res, findStub;

    beforeEach(() => {
      req = {};

      res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    afterEach(() => {
      if (findStub) findStub.restore();
    });

    describe("getListCurrencyActive", function () {
      it("should return a list of active currencies successfully", async function () {
        const mockCurrencies = [
          { id: "1", code: "USD", name: "US Dollar" },
          { id: "2", code: "EUR", name: "Euro" },
        ];

        findStub = sinon.stub(Currency, "find").resolves(mockCurrencies);

        await CurrencyController.getListCurrencyActive(req, res);

        sinon.assert.calledOnce(findStub);
        sinon.assert.calledWith(findStub, {
          where: { status: constant.STATUS_INT.ACTIVE },
          select: ["id", "code", "name"],
        });
        sinon.assert.calledOnce(res.ok);
        sinon.assert.calledWith(res.ok, { data: mockCurrencies });
      });

      it("should return an empty list if no active currencies exist", async function () {
        findStub = sinon.stub(Currency, "find").resolves([]);

        await CurrencyController.getListCurrencyActive(req, res);

        sinon.assert.calledOnce(findStub);
        sinon.assert.calledWith(findStub, {
          where: { status: constant.STATUS_INT.ACTIVE },
          select: ["id", "code", "name"],
        });
        sinon.assert.calledOnce(res.ok);
        sinon.assert.calledWith(res.ok, { data: [] });
      });

      it("should handle errors when fetching active currencies", async function () {
        const mockError = new Error("Database error");
        findStub = sinon.stub(Currency, "find").rejects(mockError);

        await CurrencyController.getListCurrencyActive(req, res);

        sinon.assert.calledOnce(findStub);
        sinon.assert.calledWith(findStub, {
          where: { status: constant.STATUS_INT.ACTIVE },
          select: ["id", "code", "name"],
        });
      });
    });

    describe("listCurrencyActive", function () {
      it("should return a list of active currencies successfully", async function () {
        const mockCurrencies = [
          { id: "1", code: "USD", name: "US Dollar", status: 1 },
          { id: "2", code: "EUR", name: "Euro", status: 1 },
        ];

        findStub = sinon.stub(Currency, "find").resolves(mockCurrencies);

        await CurrencyController.listCurrencyActive(req, res);

        sinon.assert.calledOnce(findStub);
        sinon.assert.calledWith(findStub, { status: 1 });
        sinon.assert.calledOnce(res.ok);
        sinon.assert.calledWith(res.ok, { data: mockCurrencies });
      });

      it("should return an empty list if no active currencies exist", async function () {
        findStub = sinon.stub(Currency, "find").resolves([]);

        await CurrencyController.listCurrencyActive(req, res);

        sinon.assert.calledOnce(findStub);
        sinon.assert.calledWith(findStub, { status: 1 });
        sinon.assert.calledOnce(res.ok);
        sinon.assert.calledWith(res.ok, { data: [] });
      });

      it("should handle errors when fetching active currencies", async function () {
        const mockError = new Error("Database error");
        findStub = sinon.stub(Currency, "find").rejects(mockError);

        await CurrencyController.listCurrencyActive(req, res);

        sinon.assert.calledOnce(findStub);
        sinon.assert.calledWith(findStub, { status: 1 });
        sinon.assert.calledOnce(res.serverError);
        sinon.assert.calledWith(res.serverError, { message: "Database error" });
      });
    });
  });
});
