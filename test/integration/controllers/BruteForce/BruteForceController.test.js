const assert = require("assert");
const sinon = require("sinon/lib/sinon.js");
const { expect } = require("chai");
const BruteForceController = require("../../../../api/controllers/BruteForceController");

describe("BruteForceController", () => {
  describe("findBruteForce", () => {
    let req, res;
    let testRecords = [];

    const createTestData = async () => {
      const mockData = [
        {
          client: "client1",
          lockEvent: "login",
          lockType: "account",
          limitBy: "device",
          isLockedAll: true,
          status: "active",
          blockInputs: [
            {
              inputIndex: 3,
              lockTime: 30,
              isRequireSupport: false,
              resetBlockInputTime: 60
            }
          ],
          failedNotification: "failed1",
          successNotification: "success1",
          lockedNotification: "locked1",
          createdBy: {
            id: "user1",
            name: "User 1",
            roles: ["admin"]
          }
        },
        {
          client: "client2",
          lockEvent: "transaction",
          lockType: "device",
          limitBy: "account",
          isLockedAll: false,
          status: "locked",
          blockInputs: [
            {
              inputIndex: 5,
              lockTime: 60,
              isRequireSupport: true,
              resetBlockInputTime: 120
            }
          ],
          failedNotification: "failed2",
          successNotification: "success2",
          lockedNotification: "locked2",
          createdBy: {
            id: "user2",
            name: "User 2",
            roles: ["admin"]
          }
        },
        {
          client: "client1",
          lockEvent: "resetPin",
          lockType: "accountOnDevice",
          limitBy: "device",
          isLockedAll: true,
          status: "active",
          blockInputs: [
            {
              inputIndex: 3,
              lockTime: 15,
              isRequireSupport: false,
              resetBlockInputTime: 30
            }
          ],
          failedNotification: "failed3",
          successNotification: "success3",
          lockedNotification: "locked3",
          createdBy: {
            id: "user1",
            name: "User 1",
            roles: ["admin"]
          }
        }
      ];
      
      // Insert test records into the database
      const records = await BruteForce.createEach(mockData).fetch();
      console.log("🚀 ~ createTestData ~ records:", records)
      testRecords = records;
      return records;
    };

    const cleanTestData = async () => {
      if (testRecords.length > 0) {
        const recordIds = testRecords.map(record => record.id);
        await BruteForce.destroy({ id: { in: recordIds } });
      }
    };

    before(async () => {
      await createTestData();
    });

    after(async () => {
      await cleanTestData();
    });

    beforeEach(() => {
      req = {
        body: {},
        info: {
          user: {
            id: "testUser",
            name: "Test User",
            roles: ["admin"]
          },
          objClient: {
            code: "TEST"
          }
        }
      };
      
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        badRequest: sinon.spy(),
        notFound: sinon.spy(),
        json: sinon.spy()
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should return all brute force records when no filters are applied", async () => {
      req.body = {
        skip: 0,
        limit: 10
      };

      await BruteForceController.findBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response).to.have.property("data");
    });

    it("Should filter by client correctly", async () => {
      const client = "client1";
      const filteredRecords = testRecords.filter(r => r.client === client);
      
      req.body = {
        client: client,
        skip: 0,
        limit: 10
      };

      await BruteForceController.findBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.total).to.equal(filteredRecords.length);
      expect(response.data.length).to.equal(filteredRecords.length);
      
      // Verify all returned records have the correct client
      response.data.forEach(record => {
        expect(record.client).to.equal(client);
      });
    });

    it("Should filter by status correctly", async () => {
      const status = "locked";
      const filteredRecords = testRecords.filter(r => r.status === status);
      
      req.body = {
        status: status,
        skip: 0,
        limit: 10
      };

      await BruteForceController.findBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.total).to.equal(filteredRecords.length);
      expect(response.data.length).to.equal(filteredRecords.length);
      
      // Verify all returned records have the correct status
      response.data.forEach(record => {
        expect(record.status).to.equal(status);
      });
    });

    it("Should filter by lockType correctly", async () => {
      const lockType = "device";
      req.body = {
        lockType: lockType,
        skip: 0,
        limit: 10
      };

      await BruteForceController.findBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      
      // Verify all returned records have the correct lockType
      response.data.forEach(record => {
        expect(record.lockType).to.equal(lockType);
      });
    });

    it("Should filter by isLockedAll correctly", async () => {
      const isLockedAll = true;
      
      req.body = {
        isLockedAll: isLockedAll,
        skip: 0,
        limit: 10
      };

      await BruteForceController.findBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      
      // Verify all returned records have the correct isLockedAll value
      response.data.forEach(record => {
        expect(record.isLockedAll).to.equal(isLockedAll);
      });
    });

    it("Should filter by lockEvent correctly", async () => {
      const lockEvent = "login";
      
      req.body = {
        lockEvent: lockEvent,
        skip: 0,
        limit: 10
      };

      await BruteForceController.findBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      
      // Verify all returned records contain the lockEvent string
      response.data.forEach(record => {
        expect(record.lockEvent.toLowerCase()).to.include(lockEvent);
      });
    });

    it("Should honor pagination parameters correctly", async () => {
      req.body = {
        skip: 1,
        limit: 1
      };

      await BruteForceController.findBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.data.length).to.equal(1);
    });

    it("Should call serverError when an exception occurs", async () => {
      // Create a stub that throws an error
      sinon.stub(BruteForce, "getDatastore").throws(new Error("Test error"));
      
      await BruteForceController.findBruteForce(req, res);
      
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });
  });

  describe("createBruteForce", () => {
    let req, res;
    let testRecords = [];
    
    const cleanTestData = async () => {
      if (testRecords.length > 0) {
        const recordIds = testRecords.map(record => record.id);
        await BruteForce.destroy({ id: { in: recordIds } });
      }
      
      // Also clean up any records created during test execution
      const createdRecords = await BruteForce.find({ 
        or: [
          { client: "testClient" },
          { lockEvent: "testEvent" }
        ]
      });
      
      if (createdRecords.length > 0) {
        const recordIds = createdRecords.map(record => record.id);
        await BruteForce.destroy({ id: { in: recordIds } });
      }
    };

    // Create a record that will be used to test duplicate error
    const createExistingRecord = async () => {
      const existingRecord = await BruteForce.create({
        client: "testClient",
        lockEvent: "existingEvent",
        lockType: "account",
        limitBy: "device",
        isLockedAll: true,
        blockInputs: [
          {
            inputIndex: 3,
            lockTime: 30,
            isRequireSupport: false,
            resetBlockInputTime: 60
          }
        ],
        failedNotification: "failed",
        successNotification: "success",
        lockedNotification: "locked",
        createdBy: {
          id: "testUser",
          name: "Test User",
          roles: ["admin"]
        }
      }).fetch();
      
      testRecords.push(existingRecord);
      return existingRecord;
    };

    before(async () => {
      await createExistingRecord();
    });

    after(async () => {
      await cleanTestData();
    });

    beforeEach(() => {
      req = {
        body: {
          client: "testClient",
          lockEvent: "testEvent",
          lockType: "account",
          limitBy: "device",
          isLockedAll: true,
          blockInputs: [
            {
              inputIndex: 3,
              lockTime: 30,
              isRequireSupport: false,
              resetBlockInputTime: 60
            }
          ],
          failedNotification: "failedNotification",
          successNotification: "successNotification",
          lockedNotification: "lockedNotification"
        },
        info: {
          user: {
            id: "testUser",
            name: "Test User",
            roles: ["admin"]
          },
          client: {
            code: "TEST"
          }
        }
      };
      
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        badRequest: sinon.spy(),
        notFound: sinon.spy(),
        json: sinon.spy()
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should create a brute force record successfully", async () => {
      await BruteForceController.createBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      
      // Verify record was created in database
      const createdRecord = await BruteForce.findOne({ 
        client: req.body.client,
        lockEvent: req.body.lockEvent
      });
      
      expect(createdRecord).to.not.be.null;
      expect(createdRecord.client).to.equal(req.body.client);
      expect(createdRecord.lockEvent).to.equal(req.body.lockEvent);
      expect(createdRecord.lockType).to.equal(req.body.lockType);
      expect(createdRecord.limitBy).to.equal(req.body.limitBy);
      expect(createdRecord.isLockedAll).to.equal(req.body.isLockedAll);
      expect(createdRecord.failedNotification).to.equal(req.body.failedNotification);
      expect(createdRecord.successNotification).to.equal(req.body.successNotification);
      expect(createdRecord.lockedNotification).to.equal(req.body.lockedNotification);
      expect(createdRecord.blockInputs).to.deep.equal(req.body.blockInputs);
      
      // Verify createdBy fields
      expect(createdRecord.createdBy.id).to.equal(req.info.user.id);
      expect(createdRecord.createdBy.name).to.equal(req.info.user.name);
      expect(createdRecord.createdBy.roles).to.deep.equal(req.info.user.roles);
      
      // Add to test records for cleanup
      testRecords.push(createdRecord);
    });

    it("Should return invalidParams when required fields are missing", async () => {
      // Test missing lockType
      const originalLockType = req.body.lockType;
      req.body.lockType = null;
      
      await BruteForceController.createBruteForce(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
      
      // Reset and test missing lockEvent
      res.invalidParams.resetHistory();
      req.body.lockType = originalLockType;
      req.body.lockEvent = null;
      
      await BruteForceController.createBruteForce(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
      
      // Reset and test missing client
      res.invalidParams.resetHistory();
      req.body.lockEvent = "testEvent";
      req.body.client = null;
      
      await BruteForceController.createBruteForce(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
      
      // Reset and test empty blockInputs
      res.invalidParams.resetHistory();
      req.body.client = "testClient";
      req.body.blockInputs = [];
      
      await BruteForceController.createBruteForce(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return error when a brute force record with same lockEvent and client already exists", async () => {
      // Use the lockEvent from the record created in before hook
      req.body.lockEvent = "existingEvent";
      
      await BruteForceController.createBruteForce(req, res);
      
      sinon.assert.calledOnce(res.json);
      sinon.assert.notCalled(res.ok);
      
      // Verify the error code
      const errorResponse = res.json.getCall(0).args[0];
      expect(errorResponse).to.equal(respCode.ERR_EXISTED_SECURITY_EVENT);
    });

    it("Should handle database errors when checking for existing records", async () => {
      // Stub BruteForce.findOne to throw an error
      sinon.stub(BruteForce, "findOne").throws(new Error("Test database error"));
      
      await BruteForceController.createBruteForce(req, res);
      
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });

    it("Should handle database errors when creating new record", async () => {
      // Allow findOne to work normally
      sinon.stub(BruteForce, "findOne").resolves(null);
      
      // But make create throw an error
      sinon.stub(BruteForce, "create").throws(new Error("Test database error"));
      
      await BruteForceController.createBruteForce(req, res);
      
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });
  });

  describe("updateBruteForce", () => {
    let req, res;
    let testRecords = [];
    
    const createTestData = async () => {
      const mockData = [
        {
          client: "updateClient1",
          lockEvent: "updateEvent1",
          lockType: "account",
          limitBy: "device",
          isLockedAll: true,
          blockInputs: [
            {
              inputIndex: 3,
              lockTime: 30,
              isRequireSupport: false,
              resetBlockInputTime: 60
            }
          ],
          failedNotification: "failed1",
          successNotification: "success1",
          lockedNotification: "locked1",
          createdBy: {
            id: "user1",
            name: "User 1",
            roles: ["admin"]
          }
        },
        {
          client: "updateClient2",
          lockEvent: "updateEvent2",
          lockType: "device",
          limitBy: "account",
          isLockedAll: false,
          blockInputs: [
            {
              inputIndex: 5,
              lockTime: 60,
              isRequireSupport: true,
              resetBlockInputTime: 120
            }
          ],
          failedNotification: "failed2",
          successNotification: "success2",
          lockedNotification: "locked2",
          createdBy: {
            id: "user2",
            name: "User 2",
            roles: ["admin"]
          }
        }
      ];
      
      // Insert test records into the database
      const records = await BruteForce.createEach(mockData).fetch();
      testRecords = records;
      return records;
    };

    const cleanTestData = async () => {
      if (testRecords.length > 0) {
        const recordIds = testRecords.map(record => record.id);
        await BruteForce.destroy({ id: { in: recordIds } });
      }
      
      // Also clean up any other records created during test execution
      const createdRecords = await BruteForce.find({ 
        or: [
          { client: { contains: "updateClient" } },
          { lockEvent: { contains: "updateEvent" } }
        ]
      });
      
      if (createdRecords.length > 0) {
        const recordIds = createdRecords.map(record => record.id);
        await BruteForce.destroy({ id: { in: recordIds } });
      }
    };

    before(async () => {
      await createTestData();
    });

    after(async () => {
      await cleanTestData();
    });

    beforeEach(() => {
      // Use the first test record for update tests
      const recordToUpdate = testRecords[0];
      
      req = {
        body: {
          id: recordToUpdate.id,
          client: recordToUpdate.client,
          lockEvent: recordToUpdate.lockEvent,
          lockType: "accountOnDevice", // Changed from original
          limitBy: "account", // Changed from original
          isLockedAll: false, // Changed from original
          blockInputs: [
            {
              inputIndex: 4, // Changed from original
              lockTime: 45, // Changed from original
              isRequireSupport: true, // Changed from original
              resetBlockInputTime: 90 // Changed from original
            }
          ],
          failedNotification: "updatedFailedNotification",
          successNotification: "updatedSuccessNotification",
          lockedNotification: "updatedLockedNotification"
        },
        info: {
          user: {
            id: "updateTestUser",
            name: "Update Test User",
            roles: ["admin"]
          },
          client: {
            code: "TEST"
          }
        }
      };
      
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        badRequest: sinon.spy(),
        notFound: sinon.spy(),
        json: sinon.spy()
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should update a brute force record successfully", async () => {
      await BruteForceController.updateBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      
      // Verify record was updated in database
      const updatedRecord = await BruteForce.findOne({ id: req.body.id });
      
      expect(updatedRecord).to.not.be.null;
      expect(updatedRecord.client).to.equal(req.body.client);
      expect(updatedRecord.lockEvent).to.equal(req.body.lockEvent);
      expect(updatedRecord.lockType).to.equal(req.body.lockType);
      expect(updatedRecord.limitBy).to.equal(req.body.limitBy);
      expect(updatedRecord.isLockedAll).to.equal(req.body.isLockedAll);
      expect(updatedRecord.failedNotification).to.equal(req.body.failedNotification);
      expect(updatedRecord.successNotification).to.equal(req.body.successNotification);
      expect(updatedRecord.lockedNotification).to.equal(req.body.lockedNotification);
      expect(updatedRecord.blockInputs).to.deep.equal(req.body.blockInputs);
      
      // Verify updatedBy fields
      expect(updatedRecord.updatedBy.id).to.equal(req.info.user.id);
      expect(updatedRecord.updatedBy.name).to.equal(req.info.user.name);
      expect(updatedRecord.updatedBy.roles).to.deep.equal(req.info.user.roles);
    });

    it("Should return invalidParams when required fields are missing", async () => {
      // Test missing lockType
      const originalLockType = req.body.lockType;
      req.body.lockType = null;
      
      await BruteForceController.updateBruteForce(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
      
      // Reset and test missing lockEvent
      res.invalidParams.resetHistory();
      req.body.lockType = originalLockType;
      req.body.lockEvent = null;
      
      await BruteForceController.updateBruteForce(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
      
      // Reset and test missing client
      res.invalidParams.resetHistory();
      req.body.lockEvent = testRecords[0].lockEvent;
      req.body.client = null;
      
      await BruteForceController.updateBruteForce(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
      
      // Reset and test empty blockInputs
      res.invalidParams.resetHistory();
      req.body.client = testRecords[0].client;
      req.body.blockInputs = [];
      
      await BruteForceController.updateBruteForce(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return error when a brute force record with same lockEvent and client already exists", async () => {
      // Try to update with lockEvent and client from the second test record
      req.body.lockEvent = testRecords[1].lockEvent;
      req.body.client = testRecords[1].client;
      
      await BruteForceController.updateBruteForce(req, res);
      
      sinon.assert.calledOnce(res.json);
      sinon.assert.notCalled(res.ok);
      
      // Verify the error code
      const errorResponse = res.json.getCall(0).args[0];
      expect(errorResponse).to.equal(respCode.ERR_EXISTED_SECURITY_EVENT);
    });

    it("Should handle database errors when checking for existing records", async () => {
      // Stub BruteForce.findOne to throw an error
      sinon.stub(BruteForce, "findOne").throws(new Error("Test database error"));
      
      await BruteForceController.updateBruteForce(req, res);
      
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });

    it("Should handle database errors when updating record", async () => {
      // Allow findOne to work normally
      const originalFindOne = BruteForce.findOne;
      sinon.stub(BruteForce, "findOne").callsFake(async (criteria) => {
        if (criteria.id) {
          return originalFindOne(criteria);
        }
        return null; // For duplicate check
      });
      
      // But make update throw an error
      sinon.stub(BruteForce, "update").throws(new Error("Test database error"));
      
      await BruteForceController.updateBruteForce(req, res);
      
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });
  });

  describe("deleteBruteForce", () => {
    let req, res;
    let testRecords = [];
    
    const createTestData = async () => {
      const mockData = {
        client: "deleteClient",
        lockEvent: "deleteEvent",
        lockType: "account",
        limitBy: "device",
        isLockedAll: true,
        blockInputs: [
          {
            inputIndex: 3,
            lockTime: 30,
            isRequireSupport: false,
            resetBlockInputTime: 60
          }
        ],
        failedNotification: "failed",
        successNotification: "success",
        lockedNotification: "locked",
        createdBy: {
          id: "user1",
          name: "User 1",
          roles: ["admin"]
        }
      };
      
      // Insert test record into the database
      const record = await BruteForce.create(mockData).fetch();
      testRecords.push(record);
      return record;
    };

    const cleanTestData = async () => {
      if (testRecords.length > 0) {
        const recordIds = testRecords.map(record => record.id);
        await BruteForce.destroy({ id: { in: recordIds } });
      }
      
      // Also clean up any other records created during test execution
      const createdRecords = await BruteForce.find({ 
        or: [
          { client: "deleteClient" },
          { lockEvent: "deleteEvent" }
        ]
      });
      
      if (createdRecords.length > 0) {
        const recordIds = createdRecords.map(record => record.id);
        await BruteForce.destroy({ id: { in: recordIds } });
      }
    };

    before(async () => {
      await createTestData();
    });

    after(async () => {
      await cleanTestData();
    });

    beforeEach(() => {
      // Use the test record for delete tests
      const recordToDelete = testRecords[0];
      console.log("🚀 ~ beforeEach ~ recordToDelete:", recordToDelete.id)
      
      req = {
        body: {
          id: recordToDelete.id
        },
        info: {
          user: {
            id: "deleteTestUser",
            name: "Delete Test User",
            roles: ["admin"]
          },
          client: {
            code: "TEST"
          }
        }
      };
      
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        badRequest: sinon.spy(),
        notFound: sinon.spy(),
        json: sinon.spy()
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should delete a brute force record successfully", async () => {
      // Verify the record exists before deletion
      const recordBeforeDelete = await BruteForce.findOne({ id: req.body.id });
      expect(recordBeforeDelete).to.not.be.null;
      
      await BruteForceController.deleteBruteForce(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      
      // Verify record was deleted from database
      const deletedRecord = await BruteForce.findOne({ id: req.body.id });
      expect(deletedRecord).to.be.undefined;
      
    });

    it("Should return badRequest when id is missing", async () => {
      req.body.id = null;
      
      await BruteForceController.deleteBruteForce(req, res);
      
      sinon.assert.calledOnce(res.badRequest);
    });

    it("Should handle database errors when deleting record", async () => {
      const newRecord = await createTestData();
      req.body.id = newRecord.id;
      
      sinon.stub(BruteForce, "delete").throws(new Error("Test database error"));
      
      await BruteForceController.deleteBruteForce(req, res);
      
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
      
      const recordAfterError = await BruteForce.findOne({ id: newRecord.id });
      expect(recordAfterError).to.not.be.null;
    });

    it("Should still return ok even if record doesn't exist", async () => {
      // Use a non-existent ID
      req.body.id = "nonexistentid";
      
      await BruteForceController.deleteBruteForce(req, res);
      
      // Should still return ok (idempotent delete)
      sinon.assert.calledOnce(res.ok);
      sinon.assert.notCalled(res.serverError);
    });
  });
}); 