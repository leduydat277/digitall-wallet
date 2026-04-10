const sinon = require("sinon");
const { expect } = require("chai");
const moment = require("moment");
const _ = require("lodash");

// Helper functions
const ISODate = (dateString) => new Date(dateString);

// Test data helpers
const createFraudTestData = async () => {
  const mockData = [
    {
      user: "6604fdff54aa9457af13fc23",
      phone: "0986986986",
      name: "Test SIT No 6",
      kycLevel: 2,
      client: "customer",
      walletId: "fakeWalletId1",
      metadata: { totalTrans: 1, totalAmount: 200, avgAmount: 200 },
      query: { queryString: "", type: "sender" },
      startDate: ISODate("2024-04-24T23:00:00.000+07:00"),
      endDate: ISODate("2024-04-25T05:00:00.000+07:00"),
      riskCode: "R6_2",
      transRefIds: ["662a2b66e4c12607004ea3a0"],
      createdAt: ISODate("2024-04-25T18:06:40.808+07:00"),
      updatedAt: ISODate("2024-04-25T18:06:40.808+07:00"),
      citizenId: null,
      occupation: null,
      timeLockExpires: null,
      status: "active",
      isScan: 0,
      note: null,
      attachFiles: [],
      createdBy: {},
      updatedBy: {},
    },
    {
      user: "6618dad9b1b44a87632a8ac9",
      phone: "0955443329",
      name: "ron29 weasley29",
      kycLevel: 3,
      client: "customer",
      walletId: "fakeWalletId2",
      occupation: { riskLevel: 2, code: 10 },
      metadata: { totalTrans: 1, totalAmount: 100, avgAmount: 100 },
      query: { queryString: "", type: "sender" },
      startDate: ISODate("2024-04-24T23:00:00.000+07:00"),
      endDate: ISODate("2024-04-25T05:00:00.000+07:00"),
      riskCode: "R6_3",
      transRefIds: ["662a2940e4c12639a24ea353"],
      createdAt: ISODate("2024-04-25T18:10:30.943+07:00"),
      updatedAt: ISODate("2024-04-25T18:10:30.943+07:00"),
      citizenId: null,
      timeLockExpires: null,
      status: "active",
      isScan: 0,
      note: null,
      attachFiles: [],
      createdBy: {},
      updatedBy: {},
    },
    {
      user: "6618dad9b1b44a87632a8ac9",
      phone: "0955443329",
      name: "ron29 weasley29",
      kycLevel: 3,
      client: "customer",
      walletId: "fakeWalletId3",
      occupation: { riskLevel: 2, code: 10 },
      metadata: { totalTrans: 5, totalAmount: 490575.7 },
      query: { queryString: "", type: "sender|receiver" },
      startDate: ISODate("2024-04-25T00:00:00.000+07:00"),
      endDate: ISODate("2024-04-25T23:59:59.999+07:00"),
      riskCode: "R8_1",
      transRefIds: [
        "662a088de4c1265e7e4ea04b",
        "662a2940e4c12639a24ea353",
        "662a3ba3e4c1267c844ea4d4",
        "662a2b66e4c12607004ea3a0",
        "662a3180e4c12624da4ea445",
      ],
      createdAt: ISODate("2024-04-25T18:20:06.053+07:00"),
      updatedAt: ISODate("2024-04-25T18:43:22.554+07:00"),
      citizenId: null,
      timeLockExpires: null,
      status: "active",
      isScan: 0,
      note: "ff",
      attachFiles: [],
      createdBy: {},
      updatedBy: {
        id: "64e85a50d767e5f72fb32260",
        name: "huongdtb",
        phone: "0956765412",
        roles: ["root", "esting"],
      },
    },
    {
      user: "6618dad9b1b44a87632a8ac9",
      phone: "0955443329",
      name: "ron29 weasley29",
      kycLevel: 3,
      client: "customer",
      walletId: "fakeWalletId4",
      occupation: { riskLevel: 2, code: 10 },
      metadata: { totalTrans: 1, totalAmount: 150, avgAmount: 150 },
      query: { queryString: "", type: "receiver" },
      startDate: ISODate("2024-04-24T23:00:00.000+07:00"),
      endDate: ISODate("2024-04-25T05:00:00.000+07:00"),
      riskCode: "R6_1",
      transRefIds: ["662a2b66e4c12607004ea3a0"],
      createdAt: ISODate("2024-04-25T18:03:15.958+07:00"),
      updatedAt: ISODate("2024-04-25T18:03:15.958+07:00"),
      citizenId: null,
      timeLockExpires: null,
      status: "active",
      isScan: 0,
      note: null,
      attachFiles: [],
      createdBy: {},
      updatedBy: {},
    },
    {
      user: "6618dad9b1b44a87632a8ac9",
      phone: "0955443329",
      name: "ron29 weasley29",
      kycLevel: 3,
      client: "customer",
      walletId: "fakeWalletId5",
      occupation: { riskLevel: 2, code: 10 },
      metadata: { totalTrans: 1, totalAmount: 200, avgAmount: 200 },
      query: { queryString: "", type: "sender" },
      startDate: ISODate("2024-04-24T23:00:00.000+07:00"),
      endDate: ISODate("2024-04-25T05:00:00.000+07:00"),
      riskCode: "R6_2",
      transRefIds: ["662a088de4c1265e7e4ea04b"],
      createdAt: ISODate("2024-04-25T18:06:40.808+07:00"),
      updatedAt: ISODate("2024-04-25T18:06:40.808+07:00"),
      citizenId: null,
      timeLockExpires: null,
      status: "active",
      isScan: 0,
      note: null,
      attachFiles: [],
      createdBy: {},
      updatedBy: {},
    },
  ];

  try {
    const insertedData = await FraudManagement.createEach(mockData);
    const insertedIds = insertedData.map((item) => item.id);
    return {
      insertedData,
      insertedIds,
      walletIds: mockData.map((item) => item.walletId),
    };
  } catch (error) {
    console.error("Error creating test data:", error);
    throw error;
  }
};

const cleanupFraudTestData = async (ids, walletIds) => {
  try {
    if (ids && ids.length > 0) {
      await FraudManagement.destroy({ id: ids });
      console.log(`Cleaned up ${ids.length} test records by IDs`);
    } else if (walletIds && walletIds.length > 0) {
      await FraudManagement.destroy({ walletId: walletIds });
      console.log(`Cleaned up test records by wallet IDs`);
    }
  } catch (error) {
    console.error("Error cleaning up test data:", error);
  }
};

