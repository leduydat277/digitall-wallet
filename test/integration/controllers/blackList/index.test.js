const chai = require("chai");
const expect = chai.expect;
const sinon = require("sinon");

const BlacklistController = require("../../../../api/controllers/BlacklistController");

describe('BlacklistController - listBlacklist', function () {
    let createdBlacklistId,req,res;

    before(async function () {
        req = { body:{}};
        res= createMockResponse()
        let newBlacklist = await Blacklist.create({
            name: "John Doe",
            blockBy: {
                ip: "192.168.1.1",
                deviceId: "device123",
                phone: "0987654321",
                citizenId: "123456789"
            },
            blockLevel: { level: "warning" },
            note: "Test entry"
        }).fetch();

        createdBlacklistId = newBlacklist.id;
    });

    after(async function () {
        if(createdBlacklistId && createdBlacklistId.id){
            const existsBlacklist = await Blacklist.findOne({id: createdBlacklistId });
            if (existsBlacklist) await Blacklist.destroy({  id: createdBlacklistId });
        } 
    });

    it('should return all blacklisted users with default pagination', async function () {
         req.body =  { skip: 0, limit: 10 } 

        let response = await BlacklistController.listBlacklist(req, res);
        expect(response).to.have.property('data').that.is.an('array');
        expect(response.data.length).to.be.greaterThan(0);
    });

    it('should return blacklisted users filtered by name', async function () {
         req.body= { name: "John" } ;
       

        let response = await BlacklistController.listBlacklist(req, res);
        expect(response.data).to.be.an('array').with.length.greaterThan(0);
        expect(response.data[0].name).to.include("John");
    });

    it('should return blacklisted users filtered by IP', async function () {
         req.body={ ip: "192.168.1.1" };

        let response = await BlacklistController.listBlacklist(req, res);
        expect(response.data[0].blockBy.ip).to.equal("192.168.1.1");
    });

    it('should return blacklisted users filtered by deviceId', async function () {
       req.body= { deviceId: "device123" } ;
       

        let response = await BlacklistController.listBlacklist(req, res);
        expect(response.data[0].blockBy.deviceId).to.equal("device123");
    });

    it('should return blacklisted users filtered by phone', async function () {
         req.body= { phone: "0987654321" } ;
     

        let response = await BlacklistController.listBlacklist(req, res);
        expect(response.data[0].blockBy.phone).to.equal("0987654321");
    });

    it('should return blacklisted users filtered by citizenId', async function () {
         req.body =  { citizenId: "123456789" } ;

        let response = await BlacklistController.listBlacklist(req, res);
        expect(response.data[0].blockBy.citizenId).to.equal("123456789");
    });

    it('should return an empty list when filtering with a non-existing name', async function () {
         req.body= { name: "NonExistingName" } ;
    
        let response = await BlacklistController.listBlacklist(req, res);
        expect(response.data).to.be.an('array').with.lengthOf(0);
    });

    it('should return an error for invalid skip or limit', async function () {
        req.body= { skip: "invalid", limit: "invalid" } ;

        await BlacklistController.listBlacklist(req, res);
        expect(res.badRequest.calledOnce).to.be.true;
    });
});


