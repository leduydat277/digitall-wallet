const chai = require("chai");
const expect = chai.expect;
const sinon = require("sinon");
describe("inquiryActions - directional_integration", function () {
  let httpStub;

  beforeEach(function () {
    httpStub = sinon.stub(http, "post");
    sinon.stub(TransactionTrail, "updateOne").callsFake(async (query, update) => {
      return {
        ...query,
        ...update,
        id: query.id || "680616e1be390657d836a9ac",
      };
    });
  });

  afterEach(function () {
    sinon.restore();
  });

  it("should call http API to directional_integration when no inquiry", async function () {
    const transTrail = require("./transTrail_test.json");

    const noInquiryActionId = "1745232166123"

    const result = await Service.inquiryActions(transTrail);
    expect(result.transStepLog[1]?.inquiryActions?.[noInquiryActionId]?.output).to.deep.equal({
      errorCode: 0,
      errorMsg: "No Enquiry"
    });
  });

  it("should call http API to directional_integration when inquiry but can not call", async function () {
    const transTrail = require("./transTrail_test.json");

    const InquiryActionId = "1726745526565"

    const result = await Service.inquiryActions(transTrail);
    expect(result.transStepLog[1]?.inquiryActions?.[InquiryActionId]?.output?.errorCode).to.equal('500');
  });

  it("should return errorCode 0 with specific data when inquiryActions is called", async function () {
    httpStub.resolves({
      err: '0',
      data: { DATATEST: "OK" }
    });
    const InquiryActionId = "1726745526565"
    const transTrail = require("./transTrail_test.json");

    sinon.stub(Service, "findOne").resolves({
      id: "testServiceId",
      actions: [
        {
          actionId: "1726745526565",
          entryConditions: "true",
          type: "directional_integration",
          method: "POST",
          entryPoint: "/api/test",
          hasEnquiry: true,
          params: [
            { name: "testParam", source: "input", field: "value", defaultValue: "default" }
          ],
          output: [
            { name: "DATATEST", source: "metadata", field: "data.DATATEST" }
          ],
          error: [{ "code": "err", "value": "0", "mapping": "0", "message": "Success" },
          { "code": "err", "value": "-1", "mapping": "1", "message": "Error" },
          { "code": "err", "value": "default", "mapping": "500", "message": "Something went wrong" }]
        }
      ],
      startAction: "1726745526565"
    });

    const result = await Service.inquiryActions(transTrail);

    expect(httpStub.calledOnce).to.be.true;
    expect(result.transStepLog[1]?.inquiryActions?.[InquiryActionId]?.output?.errorCode).to.equal('0');

  });
  it("should return errorCode 400 with specific data when bad request", async function () {
    httpStub.resolves({
      err: 400,
      message: "Bad request"
    });
    const InquiryActionId = "1726745526565"
    const transTrail = require("./transTrail_test.json");

    sinon.stub(Service, "findOne").resolves({
      id: "testServiceId",
      actions: [
        {
          actionId: "1726745526565",
          entryConditions: "true",
          type: "directional_integration",
          method: "POST",
          entryPoint: "/api/test",
          hasEnquiry: true,
          params: [
            { name: "testParam", source: "input", field: "value", defaultValue: "default" }
          ],
          output: [
            { name: "DATATEST", source: "metadata", field: "data.DATATEST" }
          ],
          error: [{ "code": "err", "value": "0", "mapping": "0", "message": "Success" },
          { "code": "err", "value": "-1", "mapping": "1", "message": "Error" },
          { "code": "err", "value": "400", "mapping": "400", "message": "Bad request" },
          { "code": "err", "value": "default", "mapping": "500", "message": "Something went wrong" }]
        }
      ],
      startAction: "1726745526565"
    });

    const result = await Service.inquiryActions(transTrail);

    expect(httpStub.calledOnce).to.be.true;
    expect(result.transStepLog[1]?.inquiryActions?.[InquiryActionId]?.output?.errorCode).to.equal('400');

  });
  it("should return a code 500 error with unspecified error code in error configuration", async function () {
    httpStub.resolves({
      err: 8001,
      message: "can not connect to bank"
    });
    const InquiryActionId = "1726745526565"
    const transTrail = require("./transTrail_test.json");

    sinon.stub(Service, "findOne").resolves({
      id: "testServiceId",
      actions: [
        {
          actionId: "1726745526565",
          entryConditions: "true",
          type: "directional_integration",
          method: "POST",
          entryPoint: "/api/test",
          hasEnquiry: true,
          params: [
            { name: "testParam", source: "input", field: "value", defaultValue: "default" }
          ],
          output: [
            { name: "DATATEST", source: "metadata", field: "data.DATATEST" }
          ],
          error: [{ "code": "err", "value": "0", "mapping": "0", "message": "Success" },
          { "code": "err", "value": "-1", "mapping": "1", "message": "Error" },
          { "code": "err", "value": "400", "mapping": "400", "message": "Bad request" },
          { "code": "err", "value": "default", "mapping": "500", "message": "Something went wrong" }]
        }
      ],
      startAction: "1726745526565"
    });

    const result = await Service.inquiryActions(transTrail);

    expect(httpStub.calledOnce).to.be.true;
    expect(result.transStepLog[1]?.inquiryActions?.[InquiryActionId]?.output?.errorCode).to.equal('500');

  });

});
