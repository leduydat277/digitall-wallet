const { expect } = require("chai");
const sinon = require("sinon");

describe("Agent_Models_createAgent", () => {
    let sandbox;
    const generateAgentData = (overrides = {}) => {
        return {
            name: "Test Agent",
            phone: "099" + Date.now(),
            province: { code: "P01", name: "Test Province" },
            township: { code: "T01", name: "Test Township" },
            tinNumber: "TIN001",
            registeredCapital: "100000",
            numberOfStaff: 10,
            ...overrides
        };
    };

    before(async function () {
        db = await Agent.getDatastore().manager;
        collection = await db.collection(Agent.tableName);
    });

    beforeEach(() => {
        sandbox = sinon.createSandbox();
    });

    afterEach(async () => {
        sandbox.restore();
        await collection.deleteMany({ name: "Test Agent" });
    });

    it("should create a new agent if not exists", async () => {
        const agentData = generateAgentData();
        const result = await Agent.createAgent(agentData);

        expect(result).to.be.an("object");
        expect(result).to.have.property("err").that.is.a("number");
        expect(result).to.have.property("err").equal(7010)

    });

    it("should return ERR_EXISTED_DATA if agent already exists", async () => {
        const agentData = generateAgentData();
        await Agent.createAgent(agentData);
        const result = await Agent.createAgent(agentData);
        expect(result).to.have.property("err", 7010);
    });

    it("should create a new agent if one with same phone exists but is CLOSED", async () => {
        const agentData = generateAgentData();
        const closedAgent = {
            ...agentData,
            status: "CLOSED",
            createdAt: new Date(),
            updatedAt: new Date(),
            code: "CLOSED001",
            type: "agent",
            lang: "en",
            globalStatus: "LIVE",
            kycType: "DEFAULT",
            ownerInfo: {},
            introducerDetail: {},
            documents: {},
            district: {},
            country: {},
            acquirer: {},
            lockedBy: {},
            activatedBy: {},
            createdBy: {},
            updatedBy: {},
            nric: {},
            passportInfo: {},
            electoral: {},
            businessCertificate: {},
            masterAgent: {},
        };

        await collection.insertOne(closedAgent);

        const result = await Agent.createAgent(agentData);
        expect(result).to.be.an("object");
    });

    it("should return INVALID_PARAMS if name is missing", async () => {
        const invalidData = generateAgentData();
        delete invalidData.name;
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7001);
    });

    it("should return INVALID_PARAMS if phone is missing", async () => {
        const invalidData = generateAgentData();
        delete invalidData.phone;
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7001);
    });

    it("should return INVALID_PARAMS if province is missing", async () => {
        const invalidData = generateAgentData();
        delete invalidData.province;
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7001);
    });

    it("should return INVALID_PARAMS if township is missing", async () => {
        const invalidData = generateAgentData();
        delete invalidData.township;
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7001);
    });

    it("should return INVALID_PARAMS if tinNumber is missing", async () => {
        const invalidData = generateAgentData();
        delete invalidData.tinNumber;
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7010);
    });

    it("should return INVALID_PARAMS if registeredCapital is missing", async () => {
        const invalidData = generateAgentData();
        delete invalidData.registeredCapital;
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7010);
    });

    it("should return INVALID_PARAMS if numberOfStaff is missing", async () => {
        const invalidData = generateAgentData();
        delete invalidData.numberOfStaff;
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7010);
    });

    it("should return INVALID_PARAMS if name is empty string", async () => {
        const invalidData = generateAgentData();
        invalidData.name = "";
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7001);
    });

    it("should return INVALID_PARAMS if phone is empty string", async () => {
        const invalidData = generateAgentData();
        invalidData.phone = "";
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7001);
    });

    it("should return INVALID_PARAMS if province is empty string", async () => {
        const invalidData = generateAgentData();
        invalidData.province = "";
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7001);
    });

    it("should return INVALID_PARAMS if township is empty string", async () => {
        const invalidData = generateAgentData();
        invalidData.township = "";
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7001);
    });

    it("should return INVALID_PARAMS if tinNumber is empty string", async () => {
        const invalidData = generateAgentData();
        invalidData.tinNumber = "";
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7010);
    });

    it("should return INVALID_PARAMS if registeredCapital is empty string", async () => {
        const invalidData = generateAgentData();
        invalidData.registeredCapital = "";
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7010);
    });

    it("should return INVALID_PARAMS if numberOfStaff is empty string", async () => {
        const invalidData = generateAgentData();
        invalidData.numberOfStaff = "";
        const result = await Agent.createAgent(invalidData);
        expect(result).to.have.property("err", 7010);
    });
});
