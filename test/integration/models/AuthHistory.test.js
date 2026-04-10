const { expect } = require("chai");
const sinon = require("sinon");
const moment = require("moment");


describe("AuthHistory.handleAuthorizationFailure", () => {
    let sandbox;
    let data;

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        data = {
            phone: "123456789",
            user: "user1",
            client: "client1",
            lockEvent: "LOGIN_FAIL",
            transRefId: "tx123",
            status: "active",
            type: "login",
            deviceId: "dev1",
            ip: "127.0.0.1",
            createdBy: "admin",
            service: "auth"
        };

        BruteForce.cache = {
            "LOGIN_FAIL-client1-active": {
                blockInputs: [{ inputIndex: 2, resetBlockInputTime: 10, lockTime: 15 }],
                limitBy: "device",
                lockType: "device",
                timeout: moment().add(5, "minutes").toDate()
            }
        };

        sandbox.stub(Device, "find").returns({
            select: () => ({
                limit: () => Promise.resolve([{ deviceName: "Pixel 7" }])
            })
        });

        sandbox.stub(AuthHistory, "create").resolves();

        sandbox.stub(AuthHistory, "find").resolves([
            { createdAt: new Date() },
            { createdAt: new Date() }
        ]);

        sandbox.stub(log, "logFile");
        sandbox.stub(sails, "log");
    });

    afterEach(() => {
        sandbox.restore();
    });

    it("should create AuthHistory and return remainingIncorrectTimes = 0", async () => {
        const result = await AuthHistory.handleAuthorizationFailure(data);

        expect(AuthHistory.create.calledOnce).to.be.true;
        expect(result).to.have.property("remainingIncorrectTimes", 0);
        expect(result).to.have.property("lockTime", 15);
    });

    it("should return -1 if Device.find throws", async () => {
        Device.find.restore();
        sandbox.stub(Device, "find").throws(new Error("DB error"));

        const result = await AuthHistory.handleAuthorizationFailure(data);

        expect(result).to.equal(-1);
        expect(log.logFile.calledOnce).to.be.true;
    });

    it("should skip lock when remainingIncorrectTimes > 0", async () => {
        AuthHistory.find.resolves([{ createdAt: new Date() }]);

        const result = await AuthHistory.handleAuthorizationFailure(data);

        expect(result.remainingIncorrectTimes).to.equal(1);
        expect(result.lockTime).to.be.undefined;
    });

    it("should handle empty AuthHistory.find result gracefully", async () => {
        AuthHistory.find.resolves([]);

        const result = await AuthHistory.handleAuthorizationFailure(data);

        expect(result).to.be.an("object");
        expect(result).to.have.property("remainingIncorrectTimes");
    });


    it("should handle missing required fields in data", async () => {
        const badData = { ...data };
        delete badData.deviceId;

        const result = await AuthHistory.handleAuthorizationFailure(badData);

        expect(result).to.be.an("object");
        expect(result).to.have.property("remainingIncorrectTimes");
    });

    it("should handle error thrown by AuthHistory.create", async () => {
        AuthHistory.create.rejects(new Error("Create failed"));

        const result = await AuthHistory.handleAuthorizationFailure(data);

        expect(result).to.equal(-1);
        expect(log.logFile.calledOnce).to.be.true;
    });
});
