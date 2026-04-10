const sinon = require("sinon");
const { expect } = require("chai");
const moment = require("moment");

describe("PocketEntrySummary - summaryBookkeepingPocketEntryByTime", function () {
  let testData = {
    pocket: null,
    walletEntries: [],
    pocketEntries: [],
    pocketEntrySummaries: [],
  };

  before(async function () {
    testData.pocket = await Pocket.create({
      code: "WALLET_001",
      phone: "0901234567",
      user: "USER_123",
      client: "customer",
      name: "Test Pocket",
      category: "wallet",
      type: Pocket.TYPE.PRIMARY,
      isDefault: true,
      balance: 1000000,
      currency: "THB",
      status: Pocket.STATUS.ACTIVE,
      checksum: "test_checksum",
      settlement: "immediately",
    }).fetch();

    const dates = [
      moment("2024-01-01"),
      moment("2024-01-02"),
      moment("2024-01-03"),
    ];

    for (let date of dates) {
      const summary = await PocketEntrySummary.create({
        pocket: testData.pocket.id,
        openBalance: 1000000,
        closeBalance: 1000000,
        client: testData.pocket.client,
        user: testData.pocket.user,
        personalIncome: {},
        personalExpense: {},
        businessIncome: {},
        businessExpense: {},
        date: date.format("YYYY-MM-DD"),
      }).fetch();

      testData.pocketEntrySummaries.push(summary);
    }

    for (let date of dates) {
      const walletEntryIncome = await WalletEntry.create({
        code: `INCOME_${date.format("YYYYMMDD")}`,
        name: "Salary Transfer",
        transRefId: `TRX_IN_${date.format("YYYYMMDD")}`,
        origAmount: 100000,
        amount: 100000,
        service: "SERVICE_1",
        message: "Monthly salary",
        category: "personal",
        entryType: "in",
        transDate: date.toDate(),
        user: testData.pocket.user,
        pocket: testData.pocket.id,
        fees: {},
        tax: {},
        discount: {},
      }).fetch();

      const walletEntryExpense = await WalletEntry.create({
        code: `EXPENSE_${date.format("YYYYMMDD")}`,
        name: "Business Payment",
        transRefId: `TRX_OUT_${date.format("YYYYMMDD")}`,
        origAmount: 50000,
        amount: 50000,
        service: "SERVICE_2",
        message: "Office supplies",
        category: "business",
        entryType: "out",
        transDate: date.toDate(),
        user: testData.pocket.user,
        pocket: testData.pocket.id,
        fees: {},
        tax: {},
        discount: {},
      }).fetch();

      testData.walletEntries.push(walletEntryIncome, walletEntryExpense);

      const pocketEntryIncome = await PocketEntry.create({
        transRefId: `TRX_IN_${date.format("YYYYMMDD")}`,
        service: "SERVICE_1",
        serviceName: "Salary Transfer",
        amount: 100000,
        currency: "THB",
        desc: "Monthly salary transfer",
        debit: "SYSTEM_POCKET",
        credit: testData.pocket.id,
        transType: "normal",
        statusDebit: "settled",
        statusCredit: "settled",
        stepOrder: 1,
      }).fetch();

      const pocketEntryExpense = await PocketEntry.create({
        transRefId: `TRX_OUT_${date.format("YYYYMMDD")}`,
        service: "SERVICE_2",
        serviceName: "Business Payment",
        amount: 50000,
        currency: "THB",
        desc: "Office supplies payment",
        debit: testData.pocket.id,
        credit: "MERCHANT_POCKET",
        transType: "normal",
        statusDebit: "settled",
        statusCredit: "settled",
        stepOrder: 1,
      }).fetch();

      testData.pocketEntries.push(pocketEntryIncome, pocketEntryExpense);
    }

    Config.data = {
      SERVICE: {
        subConfigs: {
          IMPROVE_BOOKEEPING: {
            value: JSON.stringify([
              {
                services: ["SERVICE_1"],
                income: {
                  code: "salary",
                  title: { en: "Salary", th: "เงินเดือน" },
                },
                expense: {
                  code: "other",
                  title: { en: "Other", th: "อื่นๆ" },
                },
              },
              {
                services: ["SERVICE_2"],
                income: {
                  code: "other",
                  title: { en: "Other", th: "อื่นๆ" },
                },
                expense: {
                  code: "business",
                  title: { en: "Business Expense", th: "ค่าใช้จ่ายธุรกิจ" },
                },
              },
            ]),
          },
        },
      },
    };
  });

  after(async function () {
    const collections = [
      { model: Pocket, ids: [testData.pocket?.id] },
      { model: WalletEntry, ids: testData.walletEntries.map((e) => e.id) },
      { model: PocketEntry, ids: testData.pocketEntries.map((e) => e.id) },
      {
        model: PocketEntrySummary,
        ids: testData.pocketEntrySummaries.map((e) => e.id),
      },
    ];

    for (const collection of collections) {
      if (collection.ids.length > 0) {
        const existingRecords = await collection.model.find({
          id: { in: collection.ids },
        });
        if (existingRecords.length > 0) {
          await collection.model.destroy({
            id: { in: existingRecords.map((r) => r.id) },
          });
        }
      }
    }
  });

  describe("Success Cases", function () {
    it("Should summarize bookkeeping correctly for date range", async function () {
      this.timeout(50000);
      const meta = {
        startDate: "2024-01-01",
        endDate: "2024-01-03",
        pocket: {
          id: testData.pocket.id,
          user: testData.pocket.user,
        },
      };

      const result =
        await PocketEntrySummary.summaryBookkeepingPocketEntryByTime(meta);
      expect(result).to.be.true;
    });

    it("Should handle multiple transactions of same type in one day", async function () {
      this.timeout(50000);

      const additionalData = {
        walletEntry: null,
        pocketEntry: null,
      };

      try {
        const date = moment("2024-01-01");

        additionalData.walletEntry = await WalletEntry.create({
          code: `INCOME_${date.format("YYYYMMDD")}_2`,
          name: "Extra Salary",
          transRefId: `TRX_IN_${date.format("YYYYMMDD")}_2`,
          origAmount: 50000,
          amount: 50000,
          service: "SERVICE_1",
          category: "personal",
          entryType: "in",
          transDate: date.toDate(),
          user: testData.pocket.user,
          pocket: testData.pocket.id,
        }).fetch();

        additionalData.pocketEntry = await PocketEntry.create({
          transRefId: `TRX_IN_${date.format("YYYYMMDD")}_2`,
          service: "SERVICE_1",
          amount: 50000,
          currency: "THB",
          debit: "SYSTEM_POCKET",
          credit: testData.pocket.id,
          transType: "normal",
          statusDebit: "settled",
          statusCredit: "settled",
        }).fetch();

        const meta = {
          startDate: "2024-01-01",
          endDate: "2024-01-01",
          pocket: {
            id: testData.pocket.id,
            user: testData.pocket.user,
          },
        };

        await PocketEntrySummary.summaryBookkeepingPocketEntryByTime(meta);

        const summary = await PocketEntrySummary.getDatastore()
          .manager.collection(PocketEntrySummary.tableName)
          .findOne({
            user: testData.pocket.user,
            date: "2024-01-01",
          });

        expect(summary.personalIncome.other.amount).to.equal(150000);
      } finally {
        if (additionalData.walletEntry) {
          await WalletEntry.destroyOne({ id: additionalData.walletEntry.id });
        }

        if (additionalData.pocketEntry) {
          await PocketEntry.destroyOne({ id: additionalData.pocketEntry.id });
        }
      }
    });

    it("Should handle mixed transaction types in one day", async function () {
      this.timeout(50000);
      const date = moment("2024-01-02");

      const additionalData = {
        walletEntries: [],
        pocketEntries: [],
      };

      try {
        const transactions = [
          {
            type: "in",
            category: "personal",
            amount: 100000,
            service: "SERVICE_1",
          },
          {
            type: "in",
            category: "business",
            amount: 200000,
            service: "SERVICE_1",
          },
          {
            type: "out",
            category: "personal",
            amount: 30000,
            service: "SERVICE_2",
          },
          {
            type: "out",
            category: "business",
            amount: 50000,
            service: "SERVICE_2",
          },
        ];

        for (let [index, trans] of transactions.entries()) {
          const walletEntry = await WalletEntry.create({
            code: `${trans.type.toUpperCase()}_${date.format(
              "YYYYMMDD"
            )}_${index}`,
            name: `Test ${trans.category} ${trans.type}`,
            transRefId: `TRX_${trans.type.toUpperCase()}_${date.format(
              "YYYYMMDD"
            )}_${index}`,
            origAmount: trans.amount,
            amount: trans.amount,
            service: trans.service,
            category: trans.category,
            entryType: trans.type,
            transDate: date.toDate(),
            user: testData.pocket.user,
            pocket: testData.pocket.id,
          }).fetch();

          additionalData.walletEntries.push(walletEntry);

          const pocketEntry = await PocketEntry.create({
            transRefId: `TRX_${trans.type.toUpperCase()}_${date.format(
              "YYYYMMDD"
            )}_${index}`,
            service: trans.service,
            amount: trans.amount,
            currency: "THB",
            debit: trans.type === "out" ? testData.pocket.id : "SYSTEM_POCKET",
            credit:
              trans.type === "in" ? testData.pocket.id : "MERCHANT_POCKET",
            transType: "normal",
            statusDebit: "settled",
            statusCredit: "settled",
          }).fetch();

          additionalData.pocketEntries.push(pocketEntry);
        }

        const meta = {
          startDate: "2024-01-02",
          endDate: "2024-01-02",
          pocket: {
            id: testData.pocket.id,
            user: testData.pocket.user,
          },
        };

        await PocketEntrySummary.summaryBookkeepingPocketEntryByTime(meta);

        const summary = await PocketEntrySummary.getDatastore()
          .manager.collection(PocketEntrySummary.tableName)
          .findOne({
            user: testData.pocket.user,
            date: "2024-01-02",
          });

        expect(summary.personalIncome.other.amount).to.equal(200000);
        expect(summary.businessIncome.other.amount).to.equal(200000);
        expect(summary.personalExpense.other.amount).to.equal(30000);
      } finally {
        if (additionalData.walletEntries.length > 0) {
          await WalletEntry.destroy({
            id: { in: additionalData.walletEntries.map((entry) => entry.id) },
          });
        }

        if (additionalData.pocketEntries.length > 0) {
          await PocketEntry.destroy({
            id: { in: additionalData.pocketEntries.map((entry) => entry.id) },
          });
        }
      }
    });
  });

  describe("Edge Cases", function () {
    it("Should handle zero amount transactions", async function () {
      this.timeout(50000);
      const date = moment("2024-01-03");

      await WalletEntry.create({
        code: `INCOME_${date.format("YYYYMMDD")}_ZERO`,
        name: "Zero Amount Transaction",
        transRefId: `TRX_IN_${date.format("YYYYMMDD")}_ZERO`,
        origAmount: 0,
        amount: 0,
        service: "SERVICE_1",
        category: "personal",
        entryType: "in",
        transDate: date.toDate(),
        user: testData.pocket.user,
        pocket: testData.pocket.id,
      });

      await PocketEntry.create({
        transRefId: `TRX_IN_${date.format("YYYYMMDD")}_ZERO`,
        service: "SERVICE_1",
        amount: 0,
        currency: "THB",
        debit: "SYSTEM_POCKET",
        credit: testData.pocket.id,
        transType: "normal",
        statusDebit: "settled",
        statusCredit: "settled",
      });

      const meta = {
        startDate: "2024-01-03",
        endDate: "2024-01-03",
        pocket: {
          id: testData.pocket.id,
          user: testData.pocket.user,
        },
      };

      await PocketEntrySummary.summaryBookkeepingPocketEntryByTime(meta);

      const summary = await PocketEntrySummary.getDatastore()
        .manager.collection(PocketEntrySummary.tableName)
        .findOne({
          user: testData.pocket.user,
          date: "2024-01-03",
        });
      expect(summary.personalIncome.other.amount).to.equal(100000);
    });

    it("Should handle transactions with pending status", async function () {
      this.timeout(50000);
      const date = moment("2024-01-03");

      await WalletEntry.create({
        code: `INCOME_${date.format("YYYYMMDD")}_PENDING`,
        name: "Pending Transaction",
        transRefId: `TRX_IN_${date.format("YYYYMMDD")}_PENDING`,
        origAmount: 100000,
        amount: 100000,
        service: "SERVICE_1",
        category: "personal",
        entryType: "in",
        transDate: date.toDate(),
        user: testData.pocket.user,
        pocket: testData.pocket.id,
      });

      await PocketEntry.create({
        transRefId: `TRX_IN_${date.format("YYYYMMDD")}_PENDING`,
        service: "SERVICE_1",
        amount: 100000,
        currency: "THB",
        debit: "SYSTEM_POCKET",
        credit: testData.pocket.id,
        transType: "normal",
        statusDebit: "pending",
        statusCredit: "pending",
      });

      const meta = {
        startDate: "2024-01-03",
        endDate: "2024-01-03",
        pocket: {
          id: testData.pocket.id,
          user: testData.pocket.user,
        },
      };

      await PocketEntrySummary.summaryBookkeepingPocketEntryByTime(meta);

      const summary = await PocketEntrySummary.getDatastore()
        .manager.collection(PocketEntrySummary.tableName)
        .findOne({
          user: testData.pocket.user,
          date: "2024-01-03",
        });

      expect(summary.personalIncome.other.amount).to.equal(200000);
    });
  });
});

