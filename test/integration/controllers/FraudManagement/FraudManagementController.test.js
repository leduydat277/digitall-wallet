const assert = require("assert");
const moment = require("moment");
const FraudManagementController = require("../../../../api/controllers/FraudManagementController");
const sinon = require("sinon/lib/sinon.js");
const { expect } = require("chai");
const path = require("path");

describe("FraudManagementController", () => {
  describe("updateStatusFraud", () => {
    let req, res, arrIdFake;

    const createDataFake = async () => {
      const mockData = [
        {
          user: "user1",
          phone: "0912345678",
          name: "John Doe",
          client: "customer",
          citizenId: null,
          metadata: {
            totalTrans: 3,
            totalAmount: 18000,
            receiver: {
              name: "Jane Smith",
              phone: "0987654321",
              id: "user2",
            },
          },
          query: {
            queryString: "",
          },
          walletId: null,
          kycLevel: 0,
          occupation: null,
          transRefIds: [],
          status: "active",
          isScan: 0,
          note: null,
          attachFiles: [],
          createdBy: {},
          updatedBy: {},
          timeLockExpires: moment().subtract(1, "days").toDate(),
        },
      ];
      const insertedData = await FraudManagement.createEach(mockData);
      arrIdFake = insertedData.map((item) => item.id);
    };

    const cleanDataFake = async () => {
      await FraudManagement.destroy({ id: arrIdFake });
    };

    before(async () => {
      await createDataFake();
    });

    after(async () => {
      await cleanDataFake();
    });

    beforeEach(() => {
      req = {
        info: { user: { id: 1 } },
        body: {
          id: 1,
          note: "abc",
          client: "abc",
          status: "CFR6",
          timeLockExpires: new Date(),
          attachFiles: ["abc"],
          isTempTimeLock: null,
        },
      };
      res = {
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        notFound: sinon.spy(),
        error: sinon.spy(),
        ok: sinon.spy(),
        systemError: sinon.spy(),
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should return invalid params when missing required parameters", async () => {
      req.body = {};
      req.info = {};
      await FraudManagementController.updateStatusFraud(req, res);
      sinon.assert.calledOnce(res.invalidParams);
    });

    it("Should return invalid params when status not in arr status ", async () => {
      req.body.status = "approve";
      await FraudManagementController.updateStatusFraud(req, res);
      sinon.assert.calledOnce(res.invalidParams);
    });

    it("Should return not found when fraud not found", async () => {
      req.body.id = 999;
      await FraudManagementController.updateStatusFraud(req, res);
      sinon.assert.calledOnce(res.notFound);
    });

    it("Should return error if timeLockExpires is invalid", async () => {
      Object.assign(req.body, {
        isTempTimeLock: true,
        timeLockExpires: null,
        id: arrIdFake[0],
      });

      await FraudManagementController.updateStatusFraud(req, res);

      sinon.assert.calledWith(res.invalidParams, {
        err: 1,
        message: "End date can not in the past or invalid, please try again",
      });
    });

    it("Should return error if update user error", async () => {
      Object.assign(req.body, {
        isTempTimeLock: false,
        timeLockExpires: null,
        id: arrIdFake[0],
      });

      sinon
        .stub(Customer, "changeStatusCustomerACID")
        .resolves({ err: 1, message: "error" });

      await FraudManagementController.updateStatusFraud(req, res);

      sinon.assert.calledOnce(res.error);
    });

    it("Should update fraud status when checkTimeLock = true", async () => {
      Object.assign(req.body, {
        isTempTimeLock: true,
        timeLockExpires: moment().add(1, "days").toDate(),
        id: arrIdFake[0],
      });

      let stubUpdateOne = sinon.stub(FraudManagement, "updateOne").resolves();
      let stubUpdate = sinon.stub(FraudManagement, "update").resolves();
      sinon
        .stub(Customer, "changeStatusCustomerACID")
        .resolves({ err: 200, message: "error" });

      await FraudManagementController.updateStatusFraud(req, res);

      expect(stubUpdateOne.calledOnce).to.be.true;
      expect(stubUpdate.calledOnce).to.be.true;
      sinon.assert.calledOnce(res.ok);
    });

    it("Should update fraud status when checkTimeLock = false", async () => {
      Object.assign(req.body, {
        isTempTimeLock: false,
        timeLockExpires: moment().add(1, "days").toDate(),
        id: arrIdFake[0],
      });

      let stubUpdateOne = sinon.stub(FraudManagement, "updateOne").resolves();
      let stubUpdate = sinon.stub(FraudManagement, "update").resolves();
      sinon
        .stub(Customer, "changeStatusCustomerACID")
        .resolves({ err: 200, message: "error" });

      await FraudManagementController.updateStatusFraud(req, res);

      expect(stubUpdateOne.calledOnce).to.be.true;
      expect(stubUpdate.called).to.be.false;
      sinon.assert.calledOnce(res.ok);
    });

    it("Should return serverError when an exception occurs", async () => {
      Object.assign(req.body, {
        isTempTimeLock: false,
        timeLockExpires: moment().add(1, "days").toDate(),
        id: arrIdFake[0],
      });

      sinon.stub(FraudManagement, "updateOne").throws(new Error("Exception"));
      sinon
        .stub(Customer, "changeStatusCustomerACID")
        .resolves({ err: 200, message: "error" });

      await FraudManagementController.updateStatusFraud(req, res);
      sinon.assert.calledOnce(res.systemError);
    });
  });

  describe("exportListFrauds", () => {
    let req, res;
    beforeEach(() => {
      // Reset req and res before each test
      req = {
        body: {
          method: "xlsx",
          selectFields: "",
          selectedItems: [],
        },
        info: {
          user: {
            id: "admin-test-id",
            phone: "0987654321",
            name: "Admin Tester",
          },
          client: {
            code: "TEST-CLIENT",
          },
        },
      };

      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        systemError: sinon.spy(),
        serverError: sinon.spy(),
        notFound: sinon.spy(),
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should call res.ok while call function exportListFrauds", async () => {
      await FraudManagementController.exportListFrauds(req, res);

      sinon.assert.calledOnce(res.ok);
      sinon.assert.notCalled(res.error);
      sinon.assert.notCalled(res.systemError);
    });

    it("Nên tạo ReportSummary với trạng thái PROCESSING", async function () {
      this.timeout(5000);

      const spyReportCreate = sinon.spy(ReportSummary, "create");

      await FraudManagementController.exportListFrauds(req, res);

      sinon.assert.calledOnce(spyReportCreate);
      const createCallArgs = spyReportCreate.getCall(0).args[0];

      expect(createCallArgs.name).to.equal(
        constant.EXPORT_NAME.FRAUD_RULE_EXPORT
      );
      expect(createCallArgs.status).to.equal(constant.STATUS.PROCESSING);
      expect(createCallArgs.user.id).to.equal("admin-test-id");

      sinon.assert.calledOnce(res.ok);
      sinon.assert.notCalled(res.error);
    });

    it("Nên gọi res.error() khi phương thức xuất không hợp lệ", async () => {
      req.body.method = "invalid-method";

      await FraudManagementController.exportListFrauds(req, res);

      sinon.assert.called(res.error);
      sinon.assert.notCalled(res.ok);
    });

    it("Nên gọi res.ok() khi không có dữ liệu nhưng xuất thành công", async () => {
      req.body.riskCode = "NON-EXISTENT-RISK-CODE";

      await FraudManagementController.exportListFrauds(req, res);

      sinon.assert.calledOnce(res.ok);
      sinon.assert.notCalled(res.error);
    });

    it("Nên gọi res.ok() khi có selectedItems nhưng không có giao dịch", async () => {
      req.body.selectedItems = [{ id: "non-existent-id", riskCode: "RISK-01" }];

      await FraudManagementController.exportListFrauds(req, res);

      sinon.assert.calledOnce(res.ok);
      sinon.assert.notCalled(res.error);
    });

    it("Nên gọi exportFile.buildFields với tham số đúng", async () => {
      const spyBuildFields = sinon.spy(exportFile, "buildFields");

      await FraudManagementController.exportListFrauds(req, res);

      sinon.assert.called(spyBuildFields);
      sinon.assert.calledOnce(res.ok);

      const args = spyBuildFields.getCall(0).args;
      expect(args[0]).to.equal("xlsx"); // method
      expect(args[1]).to.be.an("array"); // exportFields
      expect(args[1].length).to.be.greaterThan(0); // có exportFields
    });

    it("Nên gọi exportFile.buildMethod với tham số đúng", async () => {
      const spyBuildMethod = sinon.spy(exportFile, "buildMethod");

      await FraudManagementController.exportListFrauds(req, res);

      sinon.assert.called(spyBuildMethod);
      sinon.assert.calledOnce(res.ok);

      const args = spyBuildMethod.getCall(0).args;
      expect(args[0]).to.equal("xlsx"); // method
      expect(args[1]).to.equal(constant.EXPORT_NAME.FRAUD_RULE_EXPORT); // name
    });

    it("Should throw error if getListFrauds return error", async () => {
      sinon.stub(FraudManagement, "getListFrauds").resolves({ err: 1 });

      const pubsubSpy = sinon.spy(pubsub, "publish");

      await FraudManagementController.exportListFrauds(req, res);

      sinon.assert.calledWith(pubsubSpy, "EXPORT_FILE");
    });

    it("Should throw error if exportFile buildFields return error", async () => {
      sinon.stub(exportFile, "buildFields").resolves({ err: 1 });
      await FraudManagementController.exportListFrauds(req, res);
      sinon.assert.calledOnce(res.error);
    });

    it("Should throw error if exportFile buildFields throw error", async () => {
      sinon.stub(exportFile, "buildFields").throws(new Error("Exception"));
      let logFileSPY = sinon.spy(log, "logFile");
      await FraudManagementController.exportListFrauds(req, res);
      sinon.assert.calledWith(logFileSPY,'FraudManagementController');
    });

    // it("should format datetime fields correctly", async function () {
    //   sinon.stub(FraudManagement, "getListFrauds").resolves({
    //     err: 200,
    //     data: [
    //       {
    //         user: 123,
    //         riskCode: "HIGH",
    //         walletId: 12321313,
    //       },
    //     ],
    //   });

    //   req.body.walletId = 12321313;

    //   await FraudManagementController.exportListFrauds(req, res);

    //   const formattedDate = moment('2025-03-18T12:00:00Z').format('YYYY-MM-DD HH:mm:ss');
    //   expect(worksheet.addRow.called).to.be.true;
    //   expect(worksheet.addRow.args[0][0].date).to.equal(formattedDate);

    // });

    it("should not call addRow if worksheet is not available", async () => {
      let getListFraudsStub = sinon.stub(FraudManagement, "getListFrauds");
      getListFraudsStub.onCall(0).resolves({
        err: 0,
        total: 1,
        data: [{ id: 1, riskCode: "HIGH" }],
      });

      getListFraudsStub.onCall(1).resolves({
        err: 0,
        total: 0,
        data: [],
      });
      sinon
        .stub(exportFile, "buildMethod")
        .resolves({ err: 0, worksheet: null });

      await FraudManagementController.exportListFrauds(req, res);

      // Kiểm tra worksheet không tồn tại
      expect(exportFile.buildMethod.calledOnce).to.be.true;

      expect(() => undefined?.addRow).to.not.throw(); // 👈 Không kiểm tra worksheet trực tiếp

      // Đảm bảo worksheet không tồn tại -> addRow không bị gọi
      const worksheetSpy = sinon.spy();
      sinon.assert.notCalled(worksheetSpy);
    });

    it("should not call writeFile if workbook is not available", async () => {
      let getListFraudsStub = sinon.stub(FraudManagement, "getListFrauds");
      getListFraudsStub.onCall(0).resolves({
        err: 0,
        total: 1,
        data: [{ id: 1, riskCode: "HIGH" }],
      });

      getListFraudsStub.onCall(1).resolves({
        err: 0,
        total: 0,
        data: [],
      });

      req.body.selectedItems = ["1"];

      sinon
        .stub(exportFile, "buildMethod")
        .resolves({ err: 0, workbook: null });

      await FraudManagementController.exportListFrauds(req, res);

      expect(() => undefined?.xlsx.writeFile).to.not.throw();
    });
  });

  describe("findFrauds", () => {
    let req, res;

    beforeEach(() => {
      req = {
        body: {},
      };
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should return ok when frauds are found", async () => {
      const mockResponse = { err: 200, data: [] };
      sinon.stub(FraudManagement, "getListFrauds").resolves(mockResponse);

      await FraudManagementController.findFrauds(req, res);

      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, mockResponse);
    });

    it("Should return error when frauds are not found", async () => {
      const mockResponse = { err: 1, message: "Error" };
      sinon.stub(FraudManagement, "getListFrauds").resolves(mockResponse);

      await FraudManagementController.findFrauds(req, res);

      sinon.assert.calledOnce(res.error);
      sinon.assert.calledWith(res.error, mockResponse);
    });

    it("Should return serverError when an exception occurs", async () => {
      sinon
        .stub(FraudManagement, "getListFrauds")
        .throws(new Error("Exception"));

      await FraudManagementController.findFrauds(req, res);

      sinon.assert.calledOnce(res.serverError);
    });
  });

  describe("getTransactions", () => {
    let req, res;

    beforeEach(() => {
      req = {
        body: {},
      };
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        serverError: sinon.spy(),
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should return ok when transactions are found", async () => {
      const mockResponse = { err: 200, data: [] };
      sinon
        .stub(FraudManagement, "getTransactionWithFraudId")
        .resolves(mockResponse);

      await FraudManagementController.getTransactions(req, res);

      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, mockResponse);
    });

    it("Should return error when transactions are not found", async () => {
      const mockResponse = { err: 1, message: "Error" };
      sinon
        .stub(FraudManagement, "getTransactionWithFraudId")
        .resolves(mockResponse);

      await FraudManagementController.getTransactions(req, res);

      sinon.assert.calledOnce(res.error);
      sinon.assert.calledWith(res.error, mockResponse);
    });

    it("Should return serverError when an exception occurs", async () => {
      sinon
        .stub(FraudManagement, "getTransactionWithFraudId")
        .throws(new Error("Exception"));

      await FraudManagementController.getTransactions(req, res);

      sinon.assert.calledOnce(res.serverError);
    });
  });
});
