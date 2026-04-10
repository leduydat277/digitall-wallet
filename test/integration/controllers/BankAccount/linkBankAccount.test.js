const chai = require("chai");
const sinon = require("sinon");
const expect = chai.expect;
const pubsub = require("../../../../api/services/pubsub");

const sampleData = {
    user: {
        id: "67d1491daaf6fab0ed6b3c98",
        phone: "71597897",
        code: "117115579879809798",
        name: "USER TEST",
        birth: "2007-03-12",
        offer: "67b2cb8ac30e98cf21363b1d",
        channel: "customer",
        status: "active",
        state: "released",
        stateChangedAt: "2025-04-02T03:33:08.084+0000",
        lang: "my",
        firebaseToken: "eQZr-f1iR-iAKKMrzKUUiF...",
        deviceId: "807f9f23f56e9459",
        nricType: "newFromat",
        isResident: false,
        kycType: "idCard",
        nric: {
            idNumber: "3242343243",
            type: "idCard",
            issueDate: "03/12/2024",
            expireDate: "03/13/2027"
        }
    },
    service: {
        id: "623018614b463b672b32fdbd"
    },
    bankAccount: {
        accountNo: "7d70015b42445645445042415642027a7f54",
        accountNoShowed: "123456x89",
        accountNumber: "123456789",
        accountName: "USER TEST"
    }
};

describe("BankAccount.linkBankAccount", function () {

    const getOpts = (enquiry = true) => ({
        enquiry,
        SENDERCLIENT: sampleData.user.channel,
        SENDERPHONE: sampleData.user.phone,
        ACCOUNTNO: sampleData.bankAccount.accountNumber,
        processedBy: sampleData.user,
        SERVICEID: sampleData.service.id
    });

    beforeEach(function () {
    });

    afterEach(function () {
        sinon.restore();
    });

    it("should create new bank account if enquiry is true", async function () {
        sinon.stub(sails.models.customer, "findOne").resolves(sampleData.user);
        sinon.stub(sails.models.bankaccount, "create").resolves(sampleData.bankAccount);

        const result = await BankAccount.linkBankAccount(getOpts(true));

        expect(result.accountNo).to.equal(sampleData.bankAccount.accountNo);
        expect(result.user).to.equal(sampleData.user.id);
    });

    it("should update existing bank account if enquiry is true", async function () {
        sinon.stub(sails.models.customer, "findOne").resolves(sampleData.user);
        sinon.stub(sails.models.bankaccount, "create").resolves(sampleData.bankAccount);
        const updateStub = sinon.stub(BankAccount, "update")
            .onCall(1)
            .resolves([{ status: "pending" }]);

        const result = await BankAccount.linkBankAccount(getOpts(true));

        expect(result[0].status).to.equal("pending");
        expect(updateStub.called).to.be.true;
    });

    it("should update bank account state and status on confirmation (enquiry = false)", async function () {
        sinon.stub(sails.models.customer, "findOne").resolves(sampleData.user);
        sinon.stub(sails.models.bankaccount, "create").resolves(sampleData.bankAccount);
        sinon.stub(sails.models.bankaccount, "update").resolves([{ id: "bankAccountId", state: "active", status: "linked", client: sampleData.user.channel }]);
        const updateOneStub = sinon.stub(sails.models.bankaccount, "updateOne").returns({
            set: (valuesToUpdate) =>
                Promise.resolve({ id: "bankAccountId", ...valuesToUpdate })
        });

        const result = await BankAccount.linkBankAccount(getOpts(false));

        expect(result[0].id).to.equal("bankAccountId");
        expect(result[0].state).to.equal("active");
        expect(result[0].status).to.equal("linked");
        expect(updateOneStub.calledOnce).to.be.true;
    });

    it("should return error if user not found", async function () {
        const stub = sinon.stub(sails.models.customer, "findOne").resolves(null);

        const result = await BankAccount.linkBankAccount(getOpts(false));

        expect(result.status).to.equal(9090);
        expect(stub.calledOnce).to.be.true;
    });

    it("should handle unexpected errors gracefully", async function () {
        const stub = sinon.stub(sails.models.customer, "findOne").throws(new Error("Database error"));

        const result = await BankAccount.linkBankAccount(getOpts(false));

        expect(result).to.deep.equal({ status: 9087, err: 9087 });
        expect(stub.calledOnce).to.be.true;
    });
    it("should handle case when TransField.findOne returns null", async () => {

        sinon.stub(common, "convertToNestedFromFlat").callsFake(o => o);

        sinon.stub(sails.models.customer, "findOne").resolves(sampleData.user);

        const dataTransField = sinon.stub(TransField, "findOne").resolves(null);

        const result = await BankAccount.linkBankAccount(getOpts(false));

        expect(result).to.deep.equal({ status: 9087, err: 9087 });
        expect(dataTransField.calledOnce).to.be.true;

    });
    it("should generate checksum correctly when linking bank account", async function () {
        const USERDATA = sampleData.user;
        const ACCOUNTNO = sampleData.bankAccount.accountNumber;

        sinon.stub(sails.models.customer, "findOne").resolves(sampleData.user);
        sinon.stub(TransField, "findOne").resolves({ fieldName: "ACCOUNTNO", needSecured: false });

        const updateStub = sinon.stub(BankAccount, "update");
        updateStub.onFirstCall().resolves([]); // Inactive others
        updateStub.onSecondCall().resolves([{ id: "bankAcc123", client: USERDATA.channel, state: "active", status: "linked" }]);

        sinon.stub(BankAccount, "updateOne").callsFake(() => {
            return { set: sinon.stub().resolves({ id: "bankAcc123", checksum: "signedChecksum" }) };
        });

        const checksumStub = sinon.stub(crypto, "GenerateSignature").returns("signedChecksum");
        sinon.stub(BankAccount, "getChecksumData").returns("checksumData");

        const opts = {
            enquiry: false,
            SENDERCLIENT: USERDATA.channel,
            SENDERPHONE: USERDATA.phone,
            ACCOUNTNO,
            processedBy: USERDATA,
            SERVICEID: sampleData.service.id
        };

        const result = await BankAccount.linkBankAccount(opts);

        expect(checksumStub.calledOnceWith({ input: "checksumData", key: configEnv.RSA_CHECKSUM_KEY })).to.be.true;
        expect(result[0].status).to.equal("linked");
        expect(result[0].checksum).to.equal(undefined); // vì updateOne().set trả về trong stub, còn result là từ update()
    });

});