describe("WalletEntry.getBookkeeping", function () {
  let testData = {
    pocket: null,
    pocketEntrySummaries: [],
    user: "USER_123",
    client: {
      code: "customer",
    },
  };

  before(async function () {
    testData.pocket = await await Pocket.create({
      code: "WALLET_001",
      phone: "0901234567",
      user: testData.user,
      client: testData.client.code,
      name: "Test Pocket",
      category: "wallet",
      type: Pocket.TYPE.PRIMARY,
      isDefault: true,
      balance: 1000000,
      currency: "THB",
      status: Pocket.STATUS.ACTIVE,
      checksum: "test_checksum",
      settlement: "immediately",
    }).fetch();

    const dates = [
      moment().subtract(2, "days"),
      moment().subtract(1, "days"),
      moment(),
    ];

    for (let date of dates) {
      const summary = await PocketEntrySummary.create({
        pocket: testData.pocket.id,
        user: testData.user,
        client: testData.client.code,
        date: date.format("YYYY-MM-DD"),
        personalIncome: {
          salary: {
            title: { en: "Salary", th: "เงินเดือน" },
            amount: 100000,
            txnIds: [`TXN_IN_${date.format("YYYYMMDD")}_1`],
          },
        },
        personalExpense: {
          food: {
            title: { en: "Food", th: "อาหาร" },
            amount: 30000,
            txnIds: [`TXN_OUT_${date.format("YYYYMMDD")}_1`],
          },
        },
        businessIncome: {
          sales: {
            title: { en: "Sales", th: "ยอดขาย" },
            amount: 200000,
            txnIds: [`TXN_IN_${date.format("YYYYMMDD")}_2`],
          },
        },
        businessExpense: {
          supplies: {
            title: { en: "Supplies", th: "วัสดุสิ้นเปลือง" },
            amount: 50000,
            txnIds: [`TXN_OUT_${date.format("YYYYMMDD")}_2`],
          },
        },
      }).fetch();

      testData.pocketEntrySummaries.push(summary);
    }
  });

  after(async function () {
    if (testData.pocket) {
      await Pocket.destroyOne({ id: testData.pocket.id });
    }

    if (testData.pocketEntrySummaries.length > 0) {
      await PocketEntrySummary.destroy({
        id: { in: testData.pocketEntrySummaries.map((s) => s.id) },
      });
    }
  });

  describe("Daily Bookkeeping", function () {
    it("Should return daily bookkeeping for personal category", async function () {
      this.timeout(50000);
      const params = {
        startDate: moment().subtract(2, "days").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "daily",
        userId: testData.user,
        client: testData.client,
        category: "personal",
        pocketId: testData.pocket.id,
      };

      const result = await WalletEntry.getBookkeeping(params);
      expect(result).to.have.property("type", "daily");
      expect(result).to.have.property("data");
      for (let i = 0; i <= 2; i++) {
        const dateKey = moment().subtract(i, "days").format("DD-MM");
        expect(result.data[dateKey]).to.exist;
        if (result.data[dateKey].income)
          expect(result.data[dateKey].income).to.equal(100000);
        if (result.data[dateKey].expense)
          expect(result.data[dateKey].expense).to.equal(30000);
      }
    });

    it("Should return daily bookkeeping for business category", async function () {
      this.timeout(500000);
      const params = {
        startDate: moment().subtract(2, "days").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "daily",
        userId: testData.user,
        client: testData.client,
        category: "business",
        pocketId: testData.pocket.id,
      };

      const result = await WalletEntry.getBookkeeping(params);

      expect(result.type).to.equal("daily");
      expect(result.data).to.exist;
      for (let i = 0; i <= 2; i++) {
        const dateKey = moment().subtract(i, "days").format("DD-MM");
        if (result.data[dateKey].income)
          expect(result.data[dateKey].income).to.equal(200000);
        if (result.data[dateKey].expense)
          expect(result.data[dateKey].expense).to.equal(50000);
      }
    });

    it("Should return daily bookkeeping for all categories", async function () {
      this.timeout(50000);
      const params = {
        startDate: moment().subtract(2, "days").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "daily",
        userId: testData.user,
        client: testData.client,
        category: "all",
        pocketId: testData.pocket.id,
      };

      const result = await WalletEntry.getBookkeeping(params);

      expect(result.type).to.equal("daily");
      for (let i = 0; i <= 2; i++) {
        const dateKey = moment().subtract(i, "days").format("DD-MM");
        if (result.data[dateKey].income)
          expect(result.data[dateKey].income).to.equal(300000);
        if (result.data[dateKey].expense)
          expect(result.data[dateKey].expense).to.equal(80000);
      }
    });

    it("Should handle invalid date range", async function () {
      this.timeout(5000);
      const params = {
        startDate: moment().subtract(5, "days").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "daily",
        userId: testData.user,
        client: testData.client,
        category: "all",
        pocketId: testData.pocket.id,
      };

      const result = await WalletEntry.getBookkeeping(params);
      expect(result).to.equal(respCode.INVALID_PARAMS);
    });
  });

  describe("Weekly Bookkeeping", function () {
    it("Should return weekly bookkeeping", async function () {
      this.timeout(5000);
      const params = {
        startDate: moment().subtract(1, "weeks").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "weekly",
        userId: testData.user,
        client: testData.client,
        category: "all",
        pocketId: testData.pocket.id,
      };

      const result = await WalletEntry.getBookkeeping(params);
      expect(result.type).to.equal("weekly");
      expect(result.data).to.exist;
    });
  });

  describe("Monthly Bookkeeping", function () {
    it("Should return monthly bookkeeping", async function () {
      this.timeout(5000);
      const params = {
        startDate: moment().subtract(1, "months").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "monthly",
        userId: testData.user,
        client: testData.client,
        category: "all",
        pocketId: testData.pocket.id,
      };

      const result = await WalletEntry.getBookkeeping(params);
      expect(result.type).to.equal("monthly");
      expect(result.data).to.exist;
    });
  });

  describe("Error Handling", function () {
    it("Should handle missing parameters", async function () {
      this.timeout(5000);
      const params = {
        userId: testData.user,
        client: testData.client,
      };

      const result = await WalletEntry.getBookkeeping(params);
      expect(result).to.equal(respCode.INVALID_PARAMS);
    });
  });
});

