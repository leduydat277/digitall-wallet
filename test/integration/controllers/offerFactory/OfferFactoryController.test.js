const chai = require("chai");
const sinon = require("sinon");
const OfferFactoryController = require("../../../../api/controllers/OfferFactoryController");

const expect = chai.expect;

describe("OfferFactoryController", function () {
  afterEach(() => sinon.restore());

  describe("fnPromisSecondPocket", function () {
    // it("should return the correct secondary pocket configuration", async function () {
    //   const secondaryPockets = [
    //     { currency: "currency1", min: 10, max: 100 },
    //     { currency: "currency2", min: 20, max: 200 },
    //   ];

    //   const currencyFindOneStub = sinon.stub(Currency, "findOne");
    //   currencyFindOneStub
    //     .withArgs({ id: "currency1" })
    //     .resolves({ code: "USD" });
    //   currencyFindOneStub
    //     .withArgs({ id: "currency2" })
    //     .resolves({ code: "EUR" });

    //   const result = await OfferFactoryController.fnPromisSecondPocket(
    //     secondaryPockets
    //   );

    //   expect(result).to.deep.equal([
    //     { USD: { min: 10, max: 100 } },
    //     { EUR: { min: 20, max: 200 } },
    //   ]);
    // });

    it("should return an empty array if no secondary pockets are provided", async function () {
      const result = await OfferFactoryController.fnPromisSecondPocket([]);
      expect(result).to.deep.equal([]);
    });
  });

  describe("createOffer", function () {
    let req, res;

    beforeEach(() => {
      req = {
        body: {
          offerFactory: {
            name: "Test Offer",
            role: "testRole",
            primPocket: { min: 0, max: 1000 },
            secondaryPocketConfig: [
              { currency: "currency1", min: 10, max: 100 },
              { currency: "currency2", min: 20, max: 200 },
            ],
            services: [{ id: "service1" }],
            maxNumCard: 2,
            maxNumBankAccount: 3,
          },
          note: "Test note",
        },
        info: {
          user: { id: "user1", name: "User One", roles: ["admin"] },
          client: { code: "client1" },
        },
        headers: {},
        connection: {},
      };

      res = {
        ok: sinon.stub(),
        invalidParams: sinon.stub(),
        error: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    it("should create an offer successfully", async function () {
      sinon
        .stub(OfferFactoryController, "fnPromisSecondPocket")
        .resolves([
          { USD: { min: 10, max: 100 } },
          { EUR: { min: 20, max: 200 } },
        ]);
      const createCodeStub = sinon
        .stub(common, "createCode")
        .returns("offerfactory123");
      const findStub = sinon.stub(OfferFactory, "find").resolves([]);
      const createStub = sinon
        .stub(OfferFactory, "create")
        .resolves({ id: "offer1" });
      const createEachStub = sinon.stub(ServiceConfig, "createEach").resolves();
      const createVersionStub = sinon.stub(Version, "create").resolves();

      const result = await OfferFactoryController.createOffer(req, res);

      // sinon.assert.calledOnce(fnPromisSecondPocketStub);
      sinon.assert.calledTwice(createCodeStub);
      sinon.assert.calledTwice(findStub);
      sinon.assert.calledOnce(createStub);
      sinon.assert.calledOnce(createEachStub);
      sinon.assert.calledOnce(createVersionStub);
      sinon.assert.calledOnce(res.ok);
    });

    it("should return invalidParams if offerFactory or note is missing", async function () {
      req.body = {};

      await OfferFactoryController.createOffer(req, res);

      sinon.assert.calledOnce(res.invalidParams);
    });

    it("should return serverError if an exception occurs", async function () {
      const fnPromisSecondPocketStub = sinon
        .stub(OfferFactoryController, "fnPromisSecondPocket")
        .throws(new Error("Test error"));

      await OfferFactoryController.createOffer(req, res);

      sinon.assert.calledOnce(fnPromisSecondPocketStub);
      sinon.assert.calledOnce(res.serverError);
    });
  });

  describe("getOfferFactory", function () {
    it("should return the list of offers based on the provided filters", async function () {
      const req = {
        body: {
          role: "admin",
          status: 1,
          level: 2,
          isDeleted: false,
          mode: "update",
          offerId: "offer1",
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const offers = [
        { id: "offer1", name: "Offer 1", level: 2, role: "admin" },
        { id: "offer2", name: "Offer 2", level: 2, role: "admin" },
      ];

      sinon.stub(OfferFactory, "find").resolves(offers);

      await OfferFactoryController.getOfferFactory(req, res);

      sinon.assert.calledOnce(OfferFactory.find);
      sinon.assert.calledWith(OfferFactory.find, {
        select: ["id", "name", "level", "role"],
        where: {
          isDeleted: false,
          role: "admin",
          status: 1,
          level: 2,
          id: { "!=": "offer1" },
        },
      });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: offers });

      OfferFactory.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          role: "admin",
          status: 1,
          level: 2,
          isDeleted: false,
          mode: "update",
          offerId: "offer1",
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(OfferFactory, "find").throws(new Error("Test error"));

      await OfferFactoryController.getOfferFactory(req, res);

      sinon.assert.calledOnce(OfferFactory.find);
      sinon.assert.calledOnce(res.serverError);

      OfferFactory.find.restore();
    });
  });

  describe("findOffers", function () {
    it("should return offers with services and serviceConfigs", async function () {
      const req = {
        body: {
          name: "Test Offer",
          role: "admin",
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const offers = [
        {
          id: "offer1",
          name: "Test Offer 1",
          services: ["service1", "service2"],
        },
        { id: "offer2", name: "Test Offer 2", services: ["service3"] },
      ];
      const services = [
        { id: "service1", name: "Service 1" },
        { id: "service2", name: "Service 2" },
        { id: "service3", name: "Service 3" },
      ];
      const serviceConfigs = [
        { offer: "offer1", service: "service1", config: "config1" },
        { offer: "offer1", service: "service2", config: "config2" },
        { offer: "offer2", service: "service3", config: "config3" },
      ];

      sinon.stub(OfferFactory, "find").resolves(offers);
      sinon.stub(Service, "find").resolves(services);
      sinon.stub(ServiceConfig, "find").resolves(serviceConfigs);

      await OfferFactoryController.findOffers(req, res);

      sinon.assert.calledOnce(OfferFactory.find);
      sinon.assert.calledOnce(Service.find);
      sinon.assert.calledOnce(ServiceConfig.find);
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, {
        data: [
          {
            id: "offer1",
            name: "Test Offer 1",
            services: [
              {
                id: "service1",
                name: "Service 1",
                config: {
                  offer: "offer1",
                  service: "service1",
                  config: "config1",
                },
              },
              {
                id: "service2",
                name: "Service 2",
                config: {
                  offer: "offer1",
                  service: "service2",
                  config: "config2",
                },
              },
            ],
          },
          {
            id: "offer2",
            name: "Test Offer 2",
            services: [
              {
                id: "service3",
                name: "Service 3",
                config: {
                  offer: "offer2",
                  service: "service3",
                  config: "config3",
                },
              },
            ],
          },
        ],
      });

      OfferFactory.find.restore();
      Service.find.restore();
      ServiceConfig.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          name: "Test Offer",
          role: "admin",
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(OfferFactory, "find").throws(new Error("Test error"));

      await OfferFactoryController.findOffers(req, res);

      sinon.assert.calledOnce(OfferFactory.find);
      sinon.assert.calledOnce(res.serverError);

      OfferFactory.find.restore();
    });
  });

  describe("listingOffers", function () {
    it("should return offers based on name and role", async function () {
      const req = {
        body: {
          name: "Test Offer",
          role: "admin",
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const offers = [
        { id: "offer1", name: "Test Offer 1", role: "admin" },
        { id: "offer2", name: "Test Offer 2", role: "admin" },
      ];

      sinon.stub(OfferFactory, "find").resolves(offers);

      await OfferFactoryController.listingOffers(req, res);

      sinon.assert.calledOnce(OfferFactory.find);
      sinon.assert.calledWith(OfferFactory.find, {
        name: "Test Offer",
        role: "admin",
      });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: offers });

      OfferFactory.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          name: "Test Offer",
          role: "admin",
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(OfferFactory, "find").throws(new Error("Test error"));

      await OfferFactoryController.listingOffers(req, res);

      sinon.assert.calledOnce(OfferFactory.find);
      sinon.assert.calledOnce(res.serverError);

      OfferFactory.find.restore();
    });
  });

  describe("fnConfigDetail", function () {
    // it("should return serviceConfigs with added fees, discounts, and taxes", async function () {
    //   const serviceConfigs = [
    //     { fees: ["fee1"], discounts: ["discount1"], taxes: ["tax1"] },
    //     { fees: ["fee2"], discounts: ["discount2"], taxes: ["tax2"] },
    //   ];

    //   const fees = [
    //     { id: "fee1", code: "FEE1", name: "Fee 1", desc: "Description 1" },
    //     { id: "fee2", code: "FEE2", name: "Fee 2", desc: "Description 2" },
    //   ];

    //   const discounts = [
    //     {
    //       id: "discount1",
    //       code: "DISCOUNT1",
    //       name: "Discount 1",
    //       desc: "Description 1",
    //     },
    //     {
    //       id: "discount2",
    //       code: "DISCOUNT2",
    //       name: "Discount 2",
    //       desc: "Description 2",
    //     },
    //   ];

    //   const taxes = [
    //     { id: "tax1", code: "TAX1", name: "Tax 1", desc: "Description 1" },
    //     { id: "tax2", code: "TAX2", name: "Tax 2", desc: "Description 2" },
    //   ];

    //   sinon.stub(Fee, "find").resolves(fees);
    //   sinon.stub(Discount, "find").resolves(discounts);
    //   sinon.stub(Tax, "find").resolves(taxes);

    //   const result = await OfferFactoryController.fnConfigDetail(
    //     serviceConfigs
    //   );

    //   expect(result).to.deep.equal([
    //     {
    //       fees: ["fee1"],
    //       discounts: ["discount1"],
    //       taxes: ["tax1"],
    //       addedFees: [fees[0]],
    //       addedDiscounts: [discounts[0]],
    //       addedTaxes: [taxes[0]],
    //     },
    //     {
    //       fees: ["fee2"],
    //       discounts: ["discount2"],
    //       taxes: ["tax2"],
    //       addedFees: [fees[1]],
    //       addedDiscounts: [discounts[1]],
    //       addedTaxes: [taxes[1]],
    //     },
    //   ]);

    //   Fee.find.restore();
    //   Discount.find.restore();
    //   Tax.find.restore();
    // });

    it("should return serverError if an exception occurs", async function () {
      const serviceConfigs = [
        { fees: ["fee1"], discounts: ["discount1"], taxes: ["tax1"] },
      ];

      sinon.stub(Fee, "find").throws(new Error("Test error"));

      const result = await OfferFactoryController.fnConfigDetail(
        serviceConfigs
      );

      expect(result).to.be.false;
    });
  });

  describe("distributionOptions", function () {
    it("should return a list of distributions with status 1", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const distributions = [
        {
          id: "dist1",
          code: "DIST1",
          name: "Distribution 1",
          feeTarget: "fee1",
        },
        {
          id: "dist2",
          code: "DIST2",
          name: "Distribution 2",
          feeTarget: "fee2",
        },
      ];

      sinon.stub(Distribution, "find").returns({
        select: sinon.stub().resolves(distributions),
      });

      await OfferFactoryController.distributionOptions(req, res);

      sinon.assert.calledOnce(Distribution.find);
      sinon.assert.calledWith(Distribution.find, { status: 1 });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: distributions });

      Distribution.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(Distribution, "find").throws(new Error("Test error"));

      await OfferFactoryController.distributionOptions(req, res);

      sinon.assert.calledOnce(Distribution.find);
      sinon.assert.calledOnce(res.serverError);

      Distribution.find.restore();
    });
  });

  describe("offerServices", function () {
    it("should return a list of services with status 1", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const services = [
        { id: "service1", code: "SERVICE1", name: "Service 1", status: 1 },
        { id: "service2", code: "SERVICE2", name: "Service 2", status: 1 },
      ];

      sinon.stub(Service, "count").resolves(2);
      sinon.stub(Service, "find").returns({
        select: sinon.stub().returns({
          skip: sinon.stub().returns({
            limit: sinon.stub().resolves(services),
          }),
        }),
      });

      await OfferFactoryController.offerServices(req, res);

      sinon.assert.calledOnce(Service.count);
      sinon.assert.calledOnce(Service.find);
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, {
        data: services,
        count: 2,
      });

      Service.count.restore();
      Service.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(Service, "count").throws(new Error("Test error"));

      await OfferFactoryController.offerServices(req, res);

      sinon.assert.calledOnce(Service.count);
      sinon.assert.calledOnce(res.serverError);

      Service.count.restore();
    });
  });

  describe("offerCurrency", function () {
    it("should return a list of currencies with status 1", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const currencies = [
        { id: "currency1", code: "USD", name: "US Dollar", status: 1 },
        { id: "currency2", code: "EUR", name: "Euro", status: 1 },
      ];

      sinon.stub(Currency, "find").returns({
        skip: sinon.stub().returns({
          limit: sinon.stub().returns({
            select: sinon.stub().resolves(currencies),
          }),
        }),
      });

      await OfferFactoryController.offerCurrency(req, res);

      sinon.assert.calledOnce(Currency.find);
      sinon.assert.calledWith(Currency.find, { status: 1 });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: currencies });

      Currency.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(Currency, "find").throws(new Error("Test error"));

      await OfferFactoryController.offerCurrency(req, res);

      sinon.assert.calledOnce(Currency.find);
      sinon.assert.calledOnce(res.serverError);

      Currency.find.restore();
    });
  });

  describe("offerFees", function () {
    it("should return a list of fees with status 1", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const fees = [
        { id: "fee1", code: "FEE1", name: "Fee 1", status: 1 },
        { id: "fee2", code: "FEE2", name: "Fee 2", status: 1 },
      ];

      sinon.stub(Fee, "find").returns({
        select: sinon.stub().resolves(fees),
      });

      await OfferFactoryController.offerFees(req, res);

      sinon.assert.calledOnce(Fee.find);
      sinon.assert.calledWith(Fee.find, { status: 1 });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: fees });

      Fee.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(Fee, "find").throws(new Error("Test error"));

      await OfferFactoryController.offerFees(req, res);

      sinon.assert.calledOnce(Fee.find);
      sinon.assert.calledOnce(res.serverError);

      Fee.find.restore();
    });
  });

  describe("offerTaxs", function () {
    it("should return a list of taxes with status 1", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const taxes = [
        { id: "tax1", code: "TAX1", name: "Tax 1", status: 1 },
        { id: "tax2", code: "TAX2", name: "Tax 2", status: 1 },
      ];

      sinon.stub(Tax, "find").returns({
        select: sinon.stub().resolves(taxes),
      });

      await OfferFactoryController.offerTaxs(req, res);

      sinon.assert.calledOnce(Tax.find);
      sinon.assert.calledWith(Tax.find, { status: 1 });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: taxes });

      Tax.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          status: 1,
          skip: 0,
          limit: 10,
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(Tax, "find").throws(new Error("Test error"));

      await OfferFactoryController.offerTaxs(req, res);

      sinon.assert.calledOnce(Tax.find);
      sinon.assert.calledOnce(res.serverError);

      Tax.find.restore();
    });
  });

  describe("updateOffer", function () {
    let req, res;

    beforeEach(() => {
      req = {
        body: {
          offerFactory: {
            id: "offer1",
            name: "Updated Offer",
            role: "admin",
            primPocket: { min: 0, max: 1000 },
            secondaryPocketConfig: [
              { currency: "currency1", min: 10, max: 100 },
              { currency: "currency2", min: 20, max: 200 },
            ],
            services: [{ id: "service1" }],
            maxNumCard: 2,
            maxNumBankAccount: 3,
          },
          note: "Update note",
          serviceUpdate: [],
          action: "update",
          listServiceRemove: [],
        },
        info: {
          user: { id: "user1", name: "User One", roles: ["admin"] },
          client: { code: "client1" },
        },
        headers: {},
        connection: {},
      };

      res = {
        ok: sinon.stub(),
        invalidParams: sinon.stub(),
        notFound: sinon.stub(),
        error: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    it("should update an offer successfully", async function () {
      sinon
        .stub(OfferFactory, "findOne")
        .resolves({ id: "offer1", version: 1 });
      sinon.stub(OfferFactory, "find").resolves([]);
      sinon.stub(OfferFactory, "updateOne").resolves({ id: "offer1" });
      sinon.stub(ServiceConfig, "destroy").resolves();
      sinon.stub(ServiceConfig, "createEach").resolves();
      sinon.stub(Version, "create").resolves();
      sinon
        .stub(OfferFactoryController, "fnPromisSecondPocket")
        .resolves([
          { USD: { min: 10, max: 100 } },
          { EUR: { min: 20, max: 200 } },
        ]);

      await OfferFactoryController.updateOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(OfferFactory.updateOne);
      sinon.assert.calledOnce(Version.create);
      sinon.assert.calledOnce(res.ok);
    });

    it("should return invalidParams if offerFactory or note is missing", async function () {
      req.body = {};

      await OfferFactoryController.updateOffer(req, res);

      sinon.assert.calledOnce(res.invalidParams);
    });

    it("should return notFound if offer does not exist", async function () {
      sinon.stub(OfferFactory, "findOne").resolves(null);

      await OfferFactoryController.updateOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.notFound);
    });

    it("should return serverError if an exception occurs", async function () {
      sinon.stub(OfferFactory, "findOne").throws(new Error("Test error"));

      await OfferFactoryController.updateOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.serverError);
    });
  });

  describe("deleteOffer", function () {
    let req, res;

    beforeEach(() => {
      req = {
        body: {
          oid: "offer1",
          note: "Delete note",
        },
        info: {
          user: { id: "user1", name: "User One", roles: ["admin"] },
          client: { code: "client1" },
        },
        headers: {},
        connection: {},
      };

      res = {
        ok: sinon.stub(),
        badRequest: sinon.stub(),
        error: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    it("should delete an offer successfully", async function () {
      sinon
        .stub(OfferFactory, "findOne")
        .resolves({ id: "offer1", version: 1 });
      sinon.stub(OfferFactory, "updateOne").resolves({ id: "offer1" });
      sinon.stub(ServiceConfig, "destroy").resolves();
      sinon.stub(Version, "create").resolves();

      await OfferFactoryController.deleteOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(OfferFactory.updateOne);
      sinon.assert.calledOnce(ServiceConfig.destroy);
      sinon.assert.calledOnce(Version.create);
      sinon.assert.calledOnce(res.ok);
    });

    it("should return badRequest if oid or note is missing", async function () {
      req.body = {};

      await OfferFactoryController.deleteOffer(req, res);

      sinon.assert.calledOnce(res.badRequest);
    });

    it("should return error if offer does not exist", async function () {
      sinon.stub(OfferFactory, "findOne").resolves(null);

      await OfferFactoryController.deleteOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.error);
    });

    it("should return serverError if an exception occurs", async function () {
      sinon.stub(OfferFactory, "findOne").throws(new Error("Test error"));

      await OfferFactoryController.deleteOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.serverError);
    });
  });

  describe("activateOffer", function () {
    let req, res;

    beforeEach(() => {
      req = {
        body: {
          id: "offer1",
          note: "Activate note",
        },
        info: {
          user: { id: "user1", name: "User One", roles: ["admin"] },
          client: { code: "client1" },
        },
        headers: {},
        connection: {},
      };

      res = {
        ok: sinon.stub(),
        invalidParams: sinon.stub(),
        notFound: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    it("should activate an offer successfully", async function () {
      sinon
        .stub(OfferFactory, "findOne")
        .resolves({ id: "offer1", version: 1 });
      sinon.stub(OfferFactory, "updateOne").resolves({ id: "offer1" });
      sinon.stub(ServiceConfig, "find").resolves([]);
      sinon.stub(Version, "create").resolves();

      await OfferFactoryController.activateOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(OfferFactory.updateOne);
      sinon.assert.calledOnce(ServiceConfig.find);
      sinon.assert.calledOnce(Version.create);
      sinon.assert.calledOnce(res.ok);
    });

    it("should return invalidParams if id or note is missing", async function () {
      req.body = {};

      await OfferFactoryController.activateOffer(req, res);

      sinon.assert.calledOnce(res.invalidParams);
    });

    it("should return notFound if offer does not exist", async function () {
      sinon.stub(OfferFactory, "findOne").resolves(null);

      await OfferFactoryController.activateOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.notFound);
    });

    it("should return serverError if an exception occurs", async function () {
      sinon.stub(OfferFactory, "findOne").throws(new Error("Test error"));

      await OfferFactoryController.activateOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.serverError);
    });
  });

  describe("lockOffer", function () {
    let req, res;

    beforeEach(() => {
      req = {
        body: {
          id: "offer1",
          note: "Lock note",
        },
        info: {
          user: { id: "user1", name: "User One", roles: ["admin"] },
          client: { code: "client1" },
        },
        headers: {},
        connection: {},
      };

      res = {
        ok: sinon.stub(),
        invalidParams: sinon.stub(),
        notFound: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    it("should lock an offer successfully", async function () {
      sinon
        .stub(OfferFactory, "findOne")
        .resolves({ id: "offer1", version: 1 });
      sinon.stub(OfferFactory, "updateOne").resolves({ id: "offer1" });
      sinon.stub(ServiceConfig, "find").resolves([]);
      sinon.stub(Version, "create").resolves();

      await OfferFactoryController.lockOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(OfferFactory.updateOne);
      sinon.assert.calledOnce(ServiceConfig.find);
      sinon.assert.calledOnce(Version.create);
      sinon.assert.calledOnce(res.ok);
    });

    it("should return invalidParams if id or note is missing", async function () {
      req.body = {};

      await OfferFactoryController.lockOffer(req, res);

      sinon.assert.calledOnce(res.invalidParams);
    });

    it("should return notFound if offer does not exist", async function () {
      sinon.stub(OfferFactory, "findOne").resolves(null);

      await OfferFactoryController.lockOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.notFound);
    });

    it("should return serverError if an exception occurs", async function () {
      sinon.stub(OfferFactory, "findOne").throws(new Error("Test error"));

      await OfferFactoryController.lockOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.serverError);
    });
  });

  describe("findServicesByOffer", function () {
    let req, res;

    beforeEach(() => {
      req = {
        info: {
          user: { offer: "offer1" },
        },
      };

      res = {
        ok: sinon.stub(),
        error: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    it("should return a list of active services for the user's offer", async function () {
      const offer = { id: "offer1", services: ["service1", "service2"] };
      const services = [
        { code: "SERVICE1", name: "Service 1", desc: "Description 1" },
        { code: "SERVICE2", name: "Service 2", desc: "Description 2" },
      ];

      sinon.stub(OfferFactory, "findOne").resolves(offer);
      sinon.stub(Service, "find").resolves(services);

      await OfferFactoryController.findServicesByOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledWith(OfferFactory.findOne, { code: "offer1" });
      sinon.assert.calledOnce(Service.find);
      sinon.assert.calledWith(Service.find, {
        where: { id: offer.services, status: constant.STATUS_INT.ACTIVE },
        select: ["code", "name", "desc"],
      });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: services });

      OfferFactory.findOne.restore();
      Service.find.restore();
    });

    it("should return an error if the offer is not found", async function () {
      sinon.stub(OfferFactory, "findOne").resolves(null);

      await OfferFactoryController.findServicesByOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledWith(OfferFactory.findOne, { code: "offer1" });
      sinon.assert.calledOnce(res.error);

      OfferFactory.findOne.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      sinon.stub(OfferFactory, "findOne").throws(new Error("Test error"));

      await OfferFactoryController.findServicesByOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.serverError);

      OfferFactory.findOne.restore();
    });
  });

  describe("getListTempNotification", function () {
    it("should return a list of notifications based on category and action", async function () {
      const req = {
        body: {
          category: "transaction",
          action: "transaction",
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      const notifications = [
        {
          id: "notif1",
          code: "NOTIF1",
          desc: "Description 1",
          title: "Title 1",
          name: "Name 1",
        },
        {
          id: "notif2",
          code: "NOTIF2",
          desc: "Description 2",
          title: "Title 2",
          name: "Name 2",
        },
      ];

      sinon.stub(Notification, "find").resolves(notifications);

      await OfferFactoryController.getListTempNotification(req, res);

      sinon.assert.calledOnce(Notification.find);
      sinon.assert.calledWith(Notification.find, {
        where: { ctg: "transaction", action: "transaction" },
        select: ["id", "code", "desc", "title", "name"],
      });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: notifications });

      Notification.find.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      const req = {
        body: {
          category: "transaction",
          action: "transaction",
        },
      };
      const res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      sinon.stub(Notification, "find").throws(new Error("Test error"));

      await OfferFactoryController.getListTempNotification(req, res);

      sinon.assert.calledOnce(Notification.find);
      sinon.assert.calledOnce(res.serverError);

      Notification.find.restore();
    });
  });

  describe("offerDetail", function () {
    let req, res;

    beforeEach(() => {
      req = {
        body: {
          id: "offer1",
        },
        info: {
          user: { id: "user1", name: "User One", roles: ["admin"] },
          client: { code: "client1" },
        },
        headers: {},
        connection: {},
      };

      res = {
        ok: sinon.stub(),
        invalidParams: sinon.stub(),
        notFound: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    it("should return offer details successfully", async function () {
      const offer = {
        id: "offer1",
        code: "OFFER1",
        name: "Test Offer",
        role: "admin",
        level: 1,
        desc: "Test Description",
        status: 1,
        primPocketConfig: { USD: { min: 0, max: 1000 } },
        secondaryPocketConfig: { EUR: { min: 10, max: 200 } },
        maxNumCard: 2,
        maxNumBankAccount: 3,
        services: ["service1", "service2"],
        version: 1,
        isDeleted: false,
      };

      const services = [
        { id: "service1", name: "Service 1", code: "SERVICE1" },
        { id: "service2", name: "Service 2", code: "SERVICE2" },
      ];

      const serviceConfigs = [
        {
          service: "service1",
          serviceState: 1,
          fees: ["fee1"],
          discounts: ["discount1"],
          taxes: ["tax1"],
          addedFees: [
            { id: "fee1", code: "FEE1", name: "Fee 1", desc: "Description 1" },
          ],
          addedDiscounts: [
            {
              id: "discount1",
              code: "DISCOUNT1",
              name: "Discount 1",
              desc: "Description 1",
            },
          ],
          addedTaxes: [
            { id: "tax1", code: "TAX1", name: "Tax 1", desc: "Description 1" },
          ],
        },
        {
          service: "service2",
          serviceState: 1,
          fees: ["fee2"],
          discounts: ["discount2"],
          taxes: ["tax2"],
          addedFees: [
            { id: "fee2", code: "FEE2", name: "Fee 2", desc: "Description 2" },
          ],
          addedDiscounts: [
            {
              id: "discount2",
              code: "DISCOUNT2",
              name: "Discount 2",
              desc: "Description 2",
            },
          ],
          addedTaxes: [
            { id: "tax2", code: "TAX2", name: "Tax 2", desc: "Description 2" },
          ],
        },
      ];

      sinon.stub(OfferFactory, "findOne").resolves(offer);
      sinon.stub(Service, "find").resolves(services);
      sinon.stub(ServiceConfig, "find").resolves(serviceConfigs);
      sinon
        .stub(OfferFactoryController, "fnConfigDetail")
        .resolves(serviceConfigs);

      const result = await OfferFactoryController.offerDetail(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(Service.find);
      sinon.assert.calledOnce(ServiceConfig.find);
      sinon.assert.calledOnce(OfferFactoryController.fnConfigDetail);
      const data = {
        data: {
          ...offer,
          services: [
            {
              ...services[0],
              status: serviceConfigs[0].serviceState,
              config: serviceConfigs[0],
            },
            {
              ...services[1],
              status: serviceConfigs[1].serviceState,
              config: serviceConfigs[1],
            },
          ],
        },
      };

      expect(result).to.be.deep.equal(data);
    });

    it("should return invalidParams if id is missing", async function () {
      req.body = {};

      await OfferFactoryController.offerDetail(req, res);

      sinon.assert.calledOnce(res.invalidParams);
    });

    it("should return notFound if offer does not exist", async function () {
      sinon.stub(OfferFactory, "findOne").resolves(null);

      await OfferFactoryController.offerDetail(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      sinon.assert.calledOnce(res.notFound);

      OfferFactory.findOne.restore();
    });

    it("should return serverError if an exception occurs", async function () {
      sinon.stub(OfferFactory, "findOne").throws(new Error("Test error"));

      const result = await OfferFactoryController.offerDetail(req, res);

      sinon.assert.calledOnce(OfferFactory.findOne);
      expect(result).to.be.equal(respCode.INTERNAL_SERVER_ERROR);

      OfferFactory.findOne.restore();
    });
  });

  describe("getEmployeeOffer", function () {
    let req, res;

    beforeEach(() => {
      req = {};
      res = {
        ok: sinon.stub(),
        error: sinon.stub(),
        serverError: sinon.stub(),
      };
    });

    it("should return employee offers successfully", async function () {
      const offers = [
        { id: "offer1", name: "Employee Offer 1" },
        { id: "offer2", name: "Employee Offer 2" },
      ];

      sinon
        .stub(
          Config.data.FILE_UPLOAD_SETTING.subConfigs.CUSTOMER.value,
          "employeeOffer"
        )
        .value(true);
      sinon.stub(OfferFactory, "find").returns({
        select: sinon.stub().resolves(offers),
      });

      await OfferFactoryController.getEmployeeOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.find);
      sinon.assert.calledWith(OfferFactory.find, {
        code: Config.data.FILE_UPLOAD_SETTING.subConfigs.CUSTOMER.value
          .employeeOffer,
      });
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { data: offers });

      OfferFactory.find.restore();
    });

    it("should return error if employee offer config is not enabled", async function () {
      sinon
        .stub(
          Config.data.FILE_UPLOAD_SETTING.subConfigs.CUSTOMER.value,
          "employeeOffer"
        )
        .value(false);

      await OfferFactoryController.getEmployeeOffer(req, res);

      sinon.assert.calledOnce(res.error);
    });

    it("should return serverError if an exception occurs", async function () {
      sinon
        .stub(
          Config.data.FILE_UPLOAD_SETTING.subConfigs.CUSTOMER.value,
          "employeeOffer"
        )
        .value(true);
      sinon.stub(OfferFactory, "find").throws(new Error("Test error"));

      await OfferFactoryController.getEmployeeOffer(req, res);

      sinon.assert.calledOnce(OfferFactory.find);
      sinon.assert.calledOnce(res.serverError);

      OfferFactory.find.restore();
    });
  });
});
