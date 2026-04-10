const sinon = require("sinon");
const { expect } = require("chai");
const JobController = require("../../../../api/controllers/batchmng/JobController");

describe("JobController - findJobs", () => {
  let req, res, sandbox, collectionMock, dbMock;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    req = {
      body: {
        skip: 0,
        limit: 10,
        name: "testJob",
        className: "TestClass",
        funcName: "TestFunc",
        fromDate: "2024-01-01",
        toDate: "2024-02-01",
      },
    };

    res = {
      ok: sandbox.stub(),
      serverError: sandbox.stub(),
    };

    
    dbMock = {
      collection: sandbox.stub(),
    };

    collectionMock = {
      countDocuments: sandbox.stub(),
      find: sandbox.stub().returnsThis(),
      skip: sandbox.stub().returnsThis(),
      limit: sandbox.stub().returnsThis(),
      sort: sandbox.stub().returnsThis(),
      toArray: sandbox.stub(),
    };

    dbMock.collection.returns(collectionMock);
    sandbox.stub(Job, "getDatastore").returns({ manager: dbMock });
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should return job data successfully", async () => {
    const mockJobs = [
      {
        _id: "123",
        name: "testJob",
        className: "TestClass",
        funcName: "TestFunc",
        createdAt: new Date(),
      },
    ];

    collectionMock.countDocuments.resolves(1);
    collectionMock.toArray.resolves(mockJobs);

    await JobController.findJobs(req, res);

    expect(collectionMock.countDocuments.calledOnce).to.be.true;
    expect(collectionMock.toArray.calledOnce).to.be.true;
    expect(
      res.ok.calledOnceWith({
        count: 1,
        data: [
          {
            id: "123",
            name: "testJob",
            className: "TestClass",
            funcName: "TestFunc",
            createdAt: mockJobs[0].createdAt,
          },
        ],
      })
    ).to.be.true;
  });

  it("should handle server errors", async () => {
    collectionMock.countDocuments.rejects(new Error("DB Error"));

    await JobController.findJobs(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });
});
describe("JobController - getAllJobs", () => {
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

    sandbox.stub(Job, "find");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should return filtered job data successfully", async () => {
    const mockJobs = [
      {
        name: "testJob",
        className: "TestClass",
        funcName: "TestFunc",
        metadata: {},
        status: 1,
      },
    ];

    Job.find.withArgs(req.body.query).returns({
      select: sinon.stub().returns(mockJobs),
    });

    await JobController.getAllJobs(req, res);

    expect(Job.find.calledOnceWith(req.body.query)).to.be.true;
    expect(res.ok.calledOnceWith({ data: mockJobs })).to.be.true;
  });

  it("should return bad request if query is not an object", async () => {
    req.body.query = "invalid_query";

    await JobController.getAllJobs(req, res);

    expect(res.badRequest.calledOnce).to.be.true;
  });
});

// describe("JobController - findJobHistory", () => {
//   let req, res, sandbox;

//   beforeEach(() => {
//     sandbox = sinon.createSandbox();
//     req = { body: {} };
//     res = {
//       ok: sandbox.stub(),
//       serverError: sandbox.stub(),
//     };
//     sandbox.stub(JobInst, "find");
//     sandbox.stub(common, "getDateTimeFormat");
//   });

//   afterEach(() => {
//     sandbox.restore();
//   });

//   it("should return job history with count", async () => {
//     req.body = { name: "test", skip: 0, limit: 5 };
//     const mockJobs = [{ id: 1, name: "test" }];

//     JobInst.count.resolves(10);
//     JobInst.find.resolves(mockJobs);

//     await JobController.findJobHistory(req, res);


//     expect(JobInst.find.calledOnce).to.be.true;
//   });

//   it("should handle database errors", async () => {
//     JobInst.count.throws(new Error("DB Error"));

//     await JobController.findJobHistory(req, res);

//     expect(res.serverError.calledOnce).to.be.true;
//   });
// });

describe("JobController - activeJob", () => {
  let req, res, sandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    req = { body: {} };
    res = {
      ok: sandbox.stub(),
      notFound: sandbox.stub(),
      serverError: sandbox.stub(),
    };
    sandbox.stub(Job, "findOne");
    sandbox.stub(Job, "updateOne");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should activate job successfully", async () => {
    req.body = { id: 1 };
    Job.findOne.resolves({ id: 1, status: 0 });

    await JobController.activeJob(req, res);

    expect(Job.findOne.calledOnceWith({ id: 1 })).to.be.true;
    expect(Job.updateOne.calledOnceWith({ id: 1 })).to.be.true;
  });

  it("should return notFound if job does not exist", async () => {
    req.body = { id: 1 };
    Job.findOne.resolves(null);

    await JobController.activeJob(req, res);

    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should handle errors", async () => {
    Job.findOne.throws(new Error("DB Error"));

    await JobController.activeJob(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });
});

describe("JobController - inactiveJob", () => {
  let req, res, sandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    req = { body: {} };
    res = {
      ok: sandbox.stub(),
      notFound: sandbox.stub(),
      serverError: sandbox.stub(),
    };
    sandbox.stub(Job, "findOne");
    sandbox.stub(Job, "updateOne");
  });

  afterEach(() => {
    sandbox.restore();
  });

  it("should deactivate job successfully", async () => {
    req.body = { id: 1 };
    Job.findOne.resolves({ id: 1, status: 1 });

    await JobController.inactiveJob(req, res);

    expect(Job.findOne.calledOnceWith({ id: 1 })).to.be.true;
    expect(Job.updateOne.calledOnceWith({ id: 1 })).to.be.true;
  });

  it("should return notFound if job does not exist", async () => {
    req.body = { id: 1 };
    Job.findOne.resolves(null);

    await JobController.inactiveJob(req, res);

    expect(res.notFound.calledOnce).to.be.true;
  });

  it("should handle errors", async () => {
    Job.findOne.throws(new Error("DB Error"));

    await JobController.inactiveJob(req, res);

    expect(res.serverError.calledOnce).to.be.true;
  });
});