describe("Transaction.getBookkeeping", function () {
  let testData = {
    pocket: null,
    transactions: [],
    pocketEntries: [],
    user: "USER_123",
    client: {
      code: "customer",
    },
  };

  before(async function () {
    testData.pocket = await Pocket.create({
      code: "WALLET_001",
      phone: "0901234567",
      user: testData.user,
      client: testData.client.code,
      name: "Test Pocket",
      category: "wallet",
      type: Pocket.TYPE.PRIMARY,
      isDefault: true,
      balance: 1000000,
      currency: "THB",
      status: Pocket.STATUS.ACTIVE,
      checksum: "test_checksum",
      settlement: "immediately",
    }).fetch();

    const dates = [
      moment().subtract(2, "days"),
      moment().subtract(1, "days"),
      moment(),
    ];

    for (let date of dates) {
      const incomeTrans = await Transaction.create({
        code: `INCOME_${date.format("YYYYMMDD")}`,
        name: "Salary Payment",
        transRefId: `TRX_IN_${date.format("YYYYMMDD")}`,
        desc: "Monthly salary payment",
        origAmount: 100000,
        amount: 100000,
        currency: "THB",
        transType: Transaction.TRANS_TYPE.NORMAL,
        sender: {
          id: "SYSTEM",
          client: "system",
          name: "System",
        },
        receiver: {
          id: testData.user,
          client: testData.client.code,
          name: "Test User",
        },
        offer: "OFFER_1",
        service: "SALARY_SERVICE",
        deviceId: "TEST_DEVICE",
        status: constant.STATUS.DONE,
        message: "Salary transfer",
        processedAt: date.toDate(),
        fees: {},
        discounts: {},
      }).fetch();

      const expenseTrans = await Transaction.create({
        code: `EXPENSE_${date.format("YYYYMMDD")}`,
        name: "Shopping Payment",
        transRefId: `TRX_OUT_${date.format("YYYYMMDD")}`,
        desc: "Shopping payment",
        origAmount: 50000,
        amount: 50000,
        currency: "THB",
        transType: Transaction.TRANS_TYPE.NORMAL,
        sender: {
          id: testData.user,
          client: testData.client.code,
          name: "Test User",
        },
        receiver: {
          id: "MERCHANT",
          client: "merchant",
          name: "Merchant",
        },
        offer: "OFFER_2",
        service: "PAYMENT_SERVICE",
        deviceId: "TEST_DEVICE",
        status: constant.STATUS.DONE,
        message: "Shopping payment",
        processedAt: date.toDate(),
        fees: {},
        discounts: {},
      }).fetch();

      testData.transactions.push(incomeTrans, expenseTrans);

      const incomeEntry = await PocketEntry.create({
        transRefId: `TRX_IN_${date.format("YYYYMMDD")}`,
        service: "SALARY_SERVICE",
        serviceName: "Salary Payment",
        amount: 100000,
        currency: "THB",
        desc: "Monthly salary payment",
        debit: "SYSTEM_POCKET",
        credit: testData.pocket.id,
        debitSettlement: "immediately",
        creditSettlement: "immediately",
        transType: "normal",
        statusDebit: "settled",
        statusCredit: "settled",
        stepOrder: 1,
      }).fetch();

      const expenseEntry = await PocketEntry.create({
        transRefId: `TRX_OUT_${date.format("YYYYMMDD")}`,
        service: "PAYMENT_SERVICE",
        serviceName: "Shopping Payment",
        amount: 50000,
        currency: "THB",
        desc: "Shopping payment",
        debit: testData.pocket.id,
        credit: "MERCHANT_POCKET",
        debitSettlement: "immediately",
        creditSettlement: "immediately",
        transType: "normal",
        statusDebit: "settled",
        statusCredit: "settled",
        stepOrder: 1,
      }).fetch();

      testData.pocketEntries.push(incomeEntry, expenseEntry);
    }
  });

  after(async function () {
    const collections = [
      { model: Pocket, ids: [testData.pocket?.id] },
      { model: Transaction, ids: testData.transactions.map((t) => t.id) },
      { model: PocketEntry, ids: testData.pocketEntries.map((e) => e.id) },
    ];

    for (const collection of collections) {
      if (collection.ids.length > 0) {
        const existingRecords = await collection.model.find({
          id: { in: collection.ids },
        });
        if (existingRecords.length > 0) {
          await collection.model.destroy({
            id: { in: existingRecords.map((r) => r.id) },
          });
        }
      }
    }
  });

  describe("Daily Bookkeeping", function () {
    it("Should return daily bookkeeping summary", async function () {
      this.timeout(50000);
      const params = {
        startDate: moment().subtract(2, "days").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "daily",
        userId: testData.user,
        client: testData.client,
      };

      const result = await Transaction.getBookkeeping(params);

      expect(result).to.have.property("type", "daily");
      expect(result).to.have.property("data");
      expect(result.err).to.equal(0);

      for (let i = 0; i <= 2; i++) {
        const dateKey = moment().subtract(i, "days").format("DD-MM");
        expect(result.data[dateKey]).to.exist;
        expect(result.data[dateKey].total.income).to.equal(100000);
        expect(result.data[dateKey].total.expense).to.equal(50000);
      }
    });

    it("Should handle single day bookkeeping", async function () {
      this.timeout(50000);
      const today = moment().format("YYYY-MM-DD");
      const params = {
        startDate: today,
        endDate: today,
        type: "daily",
        userId: testData.user,
        client: testData.client,
      };

      const result = await Transaction.getBookkeeping(params);
      const dateKey = moment().format("DD-MM");

      expect(result.data[dateKey].total.income).to.equal(100000);
      expect(result.data[dateKey].total.expense).to.equal(50000);
    });
  });

  describe("Weekly Bookkeeping", function () {
    it("Should return weekly bookkeeping summary", async function () {
      this.timeout(50000);
      const params = {
        startDate: moment().subtract(1, "weeks").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "weekly",
        userId: testData.user,
        client: testData.client,
      };

      const result = await Transaction.getBookkeeping(params);
      expect(result.type).to.equal("weekly");
      expect(result.data).to.exist;
    });
  });

  describe("Monthly Bookkeeping", function () {
    it("Should return monthly bookkeeping summary", async function () {
      this.timeout(50000);
      const params = {
        startDate: moment().subtract(1, "months").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "monthly",
        userId: testData.user,
        client: testData.client,
      };

      const result = await Transaction.getBookkeeping(params);
      expect(result.type).to.equal("monthly");
      expect(result.data).to.exist;
    });
  });
  describe("Error Handling", function () {
    it("Should handle missing parameters", async function () {
      this.timeout(50000);
      const params = {
        userId: testData.user,
        client: testData.client,
      };

      const result = await Transaction.getBookkeeping(params);
      expect(result).to.equal(respCode.INVALID_PARAMS);
    });

    it("Should handle invalid date range for daily type", async function () {
      this.timeout(50000);
      const params = {
        startDate: moment().subtract(5, "days").format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "daily",
        userId: testData.user,
        client: testData.client,
      };

      const result = await Transaction.getBookkeeping(params);
      expect(result).to.equal(respCode.INVALID_PARAMS);
    });

    it("Should handle missing pocket", async function () {
      this.timeout(50000);
      if (testData.pocket) {
        await Pocket.destroyOne({ id: testData.pocket.id });
      }

      const params = {
        startDate: moment().format("YYYY-MM-DD"),
        endDate: moment().format("YYYY-MM-DD"),
        type: "daily",
        userId: testData.user,
        client: testData.client,
      };

      const result = await Transaction.getBookkeeping(params);
      const dateKey = moment().format("DD-MM");
      expect(result.data[dateKey].err).to.equal(9051);
    });
  });
});
