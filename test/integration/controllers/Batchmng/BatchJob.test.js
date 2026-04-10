const chai = require("chai");
const sinon = require("sinon");
const BatchJobController = require("../../../../api/controllers/batchmng/BatchJobController");

const expect = chai.expect;

describe("BatchJobController", function () {
  describe("BatchJobController - findBatchJobs", function () {
    let req, res, countStub, findStub, collectionStub, managerStub;

    beforeEach(() => {
      req = { body: {} };

      res = {
        ok: sinon.stub(),
        serverError: sinon.stub(),
      };

      collectionStub = {
        countDocuments: sinon.stub(),
        find: sinon.stub().returns({
          skip: sinon.stub().returnsThis(),
          limit: sinon.stub().returnsThis(),
          sort: sinon.stub().returnsThis(),
          toArray: sinon.stub(),
        }),
      };

      managerStub = { collection: sinon.stub().returns(collectionStub) };

      sinon.stub(BatchJob, "getDatastore").returns({ manager: managerStub });
    });

    afterEach(() => {
      sinon.restore();
    });

    it("should return a list of batch jobs successfully", async function () {
      const mockJobs = [
        { _id: "123", name: "Job1", desc: "Test job" },
        { _id: "456", name: "Job2", desc: "Another job" },
      ];

      countStub = collectionStub.countDocuments.resolves(2);
      findStub = collectionStub.find().toArray.resolves(mockJobs);

      await BatchJobController.findBatchJobs(req, res);

      sinon.assert.calledOnce(countStub);
      sinon.assert.calledOnce(findStub);
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, {
        count: 2,
        data: [
          { id: "123", name: "Job1", desc: "Test job" },
          { id: "456", name: "Job2", desc: "Another job" },
        ],
      });
    });

    it("should return an empty list if no batch jobs found", async function () {
      countStub = collectionStub.countDocuments.resolves(0);
      findStub = collectionStub.find().toArray.resolves([]);

      await BatchJobController.findBatchJobs(req, res);

      sinon.assert.calledOnce(countStub);
      sinon.assert.calledOnce(findStub);
      sinon.assert.calledOnce(res.ok);
      sinon.assert.calledWith(res.ok, { count: 0, data: [] });
    });

    it("should handle errors when fetching batch jobs", async function () {
      const mockError = new Error("Database error");

      countStub = collectionStub.countDocuments.rejects(mockError);

      await BatchJobController.findBatchJobs(req, res);

      sinon.assert.calledOnce(countStub);
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.calledWith(res.serverError);
    });
  });

  describe("BatchJobController - getAllBatchJobs", () => {
    let req, res, sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      req = {
        body: {
          query: { status: 1 },
        },
      };

      res = {
        ok: sandbox.stub(),
        badRequest: sandbox.stub(),
        serverError: sandbox.stub(),
      };

      sandbox.stub(BatchJob, "find");
    });

    afterEach(() => {
      sandbox.restore();
    });

    it("should return filtered batch job data successfully", async () => {
      const mockBatchJobs = [
        {
          name: "BatchJob1",
          desc: "Test Batch Job",
          actionOnFail: "retry",
          jobs: ["job1", "job2"],
          status: 1,
        },
      ];

      // Mock find() để trả về một object có select()
      const selectStub = sinon.stub().resolves(mockBatchJobs);
      BatchJob.find.withArgs({ name: "name" }).returns({ select: selectStub });

      await BatchJobController.getAllBatchJobs(req, res);

      expect(BatchJob.find.calledOnceWith({ name: "name" })).to.be.true;
      expect(selectStub.calledOnce).to.be.true;
      expect(res.ok.calledOnceWith({ data: mockBatchJobs })).to.be.true;
    });

    it("should return bad request if query is not an object", async () => {
      req.body.query = "invalid_query";

      await BatchJobController.getAllBatchJobs(req, res);

      expect(res.badRequest.calledOnce).to.be.true;
    });
  });

  describe("BatchJobController - detailBatchJobs", () => {
    let req, res, sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      req = { body: {} };
      res = {
        ok: sandbox.stub(),
        invalidParams: sandbox.stub(),
        notFound: sandbox.stub(),
        serverError: sandbox.stub(),
      };
      sandbox.stub(BatchJob, "findOne");
    });

    afterEach(() => {
      sandbox.restore();
    });

    it("should return batch job details successfully", async () => {
      req.body.batchId = 1;
      const mockBatchJob = { id: 1, name: "BatchJobTest" };

      BatchJob.findOne.resolves(mockBatchJob);

      await BatchJobController.detailBatchJobs(req, res);

      expect(BatchJob.findOne.calledOnceWith({ id: 1 })).to.be.true;
      expect(res.ok.calledOnceWith({ data: mockBatchJob })).to.be.true;
    });

    it("should return invalidParams if batchId is missing", async () => {
      await BatchJobController.detailBatchJobs(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
      expect(BatchJob.findOne.called).to.be.false;
    });

    it("should return notFound if batch job does not exist", async () => {
      req.body.batchId = 999;
      BatchJob.findOne.resolves(null);

      await BatchJobController.detailBatchJobs(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it("should handle database errors", async () => {
      req.body.batchId = 1;
      BatchJob.findOne.rejects(new Error("DB Error"));

      await BatchJobController.detailBatchJobs(req, res);

      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  describe("BatchJobController - findBatchHistory", () => {
    let req, res, sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      req = { body: {} };
      res = {
        ok: sandbox.stub(),
        serverError: sandbox.stub(),
      };
      sandbox.stub(BatchJobInst, "count");
      sandbox.stub(BatchJobInst, "find");
      sandbox.stub(common, "getDateTimeFormat");
    });

    afterEach(() => {
      sandbox.restore();
    });

    it("should return batch job history with count", async () => {
      req.body = { name: "test", skip: 0, limit: 5 };
      const mockBatchJobs = [{ id: 1, name: "test" }];

      BatchJobInst.count.resolves(10);
      BatchJobInst.find.resolves(mockBatchJobs);

      await BatchJobController.findBatchHistory(req, res);

      expect(BatchJobInst.count.calledOnce).to.be.true;
      expect(BatchJobInst.find.calledOnce).to.be.true;
      expect(res.ok.calledOnceWith({ count: 10, data: mockBatchJobs })).to.be
        .true;
    });

    it("should return filtered batch job history based on date range", async () => {
      req.body = { fromDate: "2024-02-01", toDate: "2024-02-10" };
      const mockBatchJobs = [{ id: 1, name: "test" }];

      common.getDateTimeFormat
        .withArgs("2024-02-01", "start")
        .returns("2024-02-01T00:00:00Z");
      common.getDateTimeFormat
        .withArgs("2024-02-10", "end")
        .returns("2024-02-10T23:59:59Z");

      BatchJobInst.count.resolves(5);
      BatchJobInst.find.resolves(mockBatchJobs);

      await BatchJobController.findBatchHistory(req, res);

      expect(BatchJobInst.count.calledOnce).to.be.true;
      expect(BatchJobInst.find.calledOnce).to.be.true;
      expect(res.ok.calledOnceWith({ count: 5, data: mockBatchJobs })).to.be
        .true;
    });

    it("should handle database errors", async () => {
      BatchJobInst.count.rejects(new Error("DB Error"));

      await BatchJobController.findBatchHistory(req, res);

      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  describe("BatchJobController - batchHistoryDetail", () => {
    let req, res, sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      req = { body: {} };
      res = {
        ok: sandbox.stub(),
        invalidParams: sandbox.stub(),
        notFound: sandbox.stub(),
        serverError: sandbox.stub(),
      };
      sandbox.stub(BatchJobInst, "findOne");
      sandbox.stub(JobInst, "find");
    });

    afterEach(() => {
      sandbox.restore();
    });

    it("should return batch job detail successfully", async () => {
      req.body = { id: 1 };
      const mockBatchJob = { id: 1, name: "Test Batch", jobs: [] };

      BatchJobInst.findOne.resolves(mockBatchJob);

      await BatchJobController.batchHistoryDetail(req, res);

      expect(BatchJobInst.findOne.calledOnceWith({ id: 1 })).to.be.true;
      expect(res.ok.calledOnceWith({ data: mockBatchJob })).to.be.true;
    });

    it("should return batch job detail with jobs if available", async () => {
      req.body = { id: 2 };
      const mockBatchJob = {
        id: 2,
        name: "Batch with Jobs",
        jobs: [{ id: 101 }],
      };
      const mockJobs = [{ id: 101, batchId: 2, name: "Job 1" }];

      BatchJobInst.findOne.resolves(mockBatchJob);
      JobInst.find.resolves(mockJobs);

      await BatchJobController.batchHistoryDetail(req, res);

      expect(JobInst.find.calledOnceWith({ batchId: 2 })).to.be.true;
      expect(
        res.ok.calledOnceWith({ data: { ...mockBatchJob, jobs: mockJobs } })
      ).to.be.true;
    });

    it("should return invalidParams if id is missing", async () => {
      req.body = {};

      await BatchJobController.batchHistoryDetail(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("should return notFound if batch job does not exist", async () => {
      req.body = { id: 3 };
      BatchJobInst.findOne.resolves(null);

      await BatchJobController.batchHistoryDetail(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it("should handle database errors", async () => {
      req.body = { id: 4 };
      BatchJobInst.findOne.rejects(new Error("DB Error"));

      await BatchJobController.batchHistoryDetail(req, res);

      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  describe("BatchJobController - activeBatchJob", () => {
    let req, res, sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      req = { body: {} };
      res = {
        ok: sandbox.stub(),
        invalidParams: sandbox.stub(),
        notFound: sandbox.stub(),
        serverError: sandbox.stub(),
      };
      sandbox.stub(BatchJob, "findOne");
      sandbox.stub(BatchJob, "updateOne");
    });

    afterEach(() => {
      sandbox.restore();
    });

    it("should activate a batch job successfully", async () => {
      req.body = { id: 1 };
      const mockBatchJob = { id: 1, status: 0 };

      BatchJob.findOne.resolves(mockBatchJob);
      BatchJob.updateOne.resolves();

      await BatchJobController.activeBatchJob(req, res);

      expect(BatchJob.findOne.calledOnceWith({ id: 1 })).to.be.true;
      expect(
        BatchJob.updateOne.calledOnceWith({ id: 1 }, sinon.match({ status: 1 }))
      ).to.be.true;
      expect(res.ok.calledOnce).to.be.true;
    });

    it("should return invalidParams if id is missing", async () => {
      req.body = {};

      await BatchJobController.activeBatchJob(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("should return notFound if batch job does not exist", async () => {
      req.body = { id: 2 };
      BatchJob.findOne.resolves(null);

      await BatchJobController.activeBatchJob(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it("should handle database errors", async () => {
      req.body = { id: 3 };
      BatchJob.findOne.rejects(new Error("DB Error"));

      await BatchJobController.activeBatchJob(req, res);

      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  describe("BatchJobController - inactiveBatchJob", () => {
    let req, res, sandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      req = { body: {} };
      res = {
        ok: sandbox.stub(),
        invalidParams: sandbox.stub(),
        notFound: sandbox.stub(),
        serverError: sandbox.stub(),
      };
      sandbox.stub(BatchJob, "findOne");
      sandbox.stub(BatchJob, "updateOne");
    });

    afterEach(() => {
      sandbox.restore();
    });

    it("should deactivate a batch job successfully", async () => {
      req.body = { id: 1 };
      const mockBatchJob = { id: 1, status: 1 };

      BatchJob.findOne.resolves(mockBatchJob);
      BatchJob.updateOne.resolves();

      await BatchJobController.inactiveBatchJob(req, res);

      expect(BatchJob.findOne.calledOnceWith({ id: 1 })).to.be.true;
      expect(
        BatchJob.updateOne.calledOnceWith({ id: 1 }, sinon.match({ status: 0 }))
      ).to.be.true;
      expect(res.ok.calledOnce).to.be.true;
    });

    it("should return invalidParams if id is missing", async () => {
      req.body = {};

      await BatchJobController.inactiveBatchJob(req, res);

      expect(res.invalidParams.calledOnce).to.be.true;
    });

    it("should return notFound if batch job does not exist", async () => {
      req.body = { id: 2 };
      BatchJob.findOne.resolves(null);

      await BatchJobController.inactiveBatchJob(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it("should handle database errors", async () => {
      req.body = { id: 3 };
      BatchJob.findOne.rejects(new Error("DB Error"));

      await BatchJobController.inactiveBatchJob(req, res);

      expect(res.serverError.calledOnce).to.be.true;
    });
  });

  describe("BatchJob - validateInput", () => {
    it("should return INVALID_PARAMS if name is missing when requireMandatory is true", () => {
      const result = BatchJob.validateInput({}, true);
      expect(result).to.equal(respCode.INVALID_PARAMS);
    });
  
    it("should return BAD_REQUEST if jobs is an invalid JSON string", () => {
      const result = BatchJob.validateInput({ jobs: "invalid_json" }, false);
      expect(result).to.equal(respCode.BAD_REQUEST);
    });
  
    it("should return BAD_REQUEST if name is not a string", () => {
      const result = BatchJob.validateInput({ name: 123 }, false);
      expect(result).to.equal(respCode.BAD_REQUEST);
    });
  
    it("should return BAD_REQUEST if actionOnFail is not 'bypass' or 'interrupt'", () => {
      const result = BatchJob.validateInput({ actionOnFail: "invalid" }, false);
      expect(result).to.equal(respCode.BAD_REQUEST);
    });
  
    it("should return BAD_REQUEST if status is not 0 or 1", () => {
      const result = BatchJob.validateInput({ status: 2 }, false);
      expect(result).to.equal(respCode.BAD_REQUEST);
    });
  
    it("should return BAD_REQUEST if jobs array contains invalid objects", () => {
      const result = BatchJob.validateInput({ jobs: [{ priority: -1, refId: 123 }] }, false);
      expect(result).to.equal(respCode.BAD_REQUEST);
    });
  
    it("should return BAD_REQUEST if expiry is invalid JSON", () => {
      const result = BatchJob.validateInput({ expiry: "invalid_json" }, false);
      expect(result).to.equal(respCode.BAD_REQUEST);
    });
  
    it("should return BAD_REQUEST if expiry contains invalid value or unit", () => {
      const result = BatchJob.validateInput({ expiry: { value: "abc", unit: "days" } }, false);
      expect(result).to.equal(respCode.BAD_REQUEST);
    });
  
    it("should return valid metadata if all inputs are correct", () => {
      const validInput = {
        name: "Test Job",
        desc: "Test Description",
        jobs: [{ priority: 1, refId: "job_123" }],
        actionOnFail: "bypass",
        status: 1,
        expiry: { value: 10, unit: "minutes" },
      };
  
      const result = BatchJob.validateInput(validInput, false);
      expect(result.err).to.equal(0);
      expect(result.metadata).to.deep.include(validInput);
    });
  });
});