describe("Model Job - validateInput", () => {
  const respCode = {
    INVALID_PARAMS: {
      err: 7001,
      message: "Invalid Parameter.Please fill in all the mandatory fields",
    },
    BAD_REQUEST: { err: 7006, message: "Bad Request" },
  };
  it("should return success with valid input", () => {
    const opts = {
      name: "Job Name",
      desc: "Description",
      className: "JobClass",
      funcName: "execute",
      metadata: { key: "value" },
      status: 1,
      expiry: { value: 10, unit: "minutes" },
    };

    const result = Job.validateInput(opts, true);
    expect(result.err).to.equal(0);
    expect(result.metadata).to.deep.equal(opts);
  });

  it("should return INVALID_PARAMS when requireMandatory is true and missing fields", () => {
    const opts = { name: "Job Name" }; 

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.INVALID_PARAMS);
  });

  it("should allow missing optional fields when requireMandatory is false", () => {
    const opts = { name: "Job Name" };

    const result = Job.validateInput(opts, false);
    expect(result.err).to.equal(0);
    expect(result.metadata.name).to.deep.equal(opts.name);
  });

  it("should return BAD_REQUEST when name is not a string", () => {
    const opts = { name: 123, className: "JobClass", funcName: "execute" };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should return BAD_REQUEST when metadata is invalid JSON string", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      metadata: "{invalidJson}",
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should parse metadata when it is a valid JSON string", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      metadata: '{"key": "value"}',
    };

    const result = Job.validateInput(opts, true);
    expect(result.err).to.equal(0);
    expect(result.metadata.metadata).to.deep.equal({ key: "value" });
  });

  it("should return BAD_REQUEST when expiry is invalid JSON", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      expiry: "{invalidJson}",
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should return BAD_REQUEST when expiry has invalid value", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      expiry: { value: "abc", unit: "minutes" },
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should return BAD_REQUEST when expiry has invalid unit", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      expiry: { value: 10, unit: "days" },
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should parse expiry when it is a valid JSON string", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      expiry: '{"value": 10, "unit": "minutes"}',
    };

    const result = Job.validateInput(opts, true);
    expect(result.err).to.equal(0);
    expect(result.metadata.expiry).to.deep.equal({
      value: 10,
      unit: "minutes",
    });
  });

  it("should return BAD_REQUEST when status is not 0 or 1", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      status: 5,
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });
});
describe("Model Job - validateInput", () => {
  const respCode = {
    INVALID_PARAMS: {
      err: 7001,
      message: "Invalid Parameter.Please fill in all the mandatory fields",
    },
    BAD_REQUEST: { err: 7006, message: "Bad Request" },
  };
  it("should return success with valid input", () => {
    const opts = {
      name: "Job Name",
      desc: "Description",
      className: "JobClass",
      funcName: "execute",
      metadata: { key: "value" },
      status: 1,
      expiry: { value: 10, unit: "minutes" },
    };

    const result = Job.validateInput(opts, true);
    expect(result.err).to.equal(0);
    expect(result.metadata).to.deep.equal(opts);
  });

  it("should return INVALID_PARAMS when requireMandatory is true and missing fields", () => {
    const opts = { name: "Job Name" }; 

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.INVALID_PARAMS);
  });

  it("should allow missing optional fields when requireMandatory is false", () => {
    const opts = { name: "Job Name" };

    const result = Job.validateInput(opts, false);
    expect(result.err).to.equal(0);
    expect(result.metadata.name).to.deep.equal(opts.name);
  });

  it("should return BAD_REQUEST when name is not a string", () => {
    const opts = { name: 123, className: "JobClass", funcName: "execute" };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should return BAD_REQUEST when metadata is invalid JSON string", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      metadata: "{invalidJson}",
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should parse metadata when it is a valid JSON string", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      metadata: '{"key": "value"}',
    };

    const result = Job.validateInput(opts, true);
    expect(result.err).to.equal(0);
    expect(result.metadata.metadata).to.deep.equal({ key: "value" });
  });

  it("should return BAD_REQUEST when expiry is invalid JSON", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      expiry: "{invalidJson}",
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should return BAD_REQUEST when expiry has invalid value", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      expiry: { value: "abc", unit: "minutes" },
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should return BAD_REQUEST when expiry has invalid unit", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      expiry: { value: 10, unit: "days" },
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });

  it("should parse expiry when it is a valid JSON string", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      expiry: '{"value": 10, "unit": "minutes"}',
    };

    const result = Job.validateInput(opts, true);
    expect(result.err).to.equal(0);
    expect(result.metadata.expiry).to.deep.equal({
      value: 10,
      unit: "minutes",
    });
  });

  it("should return BAD_REQUEST when status is not 0 or 1", () => {
    const opts = {
      name: "Job Name",
      className: "JobClass",
      funcName: "execute",
      status: 5,
    };

    const result = Job.validateInput(opts, true);
    expect(result).to.deep.equal(respCode.BAD_REQUEST);
  });
});
