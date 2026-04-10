const assert = require("assert");
describe("Pocket.validateLimitBalance", () => {
  let testPockets = [];
  let testOffers = [];

  before(async () => {
    testOffers = await OfferFactory.createEach([
      {
        code: "OFFER001",
        name: "Test Offer 1",
        desc: "Test offer description 1",
        role: "subscriber",
        maxPrimPocket: 1,
        primPocketConfig: {
          VND: {
            min: 100,
            max: 1000,
            settlement: "later",
            n: 1,
          },
        },
        max2ndPocket: 1,
        secondaryPocketConfig: {},
        maxNumCard: 1,
        maxNumBankAccount: 1,
        services: [],
        status: 1,
        version: 1,
        note: "Test note 1",
        createdBy: {
          id: 1,
          name: "Admin",
        },
        updatedBy: {
          id: 1,
          name: "Admin",
        },
      },
      {
        code: "OFFER002",
        name: "Test Offer 2",
        desc: "Test offer description 2",
        role: "subscriber",
        maxPrimPocket: 1,
        primPocketConfig: {
          VND: {
            min: 200,
            max: 2000,
            settlement: "later",
            n: 1,
          },
        },
        max2ndPocket: 1,
        secondaryPocketConfig: {},
        maxNumCard: 1,
        maxNumBankAccount: 1,
        services: [],
        status: 1,
        version: 1,
        note: "Test note 2",
        createdBy: {
          id: 1,
          name: "Admin",
        },
        updatedBy: {
          id: 1,
          name: "Admin",
        },
      },
    ]).fetch();

    testPockets = await Pocket.createEach([
      {
        code: "WALLET001",
        user: "USER001",
        phone: "0123456789",
        client: "customer",
        name: "Test Wallet 1",
        category: "wallet",
        type: Pocket.TYPE.PRIMARY,
        balance: 500,
        currency: "VND",
        status: Pocket.STATUS.ACTIVE,
        checksum: "abc123",
        settlement: "immediately",
        n: 1,
      },
      {
        code: "WALLET002",
        user: "USER002",
        phone: "0987654321",
        client: "customer",
        name: "Test Wallet 2",
        category: "wallet",
        type: Pocket.TYPE.PRIMARY,
        balance: 50,
        currency: "VND",
        status: Pocket.STATUS.ACTIVE,
        checksum: "def456",
        settlement: "T-n",
        n: 1,
      },
    ]).fetch();
  });

  after(async () => {
    await Pocket.destroy({ id: testPockets.map((p) => p.id) });
    await OfferFactory.destroy({ id: testOffers.map((o) => o.id) });
  });

  it("should validate balance successfully when within limits", async () => {
    const input = {
      buyerId: testPockets[0].id,
      buyerSettlements: "later",
      configMinbuyerBalance: 100,
      configMaxbuyerBalance: 1000,
      Currency: "VND",
    };

    const result = await Pocket.validateLimitBalance(input, ["buyer"]);

    assert.strictEqual(result.errorCode, 0);
    assert.strictEqual(result.errorMsg, "No Error");
    assert.deepStrictEqual(result.detail.buyer, {
      minBalance: 100,
      maxBalance: 1000,
      balance: 500,
    });
  });

  it("should get balance limits from offer when offerId is provided", async () => {
    const input = {
      buyerId: testPockets[0].id,
      buyerOfferId: testOffers[0].id,
      buyerSettlements: "immediately",
      Currency: "VND",
    };

    const result = await Pocket.validateLimitBalance(input, ["buyer"]);
    assert.strictEqual(result.errorCode, 0);
  });

  it("should validate with higher limits from second offer", async () => {
    const input = {
      buyerId: testPockets[0].id,
      buyerOfferId: testOffers[1].id,
      buyerSettlements: "immediately",
      Currency: "VND",
    };

    const result = await Pocket.validateLimitBalance(input, ["buyer"]);
    assert.strictEqual(result.errorCode, 0);
  });

  it("should return error when balance is below minimum", async () => {
    const input = {
      buyerId: testPockets[1].id,
      buyerSettlements: "later",
      configMinbuyerBalance: 100,
      configMaxbuyerBalance: 1000,
      Currency: "VND",
    };

    const result = await Pocket.validateLimitBalance(input, ["buyer"]);

    assert.strictEqual(result.errorCode, 1);
    assert.strictEqual(
      result.errorMsg,
      "Balance 50 is not in range 100 - 1000"
    );
  });

  it("should get balance limits from offer when offerId is provided", async () => {
    const input = {
      buyerId: testPockets[0].id,
      buyerOfferId: testOffers[0].id,
      buyerSettlements: "later",
      Currency: "VND",
    };

    const result = await Pocket.validateLimitBalance(input, ["buyer"]);

    assert.strictEqual(result.errorCode, 0);
    assert.deepStrictEqual(result.detail.buyer, {
      minBalance: 100,
      maxBalance: 1000,
      balance: 500,
    });
  });

  it("should validate multiple actors simultaneously", async () => {
    const input = {
      buyerId: testPockets[0].id,
      buyerSettlements: "later",
      configMinbuyerBalance: 100,
      configMaxbuyerBalance: 1000,
      sellerId: testPockets[1].id,
      sellerSettlements: "later",
      configMinsellerBalance: 40,
      configMaxsellerBalance: 100,
      Currency: "VND",
    };

    const result = await Pocket.validateLimitBalance(input, [
      "buyer",
      "seller",
    ]);

    assert.strictEqual(result.errorCode, 0);
    assert.deepStrictEqual(result.detail.buyer, {
      minBalance: 100,
      maxBalance: 1000,
      balance: 500,
    });
    assert.deepStrictEqual(result.detail.seller, {
      minBalance: 40,
      maxBalance: 100,
      balance: 50,
    });
  });

  it("should skip validation for immediately settlements", async () => {
    const input = {
      buyerId: testPockets[0].id,
      buyerSettlements: "immediately",
      configMinbuyerBalance: 100,
      configMaxbuyerBalance: 1000,
      Currency: "VND",
    };

    const result = await Pocket.validateLimitBalance(input, ["buyer"]);

    assert.strictEqual(result.errorCode, 0);
    assert.strictEqual(result.errorMsg, "No Error");
    assert(!result.detail.buyer);
  });
});