describe('BlacklistController - addBlacklist', function () {
    let req, res, createdBlacklistId;

    before(function () {
        req = {
            body: {
                name: "Dev-Test",
                ip: "192.168.1.1",
                deviceId: "device123",
                phone: "0987654333",
                citizenId: "123456789",
                blockLevel: { level: "warning", notification: "email", target: ["admin"] },
                note: "Suspicious activity"
            },
            info: { user: { id: "1", name: "Admin" }, client: { code: "TEST" } },
            headers: {},
            ipSource: "127.0.0.1",
            connection: { remoteAddress: ""}
        };
        res = createMockResponse();
    });

    after(async function () {
        if (createdBlacklistId) {
            const existsBlacklist = await Blacklist.findOne({id: createdBlacklistId });
            if (existsBlacklist) await Blacklist.destroy({  id: createdBlacklistId });
        
            createdBlacklistId = null;
        }
    });

    it('should add a new blacklist entry successfully', async function () {
        await BlacklistController.addBlacklist(req, res);
        expect(res.ok.calledOnce).to.be.true;

        let dbEntry = await Blacklist.findOne({ name: "Dev-Test" });
        expect(dbEntry).to.exist;
        expect(dbEntry.blockBy.ip).to.equal("192.168.1.1");
        createdBlacklistId = dbEntry.id;
    });

    it('should return invalidParams when required fields are missing', async function () {
        req.body = { name: "Dev-Test" };
        await BlacklistController.addBlacklist(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return badRequest for invalid data types', async function () {
        req.body = {
            name: 123, 
            ip: "192.168.1.1",
            blockLevel: { level: "warning", notification: "email", target: ["admin"] }
        };
        await BlacklistController.addBlacklist(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });
});



describe('BlacklistController - updateBlacklist', function () {
    let req, res, blacklistEntry, logStub;

    beforeEach(async function () {
        res = createMockResponse();

        logStub = sinon.stub(log, 'logFile');

        blacklistEntry = await Blacklist.create({
            name: "John Doe",
            blockBy: { ip: "192.168.1.1", deviceId: "device123", phone: "0987654321", citizenId: "123456789" },
            blockLevel: { level: "warning", notification: "email", target: ["admin"] },
            note: "Initial entry"
        }).fetch();

        req = {
            body: {
                id: blacklistEntry.id, 
                name: "Updated Name",
                ip: "192.168.1.2",
                deviceId: "device456",
                phone: "0123456789",
                citizenId: "987654321",
                blockLevel: { level: "block", notification: "sms", target: ["user"] },
                note: "Updated note"
            },
            info: { user: { id: "1", name: "Admin" }, client: { code: "TEST" } },
            headers: {},
            ipSource: "127.0.0.1",
            connection: { remoteAddress: ""}
        };
    });

    afterEach(async function () {
        if (blacklistEntry && blacklistEntry.id) {
            const existsBlacklist = await Blacklist.findOne({id: blacklistEntry.id });
            if (existsBlacklist) await Blacklist.destroy({ id: blacklistEntry.id });
            blacklistEntry = null;
        }

        logStub.restore();
    });

    it('should update a blacklist entry successfully', async function () {
        await BlacklistController.updateBlacklist(req, res);

        expect(res.ok.calledOnce).to.be.true;

        expect(logStub.calledOnce).to.be.true;

        let updatedEntry = await Blacklist.findOne({ id: req.body.id });
        expect(updatedEntry).to.exist;
        expect(updatedEntry.name).to.equal("Updated Name");
        expect(updatedEntry.blockBy.ip).to.equal("192.168.1.2");
    });

    it('should return notFound if blacklist ID does not exist', async function () {
        req.body.id = "12312321313"; 
        await BlacklistController.updateBlacklist(req, res);

        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return invalidParams when required fields are missing', async function () {
        req.body = { id: blacklistEntry.id };
        await BlacklistController.updateBlacklist(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return badRequest for invalid data types', async function () {
        req.body.name = 123;
        await BlacklistController.updateBlacklist(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });
});

describe('BlacklistController - deleteBlacklist', function () {
    let req, res, blacklistEntry, logStub;

    beforeEach(async function () {
        res = createMockResponse();

        logStub = sinon.stub(log, 'logFile');

        blacklistEntry = await Blacklist.create({
            name: "John Doe",
            blockBy: { ip: "192.168.1.1", deviceId: "device123", phone: "0987654321", citizenId: "123456789" },
            blockLevel: { level: "warning", notification: "email", target: ["admin"] },
            note: "Initial entry"
        }).fetch();

        req = {
            body: { id: blacklistEntry.id },
            info: { user: { id: "1", name: "Admin" }, client: { code: "TEST" } },
            headers: {},
            ipSource: "127.0.0.1",
            connection: { remoteAddress: ""}
        };
    });

    afterEach(async function () {
        if (blacklistEntry && blacklistEntry.id) {
            const existsBlacklist = await Blacklist.findOne({id: blacklistEntry.id });
            if (existsBlacklist) await Blacklist.destroy({ id: blacklistEntry.id });
            blacklistEntry = null;
        }

        logStub.restore();
    });

    it('should delete a blacklist entry successfully', async function () {
        await BlacklistController.deleteBlacklist(req, res);

        expect(res.ok.calledOnce).to.be.true;

        expect(logStub.calledOnce).to.be.true;

        let deletedEntry = await Blacklist.findOne({ id: req.body.id });
        expect(deletedEntry).to.be.undefined;
        
    });

    it('should return notFound if blacklist ID does not exist', async function () {
        req.body.id = "non_existing_id"; 
        await BlacklistController.deleteBlacklist(req, res);

        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return invalidParams when ID is missing', async function () {
        req.body = {}; 
        await BlacklistController.deleteBlacklist(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });
});




function createMockResponse() {
  return {
    badRequest: sinon.stub(),
    error: sinon.stub(),
    ok: sinon.stub().callsFake((data) => {
      return data;
    }),
    serverError: sinon.stub(),
    notFound: sinon.stub(),
    invalidParams: sinon.stub(),
    json: sinon.stub(),
    dataInvalid: sinon.stub(),
  };
}
