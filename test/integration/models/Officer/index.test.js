const { expect } = require("chai");
const sinon = require("sinon");

describe("createOfficer", () => {
    afterEach(() => {
        sinon.restore();
    });
    it("should return INVALID_PARAMS if data or createdBy is missing", async () => {
        const result1 = await Officer.createOfficer(null, {});
        expect(result1).to.deep.equal(respCode.INVALID_PARAMS);

        const result2 = await Officer.createOfficer({}, null);
        expect(result2).to.deep.equal(respCode.INVALID_PARAMS);
    });

    it("should return validation error if input invalid", async () => {
        sinon.stub(validateData, 'validateInput').resolves({ status: true, message: "Invalid input" });

        const result = await Officer.createOfficer({ phone: "123" }, { id: 1, name: "admin" });
        expect(result).to.deep.equal({ err: 1, message: "Invalid input" });
    });

    it("should return error if officer with same phone, email, code exists", async () => {
        sinon.stub(validateData, 'validateInput').resolves({ status: false });
        sinon.stub(Officer, 'findOne').resolves({ id: "abc123" });

        const result = await Officer.createOfficer({
            phone: "0987654321",
            email: "test@example.com",
            code: "001",
            roles: ['admin'],
            name: "Test Officer"
        }, { id: 1, name: "admin" });

        expect(result).to.deep.equal(respCode.ERR_EXISTED_DATA);
    });

    it("should return unique validation error", async () => {
        sinon.stub(validateData, 'validateInput').resolves({ status: false });
        sinon.stub(Officer, 'findOne').resolves(null);
        sinon.stub(validateData, 'validateUnique').resolves({ status: true, message: "Duplicate phone" });

        const result = await Officer.createOfficer({
            phone: "0987654321",
            email: "test@example.com",
            code: "001",
            roles: ['admin'],
            name: "Test Officer"
        }, { id: 1, name: "admin" });

        expect(result).to.deep.equal({ err: 1, message: "Duplicate phone" });
    });

    it("should create officer successfully", async () => {
        sinon.stub(validateData, 'validateInput').resolves({ status: false });
        sinon.stub(Officer, 'findOne').resolves(null);
        sinon.stub(validateData, 'validateUnique').resolves({ status: false });
        sinon.stub(Officer, 'create').resolves({ id: "12345", phone: "0987654321" });

        const result = await Officer.createOfficer({
            phone: "0987654321",
            email: "test@example.com",
            code: "001",
            roles: ['admin'],
            name: "Test Officer"
        }, { id: 1, name: "admin" });

        expect(result).to.include({ id: "12345", phone: "0987654321" });
    });
});

describe("validateStateAndLock", () => {
    it("should return error if officer is inProgress", async () => {
        sinon.stub(Officer, 'findOne').resolves({ state: 'inProgress' });

        const result = await Officer.validateStateAndLock("0987654321");
        expect(result).to.deep.equal({
            status: 1,
            errorCode: 9078,
            errorMsg: 'Account is being in progress'
        });
    });

});

describe("releaseAccount", () => {
    it("should release officer account", async () => {
        const updateStub = sinon.stub(Officer, 'update').resolves();

        await Officer.releaseAccount("0987654321");

        expect(updateStub.calledOnceWith(
            { phone: "0987654321", status: constant.STATUS.ACTIVE },
            sinon.match.has("state", "released")
        )).to.be.true;
    });
});