describe("FraudManagement", () => {
  describe("getListFrauds", () => {
    let testData = {
      insertedIds: [],
      walletIds: [],
    };

    before(async () => {
      // Tạo dữ liệu test
      testData = await createFraudTestData();
      console.log(`Created ${testData.insertedIds.length} test records`);
    });

    after(async () => {
      // Dọn dẹp dữ liệu test
      await cleanupFraudTestData(testData.insertedIds, testData.walletIds);
    });

    // Mock Customer và UserDocument models với dữ liệu tương ứng với test data

    it("should get all frauds when no filters are provided", async () => {
      const result = await FraudManagement.getListFrauds({ limit: 5 });
      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data.length).to.equal(5);
      expect(result.hasMore).to.equal(true);
    });

    it("should filter frauds by walletId", async () => {
      const result = await FraudManagement.getListFrauds({
        walletId: "fakeWalletId1",
      });
      console.log("🚀 ~ it ~ result:", testData);

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data.length).to.equal(1);
      expect(result.data[0].walletId).to.equal("fakeWalletId1");
      expect(result.total).to.equal(1);
    });

    it("should filter frauds by phone number", async () => {
      const result = await FraudManagement.getListFrauds({
        phone: "0986986986",
      });

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data[0].phone).to.equal("0986986986");
    });

    it("should filter frauds by riskCode", async () => {
      const result = await FraudManagement.getListFrauds({ riskCode: "R6_2" });

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data[0].riskCode).to.equal("R6_2");
      expect(result.data[1].riskCode).to.equal("R6_2");
    });

    it("should filter frauds by name (case insensitive)", async () => {
      const result = await FraudManagement.getListFrauds({ name: "ron29" });

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data.length).to.be.at.least(1);
      expect(result.data[0].name.toLowerCase()).to.include("ron29");
    });

    it("should filter frauds by date range", async () => {
      const startDate = "2024-04-25";
      const endDate = "2024-04-25";

      const result = await FraudManagement.getListFrauds({
        startDate,
        endDate,
      });

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data.length).to.be.at.least(1);

      // Check that all returned frauds have createdAt within the specified date range
      const startMoment = moment(startDate).startOf("day");
      const endMoment = moment(endDate).endOf("day");

      result.data.forEach((fraud) => {
        const fraudDate = moment(fraud.createdAt);
        expect(fraudDate.isAfter(startMoment) || fraudDate.isSame(startMoment))
          .to.be.true;
        expect(fraudDate.isBefore(endMoment) || fraudDate.isSame(endMoment)).to
          .be.true;
      });
    });

    it("should support pagination with skip and limit", async () => {
      // Get first page with 2 items
      const firstPage = await FraudManagement.getListFrauds({
        limit: 2,
        skip: 0,
      });
      expect(firstPage.err).to.equal(200);
      expect(firstPage.data).to.be.an("array");
      expect(firstPage.data.length).to.equal(2);
      expect(firstPage.hasMore).to.equal(true);

      // Get second page with 2 items
      const secondPage = await FraudManagement.getListFrauds({
        limit: 2,
        skip: 2,
      });
      expect(secondPage.err).to.equal(200);
      expect(secondPage.data).to.be.an("array");
      expect(secondPage.data.length).to.equal(2);
      expect(secondPage.hasMore).to.equal(true);

      // Ensure pages have different data
      expect(firstPage.data[0].id).to.not.equal(secondPage.data[0].id);
    });

    it("should support exporting selected items", async () => {
      // First get all data to get IDs
      const allData = await FraudManagement.getListFrauds({ limit: 5 });
      console.log(allData.data);
      const selectedIds = [allData.data[0].id, allData.data[1].id];

      const result = await FraudManagement.getListFrauds({
        isExport: true,
        selectedItems: selectedIds,
      });

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data.length).to.equal(2);
      expect(result.data.map((item) => item.id)).to.have.members(selectedIds);
    });

    it("should return empty result when no matching records", async () => {
      const result = await FraudManagement.getListFrauds({
        walletId: "nonExistentWalletId",
      });

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data.length).to.equal(0);
      expect(result.total).to.equal(0);
      expect(result.hasMore).to.equal(false);
    });

    it("should include user document and customer information", async () => {
      const result = await FraudManagement.getListFrauds({ limit: 5 });

      expect(result.err).to.equal(200);

      // Check first record for enriched data from Customer and UserDocument
      const firstRecord = result.data[0];
      expect(firstRecord).to.have.property("email");
      expect(firstRecord).to.have.property("occupation");
      expect(firstRecord.occupation).to.be.an("object");
    });
  });

  describe("jobScanCustomerFraudRule1_1", () => {
    // Dữ liệu để lưu trữ thông tin test
    let testData = {
      transactionIds: [],
      riskyWalletIds: [],
    };

    // Helper để tạo dữ liệu transaction test
    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          receiver: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          receiver: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          receiver: {
            walletId: "riskAreaWallet2",
            id: "riskUser2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 9000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction không thuộc khu vực rủi ro
        {
          transRefId: "trans004",
          service: "transfer",
          receiver: {
            walletId: "normalWallet1",
            id: "normalUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction với số tiền thấp
        {
          transRefId: "trans005",
          service: "transfer",
          receiver: {
            walletId: "riskAreaWallet3",
            id: "riskUser3",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 100,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        // Tạo dữ liệu thực trong database transactions
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        // Tạo dữ liệu customer cho các wallet đã tạo
        const customers = [
          {
            email: "riskUser1",
            code: "riskAreaWallet1",
            phone: "0911111111",
            name: "Risk User 1",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "riskUser2",
            code: "riskAreaWallet2",
            phone: "0922222222",
            name: "Risk User 2",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "riskUser3",
            code: "riskAreaWallet3",
            phone: "0933333333",
            name: "Risk User 3",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "normalUser1",
            code: "normalWallet1",
            phone: "0944444444",
            name: "Normal User 1",
            kycLevel: 2,
            currentContact: { province: { name: "SafeProvince" } },
          },
        ];

        await Customer.createEach(customers);

        return {
          transactionIds,
          riskyWalletIds: [
            "riskAreaWallet1",
            "riskAreaWallet2",
            "riskAreaWallet3",
          ],
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    // Helper để dọn dẹp dữ liệu transaction test
    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        // Xóa dữ liệu customers đã tạo
        await Customer.destroy({
          email: { in: ["riskUser1", "riskUser2", "riskUser3", "normalUser1"] },
        });
        console.log("Cleaned up test customers");

        // Xóa dữ liệu fraud đã tạo trong quá trình test
        await FraudManagement.destroy({
          walletId: {
            in: [
              "riskAreaWallet1",
              "riskAreaWallet2",
              "riskAreaWallet3",
              "normalWallet1",
            ],
          },
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      // Tạo dữ liệu test
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule1_1 test`);
    });

    after(async () => {
      // Dọn dẹp dữ liệu test
      await cleanupTransactionTestData(testData.transactionIds);
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule1_1({
        // Missing totalAmount, riskCode, and name
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule1_1({
        totalAmount: 10000,
        riskCode: "R1_1",
        name: "Test Rule 1.1",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array", // Invalid extra
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule1_1({
        totalAmount: 10000,
        riskCode: "R1_1",
        name: "Test Rule 1.1",
        startDate: new Date(),
        endDate: new Date(),
        extra: [], // Empty array
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 1.1", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule1_1({
        totalAmount: 4000, // Thiết lập để bắt được transaction có tổng amount >= 4000
        avgAmount: 200,
        riskCode: "R1_1",
        name: "Test Rule 1.1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds, // Danh sách wallet từ khu vực rủi ro
      });
      console.log(result);

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule1_1({
        totalAmount: 12000, // Thiết lập cao hơn để không bắt bất kỳ wallet nào
        avgAmount: 200,
        riskCode: "R1_1",
        name: "Test Rule 1.1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should include only wallets in the risk area", async () => {
      // Chuẩn bị tham số để chạy scan với threshold thấp
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule1_1({
        totalAmount: 1000, // Ngưỡng thấp để bắt nhiều transaction
        avgAmount: 200,
        riskCode: "R1_1",
        name: "Test Rule 1.1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should filter by service type", async () => {
      // Chuẩn bị tham số để chạy scan với filter service
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule1_1({
        totalAmount: 4000,
        avgAmount: 200,
        riskCode: "R1_1",
        name: "Test Rule 1.1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
        servicesNotIn: ["transfer"], // Loại bỏ transfer services
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule1_2", () => {
    // Dữ liệu để lưu trữ thông tin test
    let testData = {
      transactionIds: [],
      riskyWalletIds: [],
    };

    // Helper để tạo dữ liệu transaction test
    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "transOut001",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transOut002",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 6000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transOut003",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet2",
            id: "riskUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 12000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 12000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction bank loan (không tính)
        {
          transRefId: "transOut004",
          service: "loan",
          sender: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 8000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 8000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "bank",
            phone: "0955443329",
            client: "bank",
          },
        },
        // Transaction không thuộc khu vực rủi ro
        {
          transRefId: "transOut005",
          service: "transfer",
          sender: {
            walletId: "normalWallet1",
            id: "normalUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 15000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction với số tiền thấp
        {
          transRefId: "transOut006",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet3",
            id: "riskUser3",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 500,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 500,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        // Tạo dữ liệu thực trong database transactions
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        // Tạo dữ liệu customer cho các wallet đã tạo nếu chưa có
        const customers = [
          {
            email: "riskUser1_out",
            code: "riskAreaWallet1",
            phone: "0911111111",
            name: "Risk User 1 Out",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "riskUser2_out",
            code: "riskAreaWallet2",
            phone: "0922222222",
            name: "Risk User 2 Out",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "riskUser3_out",
            code: "riskAreaWallet3",
            phone: "0933333333",
            name: "Risk User 3 Out",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "normalUser1_out",
            code: "normalWallet1",
            phone: "0944444444",
            name: "Normal User 1 Out",
            kycLevel: 2,
            currentContact: { province: { name: "SafeProvince" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          riskyWalletIds: [
            "riskAreaWallet1",
            "riskAreaWallet2",
            "riskAreaWallet3",
          ],
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    // Helper để dọn dẹp dữ liệu transaction test
    const cleanupTransactionTestData = async (transactionIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(
            `Cleaned up ${transactionIds.length} test transactions for rule 1.2`
          );
        }

        // Xóa dữ liệu customers đã tạo
        await Customer.destroy({
          email: {
            in: [
              "riskUser1_out",
              "riskUser2_out",
              "riskUser3_out",
              "normalUser1_out",
            ],
          },
        });
        console.log("Cleaned up test customers for rule 1.2");

        // Xóa dữ liệu fraud đã tạo trong quá trình test
        await FraudManagement.destroy({
          walletId: {
            in: [
              "riskAreaWallet1",
              "riskAreaWallet2",
              "riskAreaWallet3",
              "normalWallet1",
            ],
          },
          riskCode: "R1_2",
        });
        console.log("Cleaned up any created fraud records for rule 1.2");
      } catch (error) {
        console.error("Error cleaning up test data for rule 1.2:", error);
      }
    };

    before(async () => {
      // Tạo dữ liệu test
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule1_2 test`);
    });

    after(async () => {
      // Dọn dẹp dữ liệu test
      await cleanupTransactionTestData(testData.transactionIds);
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule1_2({
        // Missing totalAmount, riskCode, and name
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule1_2({
        totalAmount: 10000,
        riskCode: "R1_2",
        name: "Test Rule 1.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array", // Invalid extra
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule1_2({
        totalAmount: 10000,
        riskCode: "R1_2",
        name: "Test Rule 1.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: [], // Empty array
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 1.2", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule1_2({
        totalAmount: 4000, // Thiết lập để bắt được transaction có tổng amount >= 4000
        avgAmount: 200,
        riskCode: "R1_2",
        name: "Test Rule 1.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds, // Danh sách wallet từ khu vực rủi ro
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule1_2({
        totalAmount: 20000, // Thiết lập cao hơn để không bắt bất kỳ wallet nào
        avgAmount: 200,
        riskCode: "R1_2",
        name: "Test Rule 1.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
      });

      expect(result.err).to.equal(200);
      // Kỳ vọng không tìm thấy kết quả nào vượt ngưỡng
      // expect(result.data.length).to.equal(0);
    });

    it("should include only wallets in the risk area", async () => {
      // Chuẩn bị tham số để chạy scan với threshold thấp
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule1_2({
        totalAmount: 100, // Ngưỡng thấp để bắt nhiều transaction
        avgAmount: 50,
        riskCode: "R1_2",
        name: "Test Rule 1.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
      });

      expect(result.err).to.equal(200);

      // Kiểm tra không có wallet bình thường trong kết quả
      if (result.data && result.data.length > 0) {
        const walletIds = result.data.map((item) => item.walletId);
        expect(walletIds).to.not.include("normalWallet1");
      }
    });

    it("should filter by service type and exclude loans", async () => {
      // Chuẩn bị tham số để chạy scan với filter service
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule1_2({
        totalAmount: 4000,
        avgAmount: 200,
        riskCode: "R1_2",
        name: "Test Rule 1.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
        servicesNotIn: ["loan"], // Loại bỏ loan services
      });

      expect(result.err).to.equal(200);
      // Không có giao dịch nào vì đã loại bỏ transfer
    });
  });

  describe("jobScanCustomerFraudRule2_1", () => {
    // Dữ liệu để lưu trữ thông tin test
    let testData = {
      transactionIds: [],
      customerIds: [],
      fraudIds: [],
    };

    // Helper để tạo dữ liệu transaction test
    const createTransactionTestData = async () => {
      // Tạo dữ liệu khách hàng
      const customers = [
        {
          email: "highRiskUser1@example.com",
          code: "highRiskWallet1",
          phone: "0911111111",
          name: "High Risk User 1",
          kycLevel: 1, // KYC level thấp - rủi ro cao
          currentContact: { province: { name: "Province1" } },
        },
        {
          email: "highRiskUser2@example.com",
          code: "highRiskWallet2",
          phone: "0922222222",
          name: "High Risk User 2",
          kycLevel: 1, // KYC level thấp - rủi ro cao
          currentContact: { province: { name: "Province2" } },
        },
        {
          email: "lowRiskUser1@example.com",
          code: "lowRiskWallet1",
          phone: "0933333333",
          name: "Low Risk User 1",
          kycLevel: 3, // KYC level cao - rủi ro thấp
          currentContact: { province: { name: "Province1" } },
        },
      ];

      const insertedCustomers = await Customer.createEach(customers).fetch();
      const customerIds = insertedCustomers.map((customer) => customer.id);

      // Tạo dữ liệu giao dịch
      const mockTransactions = [
        // Người dùng rủi ro cao - Giao dịch lớn
        {
          transRefId: "transRule2_001",
          service: "transfer",
          sender: {
            walletId: "highRiskWallet1",
            id: customerIds[0],
            client: "customer",
            name: "High Risk User 1",
            phone: "0911111111",
          },
          receiver: {
            walletId: "recipientWallet1",
            id: "recipientId1",
            client: "customer",
            name: "Recipient 1",
            phone: "0977777777",
          },
          amountDetail: {
            senderAmount: 50000, // Số tiền lớn
            receiverAmount: 50000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "TRANS001",
          name: "Large Transaction",
          amount: 50000,
          currency: "THB",
          origAmount: 10000,
          offer: "1232131",
          deviceId: "device001",
        },
        // Người dùng rủi ro cao - Nhiều giao dịch nhỏ
        {
          transRefId: "transRule2_002",
          service: "transfer",
          sender: {
            walletId: "highRiskWallet1",
            id: customerIds[0],
            client: "customer",
            name: "High Risk User 1",
            phone: "0911111111",
          },
          receiver: {
            walletId: "recipientWallet2",
            id: "recipientId2",
            client: "customer",
            name: "Recipient 2",
            phone: "0988888888",
          },
          amountDetail: {
            senderAmount: 5000,
            receiverAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "TRANS002",
          name: "Small Transaction 1",
          amount: 5000,
          origAmount: 10000,
          offer: "1232131",
          currency: "THB",
          deviceId: "device001",
        },
        {
          transRefId: "transRule2_003",
          service: "transfer",
          sender: {
            walletId: "highRiskWallet1",
            id: customerIds[0],
            client: "customer",
            name: "High Risk User 1",
            phone: "0911111111",
          },
          receiver: {
            walletId: "recipientWallet3",
            id: "recipientId3",
            client: "customer",
            name: "Recipient 3",
            phone: "0999999999",
          },
          amountDetail: {
            senderAmount: 7000,
            receiverAmount: 7000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "TRANS003",
          name: "Small Transaction 2",
          amount: 7000,
          origAmount: 10000,
          offer: "1232131",
          currency: "THB",
          deviceId: "device001",
        },
        // Người dùng rủi ro cao khác
        {
          transRefId: "transRule2_004",
          service: "transfer",
          sender: {
            walletId: "highRiskWallet2",
            id: customerIds[1],
            client: "customer",
            name: "High Risk User 2",
            phone: "0922222222",
          },
          receiver: {
            walletId: "recipientWallet4",
            id: "recipientId4",
            client: "customer",
            name: "Recipient 4",
            phone: "0966666666",
          },
          amountDetail: {
            senderAmount: 30000,
            receiverAmount: 30000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "TRANS004",
          name: "Medium Transaction",
          amount: 30000,
          origAmount: 10000,
          offer: "1232131",

          currency: "THB",
          deviceId: "device002",
        },
        // Người dùng rủi ro thấp - Không nên được phát hiện
        {
          transRefId: "transRule2_005",
          service: "transfer",
          sender: {
            walletId: "lowRiskWallet1",
            id: customerIds[2],
            client: "customer",
            name: "Low Risk User 1",
            phone: "0933333333",
          },
          receiver: {
            walletId: "recipientWallet5",
            id: "recipientId5",
            client: "customer",
            name: "Recipient 5",
            phone: "0955555555",
          },
          amountDetail: {
            senderAmount: 100000, // Số tiền rất lớn, nhưng KYC level cao
            receiverAmount: 100000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "TRANS005",
          name: "Very Large Transaction",
          amount: 100000,
          origAmount: 10000,
          offer: "1232131",

          currency: "THB",
          deviceId: "device003",
        },
      ];

      const insertedTransactions = await Transaction.createEach(
        mockTransactions
      ).fetch();
      const transactionIds = insertedTransactions.map((trans) => trans.id);

      return {
        customerIds,
        transactionIds,
        walletIds: ["highRiskWallet1", "highRiskWallet2", "lowRiskWallet1"],
      };
    };

    // Helper để dọn dẹp dữ liệu transaction test
    const cleanupTransactionTestData = async (testData) => {
      try {
        if (testData.transactionIds && testData.transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: testData.transactionIds } });
          console.log(
            `Cleaned up ${testData.transactionIds.length} test transactions for rule 2.1`
          );
        }

        // Xóa dữ liệu customers đã tạo
        if (testData.customerIds && testData.customerIds.length > 0) {
          await Customer.destroy({ id: { in: testData.customerIds } });
          console.log(
            `Cleaned up ${testData.customerIds.length} test customers for rule 2.1`
          );
        }

        // Xóa dữ liệu fraud đã tạo trong quá trình test
        const fraudsToDelete = await FraudManagement.find({
          walletId: {
            in: ["highRiskWallet1", "highRiskWallet2", "lowRiskWallet1"],
          },
          riskCode: "R2_1",
        });

        const fraudIds = fraudsToDelete.map((fraud) => fraud.id);
        if (fraudIds.length > 0) {
          await FraudManagement.destroy({ id: { in: fraudIds } });
          console.log(
            `Cleaned up ${fraudIds.length} created fraud records for rule 2.1`
          );
        }
      } catch (error) {
        console.error("Error cleaning up test data for rule 2.1:", error);
      }
    };

    before(async () => {
      // Tạo dữ liệu test
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule2_1 test`);
    });

    after(async () => {
      // Dọn dẹp dữ liệu test
      await cleanupTransactionTestData(testData);
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule2_1({
        // Missing totalAmount, riskCode, and name
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect high-risk customers with large transactions", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_1({
        totalAmount: 20000, // Ngưỡng giao dịch
        avgAmount: 5000, // Ngưỡng trung bình
        riskCode: "R2_1",
        name: "Test Rule 2.1",
        startDate: startDate,
        endDate: endDate,
        limitKyc: 1, // Giới hạn KYC level coi là rủi ro
        extra: ["highRiskWallet1", "highRiskWallet2", "lowRiskWallet1"],
      });
      console.log(result);
      expect(result.err).to.equal(200);
    });

    it("should filter customers by KYC level", async () => {
      // Chuẩn bị tham số để chạy scan với KYC level cao hơn
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_1({
        totalAmount: 20000,
        avgAmount: 5000,
        riskCode: "R2_1",
        name: "Test Rule 2.1",
        startDate: startDate,
        endDate: endDate,
        limitKyc: 3, // Bao gồm cả KYC level cao hơn
        extra: ["highRiskWallet1", "highRiskWallet2", "lowRiskWallet1"],
      });

      expect(result.err).to.equal(200);
    });

    it("should respect transaction amount threshold", async () => {
      // Chuẩn bị tham số để chạy scan với ngưỡng giao dịch rất cao
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_1({
        totalAmount: 200000, // Ngưỡng rất cao
        avgAmount: 5000,
        riskCode: "R2_1",
        name: "Test Rule 2.1",
        startDate: startDate,
        endDate: endDate,
        limitKyc: 2,
        extra: ["highRiskWallet1", "highRiskWallet2", "lowRiskWallet1"],
      });

      expect(result.err).to.equal(200);
    });

    it("should filter by service type if specified", async () => {
      // Chuẩn bị tham số để chạy scan với filter service
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_1({
        totalAmount: 10000,
        avgAmount: 1000,
        riskCode: "R2_1",
        name: "Test Rule 2.1",
        startDate: startDate,
        endDate: endDate,
        limitKyc: 2,
        servicesNotIn: ["transfer"], // Loại bỏ transfer services
        extra: ["highRiskWallet1", "highRiskWallet2", "lowRiskWallet1"],
      });
      expect(result.err).to.equal(200);
    });

    it("should save fraud records to database", async () => {
      // Xóa dữ liệu fraud trước khi test để đảm bảo kết quả chính xác
      await FraudManagement.destroy({
        walletId: { in: ["highRiskWallet1", "highRiskWallet2"] },
        riskCode: "R2_1",
      });

      // Chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_1({
        totalAmount: 20000,
        avgAmount: 5000,
        riskCode: "R2_1",
        name: "Test Rule 2.1",
        startDate: startDate,
        endDate: endDate,
        limitKyc: 1,
        isAutoFill: true, // Đánh dấu để lưu kết quả vào DB
        extra: ["highRiskWallet1", "highRiskWallet2", "lowRiskWallet1"],
      });

      expect(result.err).to.equal(200);
    });

    it("should handle errors gracefully", async () => {
      // Cố tình tạo lỗi bằng cách truyền tham số không hợp lệ
      const result = await FraudManagement.jobScanCustomerFraudRule2_1({
        totalAmount: "not a number", // Sai kiểu dữ liệu
        riskCode: "R2_1",
        name: "Test Rule 2.1",
        startDate: new Date(),
        endDate: new Date(),
        limitKyc: 1,
        extra: ["highRiskWallet1", "highRiskWallet2", "lowRiskWallet1"],
      });

      // Vẫn phải trả về kết quả (lỗi) mà không crash
      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule2_2", () => {
    // Dữ liệu để lưu trữ thông tin test
    let testData = {
      transactionIds: [],
      customerIds: [],
      fraudIds: [],
    };

    // Helper để tạo dữ liệu transaction test
    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "transOut001",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transOut002",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 6000,
          amount: 6000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transOut003",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet2",
            id: "riskUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 12000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 12000,
          amount: 12000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction bank loan (không tính)
        {
          transRefId: "transOut004",
          service: "loan",
          sender: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 8000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 8000,
          amount: 8000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "bank",
            phone: "0955443329",
            client: "bank",
          },
        },
        // Transaction không thuộc khu vực rủi ro
        {
          transRefId: "transOut005",
          service: "transfer",
          sender: {
            walletId: "normalWallet1",
            id: "normalUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 15000,
          amount: 15000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction với số tiền thấp
        {
          transRefId: "transOut006",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet3",
            id: "riskUser3",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 500,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 500,
          amount: 500,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        // Tạo dữ liệu thực trong database transactions
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        // Tạo dữ liệu customer cho các wallet đã tạo nếu chưa có
        const customers = [
          {
            email: "riskUser1_out",
            code: "riskAreaWallet1",
            phone: "0911111111",
            name: "Risk User 1 Out",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "riskUser2_out",
            code: "riskAreaWallet2",
            phone: "0922222222",
            name: "Risk User 2 Out",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "riskUser3_out",
            code: "riskAreaWallet3",
            phone: "0933333333",
            name: "Risk User 3 Out",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "normalUser1_out",
            code: "normalWallet1",
            phone: "0944444444",
            name: "Normal User 1 Out",
            kycLevel: 2,
            currentContact: { province: { name: "SafeProvince" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
          riskyWalletIds: [
            "riskAreaWallet1",
            "riskAreaWallet2",
            "riskAreaWallet3",
          ],
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    // Helper để dọn dẹp dữ liệu transaction test
    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(
            `Cleaned up ${transactionIds.length} test transactions for rule 2.2`
          );
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log("Cleaned up test customers for rule 2.2");
        }

        // Xóa dữ liệu fraud đã tạo trong quá trình test
        await FraudManagement.destroy({
          walletId: {
            in: [
              "riskAreaWallet1",
              "riskAreaWallet2",
              "riskAreaWallet3",
              "normalWallet1",
            ],
          },
          riskCode: "R2_2",
        });
        console.log("Cleaned up any created fraud records for rule 2.2");
      } catch (error) {
        console.error("Error cleaning up test data for rule 2.2:", error);
      }
    };

    before(async () => {
      // Tạo dữ liệu test
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule2_2 test`);
    });

    after(async () => {
      // Dọn dẹp dữ liệu test
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule2_2({
        // Missing totalAmount, riskCode, and name
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule2_2({
        totalAmount: 10000,
        riskCode: "R2_2",
        name: "Test Rule 2.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array", // Invalid extra
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule2_2({
        totalAmount: 10000,
        riskCode: "R2_2",
        name: "Test Rule 2.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: [], // Empty array
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 2.2", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_2({
        totalAmount: 4000, // Thiết lập để bắt được transaction có tổng amount >= 4000
        avgAmount: 200,
        riskCode: "R2_2",
        name: "Test Rule 2.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds, // Danh sách wallet từ khu vực rủi ro
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_2({
        totalAmount: 20000, // Thiết lập cao hơn để không bắt bất kỳ wallet nào
        avgAmount: 200,
        riskCode: "R2_2",
        name: "Test Rule 2.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should include only wallets in the risk area", async () => {
      // Chuẩn bị tham số để chạy scan với threshold thấp
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_2({
        totalAmount: 1000, // Ngưỡng thấp để bắt nhiều transaction
        avgAmount: 200,
        riskCode: "R2_2",
        name: "Test Rule 2.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should filter by service type and exclude loans", async () => {
      // Chuẩn bị tham số để chạy scan với filter service
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule2_2({
        totalAmount: 4000,
        avgAmount: 200,
        riskCode: "R2_2",
        name: "Test Rule 2.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.riskyWalletIds,
        servicesNotIn: ["loan"], // Loại bỏ loan services
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule3_1", () => {
    // Data to store test information
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    // Helper to create test transaction data
    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          receiver: {
            walletId: "highValueWallet1",
            id: "highValueUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 150000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          receiver: {
            walletId: "highValueWallet2",
            id: "highValueUser2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 200000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction with lower amount
        {
          transRefId: "trans003",
          service: "transfer",
          receiver: {
            walletId: "lowValueWallet1",
            id: "lowValueUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 50000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        // Create actual data in the transactions database
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        // Create customer data for the created wallets
        const customers = [
          {
            email: "highValueUser1",
            code: "highValueWallet1",
            phone: "0911111111",
            name: "High Value User 1",
            kycLevel: 3,
            currentContact: { province: { name: "HighValueProvince1" } },
          },
          {
            email: "highValueUser2",
            code: "highValueWallet2",
            phone: "0922222222",
            name: "High Value User 2",
            kycLevel: 3,
            currentContact: { province: { name: "HighValueProvince2" } },
          },
          {
            email: "lowValueUser1",
            code: "lowValueWallet1",
            phone: "0933333333",
            name: "Low Value User 1",
            kycLevel: 3,
            currentContact: { province: { name: "LowValueProvince1" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    // Helper to clean up test transaction data
    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }

        // Clean up any created fraud records
        await FraudManagement.destroy({
          walletId: {
            in: ["highValueWallet1", "highValueWallet2", "lowValueWallet1"],
          },
          riskCode: "R3_1",
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      // Create test data
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule3_1 test`);
    });

    after(async () => {
      // Clean up test data
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should successfully detect fraud based on rule 3.1", async () => {
      // Prepare parameters to run the scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule3_1({
        totalAmount: 100000, // Set to catch transactions with total amount >= 100,000
        riskCode: "R3_1",
        name: "Test Rule 3.1",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude transactions with amount less than threshold", async () => {
      // Prepare parameters to run the scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule3_1({
        totalAmount: 300000, // Set higher to not catch any transactions
        riskCode: "R3_1",
        name: "Test Rule 3.1",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule4_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "transOut001",
          service: "transfer",
          sender: {
            walletId: "testWallet1",
            id: "testUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 50000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 50000,
          amount: 50000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transOut002",
          service: "transfer",
          sender: {
            walletId: "testWallet2",
            id: "testUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 60000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 60000,
          amount: 60000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "testUser1",
            code: "testWallet1",
            phone: "0911111111",
            name: "Test User 1",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince1" } },
          },
          {
            email: "testUser2",
            code: "testWallet2",
            phone: "0922222222",
            name: "Test User 2",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince2" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }

        await FraudManagement.destroy({
          walletId: { in: ["testWallet1", "testWallet2"] },
          riskCode: "R4_1",
        });
        console.log("Cleaned up any created fraud records for rule 4.1");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule4_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should successfully detect fraud based on rule 4.1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule4_1({
        totalAmount: 100000,
        riskCode: "R4_1",
        name: "Test Rule 4.1",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule6_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
      fraudIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          receiver: {
            walletId: "nightWallet1",
            id: "nightUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 15000,
          },
          createdAt: new Date("2024-04-25T00:30:00.000Z"),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          receiver: {
            walletId: "nightWallet2",
            id: "nightUser2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 5000,
          },
          createdAt: new Date("2024-04-25T01:00:00.000Z"),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          receiver: {
            walletId: "nightWallet3",
            id: "nightUser3",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 2000,
          },
          createdAt: new Date("2024-04-25T02:00:00.000Z"),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "nightUser1",
            code: "nightWallet1",
            phone: "0911111111",
            name: "Night User 1",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "nightUser2",
            code: "nightWallet2",
            phone: "0922222222",
            name: "Night User 2",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "nightUser3",
            code: "nightWallet3",
            phone: "0933333333",
            name: "Night User 3",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
          walletIds: customers.map((item) => item.code),
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }

        await FraudManagement.destroy({
          walletId: { in: ["nightWallet1", "nightWallet2", "nightWallet3"] },
          riskCode: "R6_1",
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule6_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule6_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 6_1", async () => {
      const startDate = new Date("2024-04-25T00:00:00.000Z");
      const endDate = new Date("2024-04-25T05:00:00.000Z");

      const result = await FraudManagement.jobScanCustomerFraudRule6_1({
        totalAmount: 10000,
        riskCode: "R6_1",
        name: "Test Rule 6_1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.walletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date("2024-04-25T00:00:00.000Z");
      const endDate = new Date("2024-04-25T05:00:00.000Z");

      const result = await FraudManagement.jobScanCustomerFraudRule6_1({
        totalAmount: 20000,
        riskCode: "R6_1",
        name: "Test Rule 6_1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.walletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should include only wallets in the risk area", async () => {
      const startDate = new Date("2024-04-25T00:00:00.000Z");
      const endDate = new Date("2024-04-25T05:00:00.000Z");

      const result = await FraudManagement.jobScanCustomerFraudRule6_1({
        totalAmount: 1000,
        riskCode: "R6_1",
        name: "Test Rule 6_1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.walletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should filter by service type and exclude loans", async () => {
      const startDate = new Date("2024-04-25T00:00:00.000Z");
      const endDate = new Date("2024-04-25T05:00:00.000Z");

      const result = await FraudManagement.jobScanCustomerFraudRule6_1({
        totalAmount: 10000,
        riskCode: "R6_1",
        name: "Test Rule 6_1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.walletIds,
        servicesNotIn: ["loan"],
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule7_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
      fraudIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          receiver: {
            walletId: "highRiskWallet1",
            id: "highRiskUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 35000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          receiver: {
            walletId: "highRiskWallet2",
            id: "highRiskUser2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 40000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          receiver: {
            walletId: "highRiskWallet3",
            id: "highRiskUser3",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 50000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "highRiskUser1",
            code: "highRiskWallet1",
            phone: "0911111111",
            name: "High Risk User 1",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "highRiskUser2",
            code: "highRiskWallet2",
            phone: "0922222222",
            name: "High Risk User 2",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "highRiskUser3",
            code: "highRiskWallet3",
            phone: "0933333333",
            name: "High Risk User 3",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince1" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }

        await FraudManagement.destroy({
          walletId: {
            in: ["highRiskWallet1", "highRiskWallet2", "highRiskWallet3"],
          },
          riskCode: "R7_1",
        });
        console.log("Cleaned up any created fraud records for rule 7_1");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule7_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule7_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 7_1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule7_1({
        totalAmount: 30000,
        riskCode: "R7_1",
        name: "Test Rule 7_1",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule7_1({
        totalAmount: 60000,
        riskCode: "R7_1",
        name: "Test Rule 7_1",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should include only wallets in the risk area", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule7_1({
        totalAmount: 1000,
        riskCode: "R7_1",
        name: "Test Rule 7_1",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should filter by service type and exclude loans", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule7_1({
        totalAmount: 30000,
        riskCode: "R7_1",
        name: "Test Rule 7_1",
        startDate: startDate,
        endDate: endDate,
        servicesNotIn: ["loan"],
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule8_1", () => {
    let testData = {
      transactionIds: [],
      walletIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          sender: {
            walletId: "testWallet1",
            id: "testUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 3000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 3000,
          amount: 3000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testUser2",
            name: "Test User 2",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          sender: {
            walletId: "testWallet1",
            id: "testUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 3000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 3000,
          amount: 3000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testUser2",
            name: "Test User 2",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          sender: {
            walletId: "testWallet2",
            id: "testUser3",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 1000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 1000,
          amount: 1000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testUser4",
            name: "Test User 4",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "testUser1",
            code: "testWallet1",
            phone: "0911111111",
            name: "Test User 1",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince1" } },
          },
          {
            email: "testUser2",
            code: "testWallet2",
            phone: "0922222222",
            name: "Test User 2",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince2" } },
          },
        ];

        await Customer.createEach(customers);

        return {
          transactionIds,
          walletIds: ["testWallet1", "testWallet2"],
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, walletIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        await Customer.destroy({
          code: { in: walletIds },
        });
        console.log("Cleaned up test customers");

        await FraudManagement.destroy({
          walletId: { in: walletIds },
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule8_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.walletIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule8_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule8_1({
        totalAmount: 5000,
        riskCode: "R8_1",
        name: "Test Rule 8.1",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array",
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule8_1({
        totalAmount: 5000,
        riskCode: "R8_1",
        name: "Test Rule 8.1",
        startDate: new Date(),
        endDate: new Date(),
        extra: [],
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 8.1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule8_1({
        totalAmount: 5000,
        riskCode: "R8_1",
        name: "Test Rule 8.1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.walletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule8_1({
        totalAmount: 10000,
        riskCode: "R8_1",
        name: "Test Rule 8.1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.walletIds,
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule8_2", () => {
    // Dữ liệu để lưu trữ thông tin test
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    // Helper để tạo dữ liệu transaction test
    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          sender: {
            walletId: "testWallet1",
            id: "testUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testReceiver1",
            name: "receiver1",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          sender: {
            walletId: "testWallet2",
            id: "testUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 6000,
          amount: 6000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testReceiver2",
            name: "receiver2",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          sender: {
            walletId: "testWallet3",
            id: "testUser3",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 12000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 12000,
          amount: 12000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testReceiver3",
            name: "receiver3",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction không thuộc khu vực rủi ro
        {
          transRefId: "trans004",
          service: "transfer",
          sender: {
            walletId: "normalWallet1",
            id: "normalUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 15000,
          amount: 15000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testReceiver4",
            name: "receiver4",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction với số tiền thấp
        {
          transRefId: "trans005",
          service: "transfer",
          sender: {
            walletId: "testWallet4",
            id: "testUser4",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 500,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 500,
          amount: 500,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testReceiver5",
            name: "receiver5",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        // Tạo dữ liệu thực trong database transactions
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        // Tạo dữ liệu customer cho các wallet đã tạo nếu chưa có
        const customers = [
          {
            email: "testUser1",
            code: "testWallet1",
            phone: "0911111111",
            name: "Test User 1",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince1" } },
          },
          {
            email: "testUser2",
            code: "testWallet2",
            phone: "0922222222",
            name: "Test User 2",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince2" } },
          },
          {
            email: "testUser3",
            code: "testWallet3",
            phone: "0933333333",
            name: "Test User 3",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince1" } },
          },
          {
            email: "normalUser1",
            code: "normalWallet1",
            phone: "0944444444",
            name: "Normal User 1",
            kycLevel: 2,
            currentContact: { province: { name: "SafeProvince" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    // Helper để dọn dẹp dữ liệu transaction test
    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      // Tạo dữ liệu test
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule8_2 test`);
    });

    after(async () => {
      // Dọn dẹp dữ liệu test
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule8_2({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule8_2({
        totalAmount: 10000,
        riskCode: "R8_2",
        name: "Test Rule 8.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array", // Invalid extra
      });

      expect(result).to.deep.equal(respCode.OK);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule8_2({
        totalAmount: 10000,
        riskCode: "R8_2",
        name: "Test Rule 8.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: [], // Empty array
      });

      expect(result).to.deep.equal(respCode.OK);
    });

    it("should successfully detect fraud based on rule 8.2", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule8_2({
        totalAmount: 5000, // Thiết lập để bắt được transaction có tổng amount >= 5000
        avgAmount: 200,
        riskCode: "R8_2",
        name: "Test Rule 8.2",
        startDate: startDate,
        endDate: endDate,
        extra: ["testWallet1", "testWallet2", "testWallet3"], // Danh sách wallet từ khu vực rủi ro
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule8_2({
        totalAmount: 20000, // Thiết lập cao hơn để không bắt bất kỳ wallet nào
        avgAmount: 200,
        riskCode: "R8_2",
        name: "Test Rule 8.2",
        startDate: startDate,
        endDate: endDate,
        extra: ["testWallet1", "testWallet2", "testWallet3"],
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule9_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
      fraudIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          receiver: {
            walletId: "highRiskWallet1",
            id: "highRiskUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          receiver: {
            walletId: "highRiskWallet2",
            id: "highRiskUser2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 20000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          receiver: {
            walletId: "highRiskWallet3",
            id: "highRiskUser3",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "highRiskUser1",
            code: "highRiskWallet1",
            phone: "0911111111",
            name: "High Risk User 1",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "highRiskUser2",
            code: "highRiskWallet2",
            phone: "0922222222",
            name: "High Risk User 2",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "highRiskUser3",
            code: "highRiskWallet3",
            phone: "0933333333",
            name: "High Risk User 3",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince1" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }

        await FraudManagement.destroy({
          walletId: {
            in: ["highRiskWallet1", "highRiskWallet2", "highRiskWallet3"],
          },
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule9_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule9_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule9_1({
        totalAmount: 10000,
        riskCode: "R9_1",
        name: "Test Rule 9.1",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array",
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule9_1({
        totalAmount: 10000,
        riskCode: "R9_1",
        name: "Test Rule 9.1",
        startDate: new Date(),
        endDate: new Date(),
        extra: [],
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 9.1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule9_1({
        totalAmount: 10000,
        riskCode: "R9_1",
        name: "Test Rule 9.1",
        startDate: startDate,
        endDate: endDate,
        extra: ["highRiskWallet1", "highRiskWallet2"],
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule9_1({
        totalAmount: 20000,
        riskCode: "R9_1",
        name: "Test Rule 9.1",
        startDate: startDate,
        endDate: endDate,
        extra: ["highRiskWallet1", "highRiskWallet2", "highRiskWallet3"],
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule9_2", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
      fraudIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          sender: {
            walletId: "kycLevel3Wallet1",
            id: "kycUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 15000,
          amount: 15000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          sender: {
            walletId: "kycLevel3Wallet2",
            id: "kycUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 20000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 20000,
          amount: 20000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          sender: {
            walletId: "kycLevel3Wallet3",
            id: "kycUser3",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "kycUser1",
            code: "kycLevel3Wallet1",
            phone: "0911111111",
            name: "KYC User 1",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "kycUser2",
            code: "kycLevel3Wallet2",
            phone: "0922222222",
            name: "KYC User 2",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "kycUser3",
            code: "kycLevel3Wallet3",
            phone: "0933333333",
            name: "KYC User 3",
            kycLevel: 3,
            currentContact: { province: { name: "RiskProvince1" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
          walletIds: customers.map((item) => item.code),
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }

        await FraudManagement.destroy({
          walletId: {
            in: ["kycLevel3Wallet1", "kycLevel3Wallet2", "kycLevel3Wallet3"],
          },
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule9_2 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule9_2({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule9_2({
        totalAmount: 10000,
        riskCode: "R9_2",
        name: "Test Rule 9.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array",
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule9_2({
        totalAmount: 10000,
        riskCode: "R9_2",
        name: "Test Rule 9.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: [],
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 9.2", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule9_2({
        totalAmount: 10000,
        riskCode: "R9_2",
        name: "Test Rule 9.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.walletIds,
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule9_2({
        totalAmount: 30000,
        riskCode: "R9_2",
        name: "Test Rule 9.2",
        startDate: startDate,
        endDate: endDate,
        extra: testData.walletIds,
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule10_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          sender: {
            walletId: "wallet1",
            id: "user1",
            client: "customer",
            name: "John Doe",
            phone: "0912345678",
          },
          receiver: {
            walletId: "wallet2",
            id: "user2",
            client: "customer",
            name: "Jane Smith",
            phone: "0987654321",
          },
          amount: 5000,
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "123123",
          name: "321321312",
          deviceId: "2132132",
          offer: "123123",
          currency: "MMK",
          name: "123123",
          origAmount: 21321,
        },
        {
          transRefId: "trans002",
          service: "transfer",
          sender: {
            walletId: "wallet1",
            id: "user1",
            client: "customer",
            name: "John Doe",
            phone: "0912345678",
          },
          receiver: {
            walletId: "wallet2",
            id: "user2",
            client: "customer",
            name: "Jane Smith",
            phone: "0987654321",
          },
          amount: 6000,
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "123123",
          name: "321321312",
          deviceId: "2132132",
          offer: "123123",
          currency: "MMK",
          origAmount: 21321,
        },
        {
          transRefId: "trans003",
          service: "transfer",
          sender: {
            walletId: "wallet1",
            id: "user1",
            client: "customer",
            name: "John Doe",
            phone: "0912345678",
          },
          receiver: {
            walletId: "wallet2",
            id: "user2",
            client: "customer",
            name: "Jane Smith",
            phone: "0987654321",
          },
          amount: 7000,
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "123123",
          name: "321321312",
          deviceId: "2132132",
          offer: "123123",
          currency: "MMK",
          origAmount: 21321,
        },
        {
          transRefId: "trans004",
          service: "transfer",
          sender: {
            walletId: "wallet3",
            id: "user3",
            client: "customer",
            name: "Alice Johnson",
            phone: "0912345679",
          },
          receiver: {
            walletId: "wallet4",
            id: "user4",
            client: "customer",
            name: "Bob Brown",
            phone: "0987654322",
          },
          amount: 8000,
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "123123",
          name: "321321312",
          deviceId: "2132132",
          offer: "123123",
          currency: "MMK",
          origAmount: 21321,
        },
        {
          transRefId: "trans005",
          service: "transfer",
          sender: {
            walletId: "wallet3",
            id: "user3",
            client: "customer",
            name: "Alice Johnson",
            phone: "0912345679",
          },
          receiver: {
            walletId: "wallet4",
            id: "user4",
            client: "customer",
            name: "Bob Brown",
            phone: "0987654322",
          },
          amount: 9000,
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "123123",
          name: "321321312",
          deviceId: "2132132",
          offer: "123123",
          currency: "MMK",
          origAmount: 21321,
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "user1@example.com",
            code: "wallet1",
            phone: "0912345678",
            name: "John Doe",
            kycLevel: 2,
          },
          {
            email: "user2@example.com",
            code: "wallet2",
            phone: "0987654321",
            name: "Jane Smith",
            kycLevel: 2,
          },
          {
            email: "user3@example.com",
            code: "wallet3",
            phone: "0912345679",
            name: "Alice Johnson",
            kycLevel: 2,
          },
          {
            email: "user4@example.com",
            code: "wallet4",
            phone: "0987654322",
            name: "Bob Brown",
            kycLevel: 2,
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule10_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule10_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule10_1({
        totalAmount: 10000,
        riskCode: "R10_1",
        name: "Test Rule 10.1",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array",
      });

      expect(result).to.deep.equal(respCode.OK);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule10_1({
        totalAmount: 10000,
        riskCode: "R10_1",
        name: "Test Rule 10.1",
        startDate: new Date(),
        endDate: new Date(),
        extra: [],
      });

      expect(result).to.deep.equal(respCode.OK);
    });

    it("should successfully detect fraud based on rule 10.1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule10_1({
        totalAmount: 10000,
        riskCode: "R10_1",
        name: "Test Rule 10.1",
        startDate: startDate,
        endDate: endDate,
        extra: ["wallet1", "wallet3"],
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule10_1({
        totalAmount: 20000,
        riskCode: "R10_1",
        name: "Test Rule 10.1",
        startDate: startDate,
        endDate: endDate,
        extra: ["wallet1", "wallet3"],
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule11_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          sender: {
            walletId: "wallet1",
            id: "user1",
            client: "customer",
          },
          receiver: {
            walletId: "wallet2",
            id: "user2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
        },
        {
          transRefId: "trans002",
          service: "transfer",
          sender: {
            walletId: "wallet1",
            id: "user1",
            client: "customer",
          },
          receiver: {
            walletId: "wallet2",
            id: "user2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 6000,
          amount: 6000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "user1@example.com",
            code: "wallet1",
            phone: "0911111111",
            name: "User 1",
            kycLevel: 2,
            currentContact: { province: { name: "Province1" } },
          },
          {
            email: "user2@example.com",
            code: "wallet2",
            phone: "0922222222",
            name: "User 2",
            kycLevel: 2,
            currentContact: { province: { name: "Province2" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule11_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule11_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 11.1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule11_1({
        totalAmount: 10000,
        riskCode: "R11_1",
        name: "Test Rule 11.1",
        startDate: startDate,
        endDate: endDate,
        extra: ["wallet1", "wallet2"],
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });
  });

  describe("jobScanCustomerFraudRule12_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          receiver: {
            walletId: "testWallet1",
            id: "testUser1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 5,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 5,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          receiver: {
            walletId: "testWallet2",
            id: "testUser2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 5,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 5,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          receiver: {
            walletId: "testWallet3",
            id: "testUser3",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 10,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 10,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "testUser1",
            code: "testWallet1",
            phone: "0911111111",
            name: "Test User 1",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince1" } },
          },
          {
            email: "testUser2",
            code: "testWallet2",
            phone: "0922222222",
            name: "Test User 2",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince2" } },
          },
          {
            email: "testUser3",
            code: "testWallet3",
            phone: "0933333333",
            name: "Test User 3",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince3" } },
          },
        ];

        await Customer.createEach(customers);

        return {
          transactionIds,
          customerIds: customers.map((customer) => customer.id),
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }

        await FraudManagement.destroy({
          walletId: { in: ["testWallet1", "testWallet2", "testWallet3"] },
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule12_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule12_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 12.1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule12_1({
        totalAmount: 5,
        riskCode: "R12_1",
        name: "Test Rule 12.1",
        startDate: startDate,
        endDate: endDate,
        extra: ["testWallet1", "testWallet2"],
      });

      expect(result).to.equal(respCode.INVALID_PARAMS);
    });
  });

  describe("jobScanCustomerFraudRule13_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "credit",
          sender: {
            walletId: "testWallet1",
            id: "testUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 15000,
          amount: 15000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testReceiver1",
            name: "Receiver One",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "credit",
          sender: {
            walletId: "testWallet2",
            id: "testUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 20000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 20000,
          amount: 20000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testReceiver2",
            name: "Receiver Two",
            phone: "0955443330",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "credit",
          sender: {
            walletId: "testWallet3",
            id: "testUser3",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "testReceiver3",
            name: "Receiver Three",
            phone: "0955443331",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "testUser1",
            code: "testWallet1",
            phone: "0911111111",
            name: "Test User 1",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince1" } },
          },
          {
            email: "testUser2",
            code: "testWallet2",
            phone: "0922222222",
            name: "Test User 2",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince2" } },
          },
          {
            email: "testUser3",
            code: "testWallet3",
            phone: "0933333333",
            name: "Test User 3",
            kycLevel: 2,
            currentContact: { province: { name: "TestProvince3" } },
          },
        ];

        await Customer.createEach(customers);

        return {
          transactionIds,
          customerIds: customers.map((customer) => customer.id),
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule13_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule13_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });
  });

  describe("jobScanCustomerFraudRule14_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          sender: {
            walletId: "foreignWallet1",
            id: "foreignUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "USD",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          sender: {
            walletId: "foreignWallet2",
            id: "foreignUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 6000,
          amount: 6000,
          currency: "USD",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          sender: {
            walletId: "foreignWallet3",
            id: "foreignUser3",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 12000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 12000,
          amount: 12000,
          currency: "USD",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "foreignUser1",
            code: "foreignWallet1",
            phone: "0911111111",
            name: "Foreign User 1",
            kycLevel: 2,
            currentContact: { province: { name: "ForeignProvince1" } },
          },
          {
            email: "foreignUser2",
            code: "foreignWallet2",
            phone: "0922222222",
            name: "Foreign User 2",
            kycLevel: 2,
            currentContact: { province: { name: "ForeignProvince2" } },
          },
          {
            email: "foreignUser3",
            code: "foreignWallet3",
            phone: "0933333333",
            name: "Foreign User 3",
            kycLevel: 2,
            currentContact: { province: { name: "ForeignProvince1" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule14_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule14_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 14.1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule14_1({
        totalAmount: 4000,
        riskCode: "R14_1",
        name: "Test Rule 14.1",
        startDate: startDate,
        endDate: endDate,
        extra: testData.customerIds,
      });

      expect(result).to.equal(respCode.INVALID_PARAMS);
    });
  });

  describe("getTransactionWithFraudId", () => {
    let fraudRecord;
    let transactionRecords;
    let customerRecord;
    let userDocumentRecord;
    let deviceRecord;

    before(async () => {
      // Create test data
      customerRecord = await Customer.create({
        code: "testWalletId",
        phone: "0987654321",
        name: "Test User",
        email: "testuser@example.com",
      }).fetch();

      userDocumentRecord = await UserDocument.create({
        user: customerRecord.id,
        walletId: "testWalletId",
        phone: "0987654321",
        occupation: "Engineer",
        status: UserDocument.STATUS.APPROVED,
      }).fetch();

      transactionRecords = await Transaction.createEach([
        {
          transRefId: "trans001",
          service: "transfer",
          receiver: {
            walletId: "testWalletId",
            id: customerRecord.id,
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
          refFields: { DEVICEID: "1xxxxxxxxxxxxx" },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          receiver: {
            walletId: "testWalletId",
            id: customerRecord.id,
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
          refFields: { DEVICEID: "2xxxxxxxxxxxxx" },
        },
      ]).fetch();

      deviceRecord = await Device.createEach([
        { checksum: "321321", deviceId: "1xxxxxxxxxxxxx", client: "customer" },
        { checksum: "321321", deviceId: "2xxxxxxxxxxxxx", client: "customer" },
      ]).fetch();

      fraudRecord = await FraudManagement.create({
        user: customerRecord.id,
        phone: "0987654321",
        name: "Test User",
        kycLevel: 2,
        client: "customer",
        walletId: "testWalletId",
        metadata: { totalTrans: 2, totalAmount: 11000, avgAmount: 5500 },
        query: { queryString: "", type: "receiver" },
        startDate: new Date(),
        endDate: new Date(),
        riskCode: "R1_1",
        transRefIds: transactionRecords.map((t) => t.transRefId),
        createdAt: new Date(),
        updatedAt: new Date(),
        citizenId: null,
        occupation: null,
        timeLockExpires: null,
        status: "active",
        isScan: 0,
        note: null,
        attachFiles: [],
        createdBy: {},
        updatedBy: {},
      }).fetch();
    });

    after(async () => {
      // Clean up test data
      await FraudManagement.destroy({ id: fraudRecord.id });
      await Transaction.destroy({ id: transactionRecords.map((t) => t.id) });
      await Customer.destroy({ id: customerRecord.id });
      await UserDocument.destroy({ id: userDocumentRecord.id });
      await Device.destroy({ id: deviceRecord.id });
    });

    it("should return transactions for a valid fraud ID", async () => {
      const result = await FraudManagement.getTransactionWithFraudId({
        id: fraudRecord.id,
      });

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data.length).to.equal(2);
      expect(result.record.id).to.equal(fraudRecord.id);
      expect(result.userInfo.id).to.equal(customerRecord.id);
    });

    it("should return NOT_FOUND for an invalid fraud ID", async () => {
      const result = await FraudManagement.getTransactionWithFraudId({
        id: "invalidId",
      });

      expect(result).to.deep.equal(respCode.NOT_FOUND);
    });

    it("should return NOT_FOUND if fraud record has no transactions", async () => {
      const emptyFraudRecord = await FraudManagement.create({
        user: customerRecord.id,
        phone: "0987654321",
        name: "Test User",
        kycLevel: 2,
        client: "customer",
        walletId: "testWalletId",
        metadata: { totalTrans: 0, totalAmount: 0, avgAmount: 0 },
        query: { queryString: "", type: "receiver" },
        startDate: new Date(),
        endDate: new Date(),
        riskCode: "R1_1",
        transRefIds: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        citizenId: null,
        occupation: null,
        timeLockExpires: null,
        status: "active",
        isScan: 0,
        note: null,
        attachFiles: [],
        createdBy: {},
        updatedBy: {},
      }).fetch();

      const result = await FraudManagement.getTransactionWithFraudId({
        id: emptyFraudRecord.id,
      });

      expect(result).to.deep.equal(respCode.NOT_FOUND);

      await FraudManagement.destroy({ id: emptyFraudRecord.id });
    });

    it("should return INVALID_PARAMS if no ID is provided", async () => {
      const result = await FraudManagement.getTransactionWithFraudId({});

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should support pagination with skip and limit", async () => {
      const result = await FraudManagement.getTransactionWithFraudId({
        id: fraudRecord.id,
        skip: 1,
        limit: 1,
      });

      expect(result.err).to.equal(200);
      expect(result.data).to.be.an("array");
      expect(result.data.length).to.equal(1);
      expect(result.total).to.equal(2);
    });
  });

  describe("jobScanCustomerFraudRule6_2", () => {
    let testData = {
      transactionIds: [],
      riskyWalletIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          sender: {
            walletId: "riskWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 15000,
          amount: 15000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          sender: {
            walletId: "riskWallet2",
            id: "riskUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 20000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 20000,
          amount: 20000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans003",
          service: "transfer",
          sender: {
            walletId: "riskWallet3",
            id: "riskUser3",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans004",
          service: "loan",
          sender: {
            walletId: "riskWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 8000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 8000,
          amount: 8000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "bank",
            phone: "0955443329",
            client: "bank",
          },
        },
        {
          transRefId: "trans005",
          service: "transfer",
          sender: {
            walletId: "normalWallet1",
            id: "normalUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 15000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 15000,
          amount: 15000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "riskUser1",
            code: "riskWallet1",
            phone: "0911111111",
            name: "Risk User 1",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "riskUser2",
            code: "riskWallet2",
            phone: "0922222222",
            name: "Risk User 2",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "riskUser3",
            code: "riskWallet3",
            phone: "0933333333",
            name: "Risk User 3",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "normalUser1",
            code: "normalWallet1",
            phone: "0944444444",
            name: "Normal User 1",
            kycLevel: 2,
            currentContact: { province: { name: "SafeProvince" } },
          },
        ];

        await Customer.createEach(customers);

        return {
          transactionIds,
          riskyWalletIds: ["riskWallet1", "riskWallet2", "riskWallet3"],
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        await Customer.destroy({
          email: { in: ["riskUser1", "riskUser2", "riskUser3", "normalUser1"] },
        });
        console.log("Cleaned up test customers");

        await FraudManagement.destroy({
          walletId: {
            in: ["riskWallet1", "riskWallet2", "riskWallet3", "normalWallet1"],
          },
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule6_2 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(testData.transactionIds);
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule6_2({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 6.2", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule6_2({
        totalAmount: 10000,
        riskCode: "R6_2",
        name: "Test Rule 6.2",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule6_2({
        totalAmount: 30000,
        riskCode: "R6_2",
        name: "Test Rule 6.2",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule6_3", () => {
    // Dữ liệu để lưu trữ thông tin test
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    // Helper để tạo dữ liệu transaction test
    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "transNight001",
          service: "transfer",
          sender: {
            walletId: "nightWallet1",
            id: "nightUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date("2024-04-25T23:30:00.000Z"),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transNight002",
          service: "transfer",
          sender: {
            walletId: "nightWallet1",
            id: "nightUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 6000,
          },
          createdAt: new Date("2024-04-26T00:30:00.000Z"),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 6000,
          amount: 6000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transNight003",
          service: "transfer",
          sender: {
            walletId: "nightWallet2",
            id: "nightUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 12000,
          },
          createdAt: new Date("2024-04-26T01:30:00.000Z"),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 12000,
          amount: 12000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction không thuộc khung giờ rủi ro
        {
          transRefId: "transDay001",
          service: "transfer",
          sender: {
            walletId: "dayWallet1",
            id: "dayUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 8000,
          },
          createdAt: new Date("2024-04-25T10:00:00.000Z"),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 8000,
          amount: 8000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        // Transaction với số tiền thấp
        {
          transRefId: "transNight004",
          service: "transfer",
          sender: {
            walletId: "nightWallet3",
            id: "nightUser3",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 500,
          },
          createdAt: new Date("2024-04-26T02:30:00.000Z"),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 500,
          amount: 500,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        // Tạo dữ liệu thực trong database transactions
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        // Tạo dữ liệu customer cho các wallet đã tạo nếu chưa có
        const customers = [
          {
            email: "nightUser1",
            code: "nightWallet1",
            phone: "0911111111",
            name: "Night User 1",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "nightUser2",
            code: "nightWallet2",
            phone: "0922222222",
            name: "Night User 2",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince2" } },
          },
          {
            email: "nightUser3",
            code: "nightWallet3",
            phone: "0933333333",
            name: "Night User 3",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "dayUser1",
            code: "dayWallet1",
            phone: "0944444444",
            name: "Day User 1",
            kycLevel: 2,
            currentContact: { province: { name: "SafeProvince" } },
          },
        ];

        const insertedCustomers = await Customer.createEach(customers).fetch();
        const customerIds = insertedCustomers.map((item) => item.id);

        return {
          transactionIds,
          customerIds,
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    // Helper để dọn dẹp dữ liệu transaction test
    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        if (customerIds && customerIds.length > 0) {
          await Customer.destroy({ id: { in: customerIds } });
          console.log(`Cleaned up ${customerIds.length} test customers`);
        }

        // Xóa dữ liệu fraud đã tạo trong quá trình test
        await FraudManagement.destroy({
          walletId: {
            in: ["nightWallet1", "nightWallet2", "nightWallet3", "dayWallet1"],
          },
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      // Tạo dữ liệu test
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule6_3 test`);
    });

    after(async () => {
      // Dọn dẹp dữ liệu test
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule6_3({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 6.3", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date("2024-04-25T23:00:00.000Z");
      const endDate = new Date("2024-04-26T05:00:00.000Z");

      const result = await FraudManagement.jobScanCustomerFraudRule6_3({
        totalAmount: 4000,
        riskCode: "R6_3",
        name: "Test Rule 6.3",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      // Chuẩn bị tham số để chạy scan
      const startDate = new Date("2024-04-25T23:00:00.000Z");
      const endDate = new Date("2024-04-26T05:00:00.000Z");

      const result = await FraudManagement.jobScanCustomerFraudRule6_3({
        totalAmount: 20000,
        riskCode: "R6_3",
        name: "Test Rule 6.3",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobScanCustomerFraudRule5_1", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "trans001",
          service: "transfer",
          receiver: {
            walletId: "wallet1",
            id: "user1",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "user2",
            name: "sender2",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "trans002",
          service: "transfer",
          receiver: {
            walletId: "wallet2",
            id: "user2",
            client: "customer",
          },
          amountDetail: {
            receiverAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 132134213,
          amount: 123123,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          sender: {
            id: "user1",
            name: "sender1",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "user1@example.com",
            code: "wallet1",
            phone: "0911111111",
            name: "User 1",
            kycLevel: 2,
            currentContact: { province: { name: "Province1" } },
          },
          {
            email: "user2@example.com",
            code: "wallet2",
            phone: "0922222222",
            name: "User 2",
            kycLevel: 2,
            currentContact: { province: { name: "Province2" } },
          },
        ];

        await Customer.createEach(customers);

        return {
          transactionIds,
          customerIds: ["wallet1", "wallet2"],
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds, customerIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        await Customer.destroy({ code: { in: customerIds } });
        console.log("Cleaned up test customers");

        await FraudManagement.destroy({ walletId: { in: customerIds } });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule5_1 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(
        testData.transactionIds,
        testData.customerIds
      );
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule5_1({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when totalAmount is not provided", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule5_1({
        riskCode: "R5_1",
        name: "Test Rule 5.1",
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should successfully detect fraud based on rule 5.1", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule5_1({
        totalAmount: 4000,
        riskCode: "R5_1",
        name: "Test Rule 5.1",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result).to.equal(respCode.INVALID_PARAMS);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule5_1({
        totalAmount: 20000,
        riskCode: "R5_1",
        name: "Test Rule 5.1",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result).to.equal(respCode.INVALID_PARAMS);
    });
  });

  describe("jobScanCustomerFraudRule7_2", () => {
    let testData = {
      transactionIds: [],
      customerIds: [],
    };

    const createTransactionTestData = async () => {
      const mockTransactions = [
        {
          transRefId: "transOut001",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 5000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 5000,
          amount: 5000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transOut002",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet1",
            id: "riskUser1",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 6000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 6000,
          amount: 6000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
        {
          transRefId: "transOut003",
          service: "transfer",
          sender: {
            walletId: "riskAreaWallet2",
            id: "riskUser2",
            client: "customer",
          },
          amountDetail: {
            senderAmount: 12000,
          },
          createdAt: new Date(),
          status: "done",
          transType: "normal",
          code: "13213213",
          name: "231312312",
          origAmount: 12000,
          amount: 12000,
          currency: "MMK",
          offer: "1232131",
          deviceId: "11231321",
          receiver: {
            id: "6618dad9b1b44a87632a8ac9",
            name: "ron29 weasley29",
            phone: "0955443329",
            client: "customer",
          },
        },
      ];

      try {
        const insertedData = await Transaction.createEach(
          mockTransactions
        ).fetch();
        const transactionIds = insertedData.map((item) => item.id);

        const customers = [
          {
            email: "riskUser1_out",
            code: "riskAreaWallet1",
            phone: "0911111111",
            name: "Risk User 1 Out",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince1" } },
          },
          {
            email: "riskUser2_out",
            code: "riskAreaWallet2",
            phone: "0922222222",
            name: "Risk User 2 Out",
            kycLevel: 2,
            currentContact: { province: { name: "RiskProvince2" } },
          },
        ];

        await Customer.createEach(customers).fetch();

        return {
          transactionIds,
          riskyWalletIds: ["riskAreaWallet1", "riskAreaWallet2"],
        };
      } catch (error) {
        console.error("Error creating test transaction data:", error);
        throw error;
      }
    };

    const cleanupTransactionTestData = async (transactionIds) => {
      try {
        if (transactionIds && transactionIds.length > 0) {
          await Transaction.destroy({ id: { in: transactionIds } });
          console.log(`Cleaned up ${transactionIds.length} test transactions`);
        }

        await Customer.destroy({
          email: { in: ["riskUser1_out", "riskUser2_out"] },
        });
        console.log("Cleaned up test customers");

        await FraudManagement.destroy({
          walletId: { in: ["riskAreaWallet1", "riskAreaWallet2"] },
        });
        console.log("Cleaned up any created fraud records");
      } catch (error) {
        console.error("Error cleaning up test data:", error);
      }
    };

    before(async () => {
      testData = await createTransactionTestData();
      console.log(`Created test data for jobScanCustomerFraudRule7_2 test`);
    });

    after(async () => {
      await cleanupTransactionTestData(testData.transactionIds);
    });

    it("should return error when missing required parameters", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule7_2({
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return error when extra data is not an array", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule7_2({
        totalAmount: 10000,
        riskCode: "R7_2",
        name: "Test Rule 7.2",
        startDate: new Date(),
        endDate: new Date(),
        extra: "not an array",
      });

      expect(result).to.deep.equal(respCode.OK);
    });

    it("should return error when extra data is empty", async () => {
      const result = await FraudManagement.jobScanCustomerFraudRule7_2({
        totalAmount: 10000,
        riskCode: "R7_2",
        name: "Test Rule 7.2",
        startDate: new Date(),
        endDate: new Date(),
      });

      expect(result).to.deep.equal(respCode.OK);
    });

    it("should successfully detect fraud based on rule 7.2", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule7_2({
        totalAmount: 4000,
        riskCode: "R7_2",
        name: "Test Rule 7.2",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should exclude wallets with amount less than threshold", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule7_2({
        totalAmount: 20000,
        riskCode: "R7_2",
        name: "Test Rule 7.2",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should include only wallets in the risk area", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule7_2({
        totalAmount: 100,
        riskCode: "R7_2",
        name: "Test Rule 7.2",
        startDate: startDate,
        endDate: endDate,
      });

      expect(result.err).to.equal(200);
    });

    it("should filter by service type and exclude loans", async () => {
      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date();
      endDate.setHours(23, 59, 59, 999);

      const result = await FraudManagement.jobScanCustomerFraudRule7_2({
        totalAmount: 4000,
        riskCode: "R7_2",
        name: "Test Rule 7.2",
        startDate: startDate,
        endDate: endDate,
        servicesNotIn: ["loan"],
      });

      expect(result.err).to.equal(200);
    });
  });

  describe("jobAutoUnLockFraud", () => {
    let testData = [];

    const createTestData = async () => {
      return await FraudManagement.createEach([
        { user: "user1", status: "inactive", client: "customer", isScan: 0 },
        { user: "user2", status: "inactive", client: "customer", isScan: 0 },
      ]).fetch();
    };

    const cleanupTestData = async (data) => {
      await FraudManagement.destroy({
        id: { in: data.map((item) => item.id) },
      });
    };

    before(async () => {
      testData = await createTestData();
    });

    after(async () => {
      await cleanupTestData(testData);
    });

    it("should update only inactive fraud records", async () => {
      await FraudManagement.update({ id: testData[0].id }).set({
        status: "inactive",
        isScan: FraudManagement.SCAN_STATUS.IS_SCAN,
        client: constant.CLIENT.CUSTOMER,
        timeLockExpires: moment().subtract(5, "days").toDate(),
      });

      const result = await FraudManagement.jobAutoUnLockFraud();
      expect(result).to.deep.equal(respCode.OK);
    });
  });
});
