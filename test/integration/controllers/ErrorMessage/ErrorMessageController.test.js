const assert = require("assert");
const sinon = require("sinon/lib/sinon.js");
const { expect } = require("chai");
const ErrorMessageController = require("../../../../api/controllers/ErrorMessageController");

describe("ErrorMessageController", () => {
  describe("getListErrorMessage", () => {
    let req, res;
    let testRecords = [];

    const createTestData = async () => {
      const mockData = [
        {
          message: "error_test_1",
          language: {
            en: "Test error 1 in English",
            pt: "Teste de erro 1 em Português",
            tet: "Teste erru 1 iha Tetun",
          },
          createdBy: {
            name: "Test User",
            email: "test@example.com",
            client: "TEST",
            code: "TEST001",
            phone: "123456789",
          },
        },
        {
          message: "error_test_2",
          language: {
            en: "Test error 2 in English",
            pt: "Teste de erro 2 em Português",
            tet: "Teste erru 2 iha Tetun",
          },
          createdBy: {
            name: "Test User",
            email: "test@example.com",
            client: "TEST",
            code: "TEST001",
            phone: "123456789",
          },
        },
        {
          message: "error_test_3",
          language: {
            en: "Another test error in English",
            pt: "Outro teste de erro em Português",
            tet: "Seluk teste erru iha Tetun",
          },
          createdBy: {
            name: "Test User",
            email: "test@example.com",
            client: "TEST",
            code: "TEST001",
            phone: "123456789",
          },
        },
      ];

      testRecords = await ErrorMessage.createEach(mockData).fetch();
    };

    const cleanTestData = async () => {
      if (testRecords.length > 0) {
        const recordIds = testRecords.map((record) => record.id);
        await ErrorMessage.destroy({ id: recordIds });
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
            name: "Test User",
            email: "test@example.com",
            code: "TEST001",
            phone: "123456789",
          },
          client: {
            code: "TEST",
          },
        },
      };
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        notFound: sinon.spy(),
      };
    });

    afterEach(() => {
      sinon.restore();
    });

    it("Should return all error messages when no filters are applied", async () => {
      req.body = {
        skip: 0,
        limit: 10,
      };

      await ErrorMessageController.getListErrorMessage(req, res);

      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.data).to.be.an("array");
      expect(response.hasMore).to.be.false;
    });

    it("Should filter by message correctly", async () => {
      req.body = {
        message: "error_test_1",
        skip: 0,
        limit: 10,
      };

      await ErrorMessageController.getListErrorMessage(req, res);

      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.equal(1);
      expect(response.data[0].message).to.equal("error_test_1");
    });

    it("Should filter by English language text correctly", async () => {
      req.body = {
        languageEn: "Another",
        skip: 0,
        limit: 10,
      };

      await ErrorMessageController.getListErrorMessage(req, res);

      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.equal(1);
      expect(response.data[0].language.en).to.include("Another");
    });

    it("Should filter by Portuguese language text correctly", async () => {
      req.body = {
        languagePt: "Outro",
        skip: 0,
        limit: 10,
      };

      await ErrorMessageController.getListErrorMessage(req, res);

      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.equal(1);
      expect(response.data[0].language.pt).to.include("Outro");
    });

    it("Should filter by Tetum language text correctly", async () => {
      req.body = {
        languageTet: "Seluk",
        skip: 0,
        limit: 10,
      };

      await ErrorMessageController.getListErrorMessage(req, res);

      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.equal(1);
      expect(response.data[0].language.tet).to.include("Seluk");
    });

    it("Should honor pagination parameters correctly", async () => {
      req.body = {
        skip: 1,
        limit: 1,
      };

      await ErrorMessageController.getListErrorMessage(req, res);

      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.equal(1);
      expect(response.hasMore).to.be.true;
    });

    it("Should return empty array when no records match", async () => {
      req.body = {
        message: "non_existent_error_message",
        skip: 0,
        limit: 10,
      };

      await ErrorMessageController.getListErrorMessage(req, res);

      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response.data).to.be.an("array");
      expect(response.data.length).to.equal(0);
      expect(response.total).to.equal(0);
    });

    it("Should call serverError when an exception occurs", async () => {
      const errorStub = sinon
        .stub(ErrorMessage, "count")
        .throws(new Error("Test error"));

      await ErrorMessageController.getListErrorMessage(req, res);

      sinon.assert.calledOnce(res.serverError);
    });
  });

  describe("createErrorMessage", () => {
    let req, res;
    let testRecords = [];

    const cleanTestData = async () => {
        await ErrorMessage.destroy({ message: 'new_test_error' });

      if (testRecords.length > 0) {
        const recordIds = testRecords.map((record) => record.id);
        await ErrorMessage.destroy({ id: recordIds });
      }
    };

    after(async () => {
      await cleanTestData();
    });

    beforeEach(() => {
      req = {
        body: {
          message: "new_test_error",
          language: {
            en: "Test error message in English",
            pt: "Mensagem de erro de teste em Português",
            tet: "Mensajen erru teste iha Tetun",
          },
        },
        info: {
          user: {
            name: "Test User",
            email: "test@example.com",
            code: "TEST001",
            phone: "123456789",
          },
          client: {
            code: "TEST",
          },
        },
      };
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        notFound: sinon.spy(),
      };

      // Stub pubsub.publish to prevent actual publishing during tests
      sinon.stub(pubsub, "publish");
    });

    afterEach(async () => {
      sinon.restore();
      // Clean up any records created during the test
      await cleanTestData();
    });

    it("Should create a new error message successfully", async () => {
      await ErrorMessageController.createErrorMessage(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const createdRecord = res.ok.getCall(0).args[0];

      // Store the created record for cleanup
      testRecords.push(createdRecord);

      // Verify record fields
      expect(createdRecord).to.have.property("id");
      expect(createdRecord.message).to.equal("new_test_error");
      expect(createdRecord.language.en).to.equal(
        "Test error message in English"
      );
      expect(createdRecord.language.pt).to.equal(
        "Mensagem de erro de teste em Português"
      );
      expect(createdRecord.language.tet).to.equal(
        "Mensajen erru teste iha Tetun"
      );

      // Verify createdBy fields
      expect(createdRecord.createdBy.name).to.equal("Test User");
      expect(createdRecord.createdBy.email).to.equal("test@example.com");
      expect(createdRecord.createdBy.client).to.equal("TEST");
      expect(createdRecord.createdBy.code).to.equal("TEST001");
      expect(createdRecord.createdBy.phone).to.equal("123456789");

      // Verify pubsub was called
      sinon.assert.calledWith(pubsub.publish, "REFRESH_ERROR_MESSAGE", {});

      
    });

    it("Should return invalidParams when message is missing", async () => {
      req.body.message = null;

      await ErrorMessageController.createErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return invalidParams when English language is missing", async () => {
      req.body.language.en = null;

      await ErrorMessageController.createErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return invalidParams when Portuguese language is missing", async () => {
      req.body.language.pt = null;

      await ErrorMessageController.createErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return invalidParams when Tetum language is missing", async () => {
      req.body.language.tet = null;

      await ErrorMessageController.createErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return error when message already exists", async () => {
      // First create a message
      await ErrorMessageController.createErrorMessage(req, res);
      const createdRecord = res.ok.getCall(0).args[0];
      testRecords.push(createdRecord);

      // Reset spies
      res.ok.resetHistory();
      res.error.resetHistory();

      // Try to create the same message again
      await ErrorMessageController.createErrorMessage(req, res);

      sinon.assert.calledOnce(res.error);
      sinon.assert.notCalled(res.ok);
      expect(res.error.getCall(0).args[0]).to.equal(
        respCode.ERROR_MESSAGE_HAS_EXISTED
      );
    });

    it("Should handle database errors when creating message", async () => {
      // Stub ErrorMessage.create to simulate a database error
      sinon.stub(ErrorMessage, "create").rejects(new Error("Database error"));

      await ErrorMessageController.createErrorMessage(req, res);

      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return error when creation fails", async () => {
      // Stub ErrorMessage.create to return null (creation failed)
      sinon.stub(ErrorMessage, "create").resolves(null);

      await ErrorMessageController.createErrorMessage(req, res);

      sinon.assert.calledOnce(res.error);
      expect(res.error.getCall(0).args[0]).to.equal(
        respCode.CREATE_ERROR_MESSAGE_ERROR
      );
    });
  });

  describe("updateErrorMessage", () => {
    let req, res;
    let testRecords = [];

    const createTestData = async () => {
      const mockData = {
        message: "error_to_update",
        language: {
          en: "Original error message in English",
          pt: "Mensagem de erro original em Português",
          tet: "Mensajen erru original iha Tetun",
        },
        createdBy: {
          name: "Test User",
          email: "test@example.com",
          client: "TEST",
          code: "TEST001",
          phone: "123456789",
        },
      };

      const record = await ErrorMessage.create(mockData).fetch();
      testRecords.push(record);
      return record;
    };

    const cleanTestData = async () => {
      if (testRecords.length > 0) {
        const recordIds = testRecords.map((record) => record.id);
        await ErrorMessage.destroy({ id: recordIds });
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
        body: {
          id: testRecords[0]?.id,
          message: "updated_error_message",
          language: {
            en: "Updated error message in English",
            pt: "Mensagem de erro atualizada em Português",
            tet: "Mensajen erru atualizada iha Tetun",
          },
        },
        info: {
          user: {
            name: "Test User",
            email: "test@example.com",
            code: "TEST001",
            phone: "123456789",
          },
          client: {
            code: "TEST",
          },
        },
      };
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        notFound: sinon.spy(),
      };

      // Stub pubsub.publish to prevent actual publishing during tests
      sinon.stub(pubsub, "publish");
    });

    afterEach(async () => {
      sinon.restore();
    });

    it("Should update an error message successfully", async () => {
      await ErrorMessageController.updateErrorMessage(req, res);

      // Verify response
      sinon.assert.calledOnce(res.ok);

      // Verify the record was updated in the database
      const updatedRecord = await ErrorMessage.findOne({ id: req.body.id });
      expect(updatedRecord.message).to.equal("updated_error_message");
      expect(updatedRecord.language.en).to.equal(
        "Updated error message in English"
      );
      expect(updatedRecord.language.pt).to.equal(
        "Mensagem de erro atualizada em Português"
      );
      expect(updatedRecord.language.tet).to.equal(
        "Mensajen erru atualizada iha Tetun"
      );

      // Verify updatedBy fields
      expect(updatedRecord.updatedBy.name).to.equal("Test User");
      expect(updatedRecord.updatedBy.email).to.equal("test@example.com");
      expect(updatedRecord.updatedBy.client).to.equal("TEST");
      expect(updatedRecord.updatedBy.code).to.equal("TEST001");
      expect(updatedRecord.updatedBy.phone).to.equal("123456789");

      // Verify pubsub was called
      sinon.assert.calledWith(pubsub.publish, "REFRESH_ERROR_MESSAGE", {});
    });

    it("Should return invalidParams when id is missing", async () => {
      req.body.id = null;

      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return invalidParams when message is missing", async () => {
      req.body.message = null;

      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return invalidParams when English language is missing", async () => {
      req.body.language.en = null;

      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return invalidParams when Portuguese language is missing", async () => {
      req.body.language.pt = null;

      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return invalidParams when Tetum language is missing", async () => {
      req.body.language.tet = null;

      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return error when message already exists for another record", async () => {
      // Create another record with a different message
      const anotherRecord = await createTestData();

      // Try to update the first record with the second record's message
      req.body.message = anotherRecord.message;

      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.error);
      sinon.assert.notCalled(res.ok);
      expect(res.error.getCall(0).args[0]).to.equal(
        respCode.ERROR_MESSAGE_HAS_EXISTED
      );
    });

    it("Should return error when record to update is not found", async () => {
      req.body.id = 999999; // Non-existent ID
      req.body.message = 'abc'
      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.error);
      sinon.assert.notCalled(res.ok);
      expect(res.error.getCall(0).args[0]).to.equal(
        respCode.CAN_NOT_UPDATE_MESSAGE
      );
    });

    it("Should handle database errors when updating message", async () => {
      // Stub ErrorMessage.updateOne to simulate a database error
      sinon
        .stub(ErrorMessage, "updateOne")
        .rejects(new Error("Database error"));

      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return error when update fails", async () => {
      // Stub ErrorMessage.updateOne to return null (update failed)
      sinon.stub(ErrorMessage, "updateOne").resolves(null);

      await ErrorMessageController.updateErrorMessage(req, res);

      sinon.assert.calledOnce(res.error);
      expect(res.error.getCall(0).args[0]).to.equal(
        respCode.CAN_NOT_UPDATE_MESSAGE
      );
    });
  });

  describe("refreshCache", () => {
    let req, res;

    beforeEach(() => {
      req = {};
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        notFound: sinon.spy(),
      };

      // Stub pubsub.publish to prevent actual publishing during tests
      sinon.stub(pubsub, "publish");
    });

    afterEach(async () => {
      sinon.restore();
    });

    it("Should publish refresh event and return timestamp", async () => {
      await ErrorMessageController.refreshCache(req, res);

      // Verify pubsub was called with the correct event
      sinon.assert.calledWith(pubsub.publish, "REFRESH_ERROR_MESSAGE", {});

      // Verify response
      sinon.assert.calledOnce(res.ok);
      const response = res.ok.getCall(0).args[0];
      expect(response).to.have.property("timestamp");

      // Verify timestamp is a valid date string
      const timestamp = new Date(response.timestamp);
      expect(timestamp).to.be.a("date");
      expect(isNaN(timestamp.getTime())).to.be.false;
    });

  });

  describe("deleteErrorMessage", () => {
    let req, res;
    let testRecords = [];

    const createTestData = async () => {
      const mockData = {
        message: "error_to_delete",
        language: {
          en: "Error message to delete in English",
          pt: "Mensagem de erro para deletar em Português",
          tet: "Mensajen erru atu hamoos iha Tetun"
        },
        createdBy: {
          name: "Test User",
          email: "test@example.com",
          client: "TEST",
          code: "TEST001",
          phone: "123456789"
        }
      };
      
      const record = await ErrorMessage.create(mockData).fetch();
      testRecords.push(record);
      return record;
    };

    const cleanTestData = async () => {
      if (testRecords.length > 0) {
        const recordIds = testRecords.map(record => record.id);
        await ErrorMessage.destroy({ id: recordIds });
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
        body: {
          id: testRecords[0]?.id
        }
      };
      res = {
        ok: sinon.spy(),
        error: sinon.spy(),
        invalidParams: sinon.spy(),
        serverError: sinon.spy(),
        notFound: sinon.spy()
      };
      
      // Stub pubsub.publish to prevent actual publishing during tests
      sinon.stub(pubsub, "publish");
    });

    afterEach(async () => {
      sinon.restore();
    });

    it("Should return invalidParams when id is missing", async () => {
      req.body.id = null;
      
      await ErrorMessageController.deleteErrorMessage(req, res);
      
      sinon.assert.calledOnce(res.invalidParams);
      sinon.assert.notCalled(res.ok);
    });

    it("Should return notFound when record to delete is not found", async () => {
      req.body.id = 999999; // Non-existent ID
      
      await ErrorMessageController.deleteErrorMessage(req, res);
      
      sinon.assert.calledOnce(res.notFound);
      sinon.assert.notCalled(res.ok);
    });

    it("Should handle database errors when deleting message", async () => {
      // Stub ErrorMessage.findOne to simulate a database error
      sinon.stub(ErrorMessage, "findOne").rejects(new Error("Database error"));
      
      await ErrorMessageController.deleteErrorMessage(req, res);
      
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });

    it("Should handle database errors when destroying message", async () => {
      // Stub ErrorMessage.destroy to simulate a database error
      sinon.stub(ErrorMessage, "destroy").rejects(new Error("Database error"));
      
      await ErrorMessageController.deleteErrorMessage(req, res);
      
      sinon.assert.calledOnce(res.serverError);
      sinon.assert.notCalled(res.ok);
    });

    it("Should delete an error message successfully", async () => {
        await ErrorMessageController.deleteErrorMessage(req, res);
  
        // Verify response
        sinon.assert.calledOnce(res.ok);
        
        // Verify the record was deleted from the database
        const deletedRecord = await ErrorMessage.findOne({ id: req.body.id });
        expect(deletedRecord).to.be.undefined;
        
        // Verify pubsub was called
        sinon.assert.calledWith(pubsub.publish, "REFRESH_ERROR_MESSAGE", {});
      });
  });
});
