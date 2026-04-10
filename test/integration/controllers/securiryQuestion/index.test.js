const chai = require("chai");
const expect = chai.expect;
const sinon = require("sinon");

const SecurityQuestionController = require("../../../../api/controllers/SecurityQuestionController");

describe("SecurityQuestionController - findSecurityQuestion", function () {
   let req, res, createdQuestion;

   beforeEach(async function () {
      req = { body: {} };
      res = createMockResponse();

      createdQuestion = await SecurityQuestion.create({
         question: { en: "Test Question", my: "Soalan Ujian" },
         status: "active",
         isDeleted: false,
         createdBy: { name: "Admin" },
         updatedBy: { name: "Editor" },
         createdAt: new Date("2024-02-01T00:00:00Z"),
      }).fetch();
   });

   afterEach(async function () {
      if (createdQuestion?.id) {
         const exists = await SecurityQuestion.findOne({ id: createdQuestion.id });
         if (exists) {
            await SecurityQuestion.destroy({ id: createdQuestion.id });
         }
      }
   });

   it("should return a list of security questions", async function () {
      await SecurityQuestionController.findSecurityQuestion(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const responseData = res.ok.getCall(0).args[0];

      expect(responseData).to.have.property("total").that.is.a("number");
      expect(responseData)
         .to.have.property("data")
         .that.is.an("array")
         .with.lengthOf.at.least(1);
      expect(responseData.data[0])
         .to.have.property("question")
         .that.deep.equals({ en: "Test Question", my: "Soalan Ujian" });
   });

   it("should filter by question.en", async function () {
      req.body = { question: "Test" };
      await SecurityQuestionController.findSecurityQuestion(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const responseData = res.ok.getCall(0).args[0];

      expect(responseData.total).to.be.at.least(1);
      expect(responseData.data[0].question.en).to.include("Test");
   });

   it("should filter by createdBy.name", async function () {
      req.body = { createdBy: "Admin" };
      await SecurityQuestionController.findSecurityQuestion(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const responseData = res.ok.getCall(0).args[0];

      expect(responseData.total).to.be.at.least(1);
      expect(responseData.data[0].createdBy.name).to.include("Admin");
   });

   it("should filter by updatedBy.name", async function () {
      req.body = { updatedBy: "Editor" };
      await SecurityQuestionController.findSecurityQuestion(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const responseData = res.ok.getCall(0).args[0];

      expect(responseData.total).to.be.at.least(1);
      expect(responseData.data[0].updatedBy.name).to.include("Editor");
   });

   it("should filter by startDate and endDate", async function () {
      req.body = { startDate: "2024-01-01", endDate: "2024-12-31" };
      await SecurityQuestionController.findSecurityQuestion(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const responseData = res.ok.getCall(0).args[0];

      expect(responseData.total).to.be.at.least(1);
      expect(new Date(responseData.data[0].createdAt)).to.be.within(
         new Date("2024-01-01"),
         new Date("2024-12-31")
      );
   });

   it("should handle errors gracefully", async function () {
      sinon.stub(SecurityQuestion, "find").throws(new Error("Database error"));

      await SecurityQuestionController.findSecurityQuestion(req, res);

      expect(res.serverError.calledOnce).to.be.true;

      SecurityQuestion.find.restore();
   });
});

describe("SecurityQuestionController - createSecurityQuestion", function () {
   let req, res, createdQuestionId;

   beforeEach(async function () {
      req = {
         body: {
            question: { en: "What is your hometown?", my: "Dari mana asal anda?" },
         },
         info: {
            user: { id: 1, name: "Admin", roles: ["admin"] },
            client: { code: "testClient" },
         },
      };
      res = createMockResponse();
   });

   afterEach(async function () {
      if (createdQuestion?.id) {
         const exists = await SecurityQuestion.findOne({ id: createdQuestion.id });
         if (exists) {
            await SecurityQuestion.destroy({ id: createdQuestion.id });
         }
      }
   });

   it("should create a new security question", async function () {
      await SecurityQuestionController.createSecurityQuestion(req, res);
      expect(res.ok.calledOnce).to.be.true;

      const question = await SecurityQuestion.findOne({
         "question.en": "What is your hometown?",
      }).meta({ enableExperimentalDeepTargets: true });

      expect(question).to.not.be.undefined;
      createdQuestionId = question.id;
   });

   it("should return an error if question already exists", async function () {
      const createdQuestion = await SecurityQuestion.create({
         question: { en: "What is your hometown?", my: "Dari mana asal anda?" },
         createdBy: { id: 1, name: "Admin" },
      }).fetch();
      createdQuestionId = createdQuestion.id;

      await SecurityQuestionController.createSecurityQuestion(req, res);
      expect(res.error.calledOnce).to.be.true;
   });

   it("should return invalidParams if question is missing", async function () {
      req.body = {};
      await SecurityQuestionController.createSecurityQuestion(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
   });

   it("should return invalidParams if question is not an object", async function () {
      req.body.question = "string instead of object";
      await SecurityQuestionController.createSecurityQuestion(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
   });
});

describe("SecurityQuestionController - updateSecurityQuestion", function () {
   let req, res, createdQuestion;

   beforeEach(async function () {
      req = {
         body: {},
         info: {
            user: { id: 1, name: "Admin", roles: ["admin"] },
            client: { code: "testClient" },
         },
      };
      res = createMockResponse();

      createdQuestion = await SecurityQuestion.create({
         question: {
            en: "What is your favorite book?",
            my: "Apakah buku kegemaran anda?",
         },
         createdBy: { id: 1, name: "Admin" },
      }).fetch();
   });

   afterEach(async function () {
      if (createdQuestion?.id) {
         const exists = await SecurityQuestion.findOne({ id: createdQuestion.id });
         if (exists) {
            await SecurityQuestion.destroy({ id: createdQuestion.id });
         }
      }
   });

   it("should update an existing security question", async function () {
      req.body = {
         id: createdQuestion.id,
         question: {
            en: "What is your new favorite book?",
            my: "Buku kegemaran terbaru anda?",
         },
      };

      await SecurityQuestionController.updateSecurityQuestion(req, res);
      expect(res.ok.calledOnce).to.be.true;

      const updatedQuestion = await SecurityQuestion.findOne({
         id: createdQuestion.id,
      });
      expect(updatedQuestion).to.not.be.undefined;
      expect(updatedQuestion.question.en).to.equal(
         "What is your new favorite book?"
      );
   });

   it("should return notFound if question ID does not exist", async function () {
      req.body = {
         id: "nonexistent_id",
         question: { en: "This question does not exist" },
      };

      await SecurityQuestionController.updateSecurityQuestion(req, res);
      expect(res.notFound.calledOnce).to.be.true;
   });

   it("should return invalidParams if question field is missing", async function () {
      req.body = { id: createdQuestion.id };

      await SecurityQuestionController.updateSecurityQuestion(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
   });

   it("should return error if updating to an already existing question", async function () {
      await SecurityQuestion.create({
         question: { en: "Existing Question", my: "Soalan sedia ada" },
         createdBy: { id: 1, name: "Admin" },
      });

      req.body = {
         id: createdQuestion.id,
         question: { en: "Existing Question", my: "Soalan sedia ada" },
      };

      await SecurityQuestionController.updateSecurityQuestion(req, res);
      expect(res.error.calledOnce).to.be.true;
   });
});

describe("SecurityQuestionController - deleteSecurityQuestion", function () {
   let req, res, createdQuestion;

   before(async function () {
      req = {
         body: {},
         info: {
            user: { id: 1, name: "Admin", roles: ["admin"] },
            client: { code: "testClient" },
         },
      };
      res = createMockResponse();

      createdQuestion = await SecurityQuestion.create({
         question: { en: "What is your hobby?", my: "Apa hobi anda?" },
         createdBy: { id: 1, name: "Admin" },
      }).fetch();
   });

   after(async function () {
      if (createdQuestion?.id) {
         const exists = await SecurityQuestion.findOne({ id: createdQuestion.id });
         if (exists) {
            await SecurityQuestion.destroy({ id: createdQuestion.id });
         }
      }
      sinon.restore();
   });

   it("should soft delete an existing security question", async function () {
      req.body = {
         id: createdQuestion.id,
         note: "No longer needed",
      };

      await SecurityQuestionController.deleteSecurityQuestion(req, res);
      expect(res.ok.calledOnce).to.be.true;

      const deletedQuestion = await SecurityQuestion.findOne({
         id: createdQuestion.id,
      });
      expect(deletedQuestion).to.not.be.undefined;
      expect(deletedQuestion.isDeleted).to.be.true;
      expect(deletedQuestion.note).to.equal("No longer needed");
   });

   it("should return notFound if security question does not exist", async function () {
      req.body = {
         id: "nonexistent_id",
         note: "Trying to delete a non-existent question",
      };

      await SecurityQuestionController.deleteSecurityQuestion(req, res);
      expect(res.notFound.calledOnce).to.be.true;
   });

   it("should return invalidParams if id or note is missing", async function () {
      req.body = { id: createdQuestion.id };

      await SecurityQuestionController.deleteSecurityQuestion(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
   });

   it("should return error if question is being used in Auth collection", async function () {
      const authCollection = await Auth.getDatastore().manager.collection(
         Auth.tableName
      );
      await authCollection.insertOne({
         securityQuestion: { [createdQuestion.id]: "Answer" },
      });

      req.body = {
         id: createdQuestion.id,
         note: "Attempt to delete a used question",
      };

      await SecurityQuestionController.deleteSecurityQuestion(req, res);
      expect(res.error.calledOnce).to.be.true;
   });
});

describe("SecurityQuestionController - activateSecurityQuestion", function () {
   let req, res, createdQuestion;

   beforeEach(async function () {
      req = {
         body: {},
         info: {
            user: { id: 1, name: "Admin", roles: ["admin"] },
            client: { code: "testClient" },
         },
      };
      res = createMockResponse();

      createdQuestion = await SecurityQuestion.create({
         question: {
            en: "What is your favorite color?",
            my: "Apa warna kegemaran anda?",
         },
         status: "inactive",
         createdBy: { id: 1, name: "Admin" },
      }).fetch();
   });

   afterEach(async function () {
      if (createdQuestion?.id) {
         const exists = await SecurityQuestion.findOne({ id: createdQuestion.id });
         if (exists) {
            await SecurityQuestion.destroy({ id: createdQuestion.id });
         }
      }
   });

   it("should activate an existing security question", async function () {
      req.body = { id: createdQuestion.id };

      await SecurityQuestionController.activateSecurityQuestion(req, res);
      expect(res.ok.calledOnce).to.be.true;

      const updatedQuestion = await SecurityQuestion.findOne({
         id: createdQuestion.id,
      });
      expect(updatedQuestion).to.not.be.undefined;
      expect(updatedQuestion.status).to.equal("active");
      expect(updatedQuestion.updatedBy).to.deep.equal({
         id: 1,
         name: "Admin",
         roles: ["admin"],
         client: "testClient",
      });
   });

   it("should return notFound if security question does not exist", async function () {
      req.body = { id: "nonexistent_id" };

      await SecurityQuestionController.activateSecurityQuestion(req, res);
      expect(res.notFound.calledOnce).to.be.true;
   });

   it("should return invalidParams if id is missing", async function () {
      await SecurityQuestionController.activateSecurityQuestion(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
   });

   it("should not activate a deleted security question", async function () {
      await SecurityQuestion.updateOne({ id: createdQuestion.id }).set({
         isDeleted: true,
      });

      req.body = { id: createdQuestion.id };

      await SecurityQuestionController.activateSecurityQuestion(req, res);
      expect(res.notFound.calledOnce).to.be.true;
   });
});

describe("SecurityQuestionController - inactivateSecurityQuestion", function () {
   let req, res, createdQuestion;

   beforeEach(async function () {
      req = {
         body: {},
         info: {
            user: { id: 1, name: "Admin", roles: ["admin"] },
            client: { code: "testClient" },
         },
      };
      res = createMockResponse();

      createdQuestion = await SecurityQuestion.create({
         question: {
            en: "What is your favorite food?",
            my: "Apa makanan kegemaran anda?",
         },
         status: "active",
         createdBy: { id: 1, name: "Admin" },
      }).fetch();
   });

   afterEach(async function () {
      if (createdQuestion?.id) {
         const exists = await SecurityQuestion.findOne({ id: createdQuestion.id });
         if (exists) {
            await SecurityQuestion.destroy({ id: createdQuestion.id });
         }
      }
   });

   it("should inactivate an existing security question", async function () {
      req.body = { id: createdQuestion.id };

      await SecurityQuestionController.inactivateSecurityQuestion(req, res);
      expect(res.ok.calledOnce).to.be.true;

      const updatedQuestion = await SecurityQuestion.findOne({
         id: createdQuestion.id,
      });
      expect(updatedQuestion).to.not.be.undefined;
      expect(updatedQuestion.status).to.equal("inactive");
      expect(updatedQuestion.updatedBy).to.deep.equal({
         id: 1,
         name: "Admin",
         roles: ["admin"],
         client: "testClient",
      });
   });

   it("should return notFound if security question does not exist", async function () {
      req.body = { id: "nonexistent_id" };

      await SecurityQuestionController.inactivateSecurityQuestion(req, res);
      expect(res.notFound.calledOnce).to.be.true;
   });

   it("should return invalidParams if id is missing", async function () {
      await SecurityQuestionController.inactivateSecurityQuestion(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
   });

   it("should not inactivate a deleted security question", async function () {
      await SecurityQuestion.updateOne({ id: createdQuestion.id }).set({
         isDeleted: true,
      });

      req.body = { id: createdQuestion.id };

      await SecurityQuestionController.inactivateSecurityQuestion(req, res);
      expect(res.notFound.calledOnce).to.be.true;
   });
});

describe("SecurityQuestionController - saveAdvanceSecurityQuestion", function () {
   let req, res, existingConfig;

   beforeEach(async function () {
      req = {
         body: {},
         info: { user: { id: 1, name: "Admin", roles: ["admin"] } },
      };
      res = createMockResponse();

      existingConfig = await Config.create({
         code: "SECURITY_QUESTION",
         name: "Security Question Settings",
         subConfigs: {
            COUNT_QUESTION: { name: "Max Questions", value: 5, type: "integer" },
            MUST_CORRECT: {
               name: "Required Correct Answers",
               value: 2,
               type: "integer",
            },
            MUST_FILL: { name: "Must Fill", value: true, type: "boolean" },
         },
      }).fetch();
   });

   afterEach(async function () {
      if (existingConfig?.id) {
         const exists = await Config.findOne({ id: existingConfig.id });
         if (exists) {
            await Config.destroy({ id: existingConfig.id });
         }
      }
   });

   it("should update security question config successfully", async function () {
      req.body = {
         id: existingConfig.id,
         code: "SECURITY_QUESTION",
         subConfigs: [{ key: "COUNT_QUESTION", value: 10 }],
      };

      await SecurityQuestionController.saveAdvanceSecurityQuestion(req, res);
      expect(res.ok.calledOnce).to.be.true;

      const updatedConfig = await Config.findOne({ id: existingConfig.id });
      expect(updatedConfig.subConfigs.COUNT_QUESTION.value).to.equal(10);
      expect(updatedConfig.updatedBy).to.deep.equal({
         id: 1,
         name: "Admin",
         roles: ["admin"],
      });
   });

   it("should return notFound if config does not exist", async function () {
      req.body = {
         id: "nonexistent_id",
         code: "SECURITY_QUESTION",
         subConfigs: [{ key: "COUNT_QUESTION", value: 10 }],
      };

      await SecurityQuestionController.saveAdvanceSecurityQuestion(req, res);
      expect(res.notFound.calledOnce).to.be.true;
   });

   it("should return invalidParams if required fields are missing", async function () {
      req.body = { id: existingConfig.id, code: "SECURITY_QUESTION" };
      await SecurityQuestionController.saveAdvanceSecurityQuestion(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
   });

   it("should return dataInvalid if config code does not match", async function () {
      req.body = {
         id: existingConfig.id,
         code: "INVALID_CODE",
         subConfigs: [{ key: "COUNT_QUESTION", value: 10 }],
      };

      await SecurityQuestionController.saveAdvanceSecurityQuestion(req, res);
      expect(res.dataInvalid.calledOnce).to.be.true;
   });

   it("should not update fields outside COUNT_QUESTION, MUST_CORRECT, MUST_FILL", async function () {
      req.body = {
         id: existingConfig.id,
         code: "SECURITY_QUESTION",
         subConfigs: [
            { key: "COUNT_QUESTION", value: 10 },
            { key: "UNAUTHORIZED_FIELD", value: "ShouldNotUpdate" },
         ],
      };

      await SecurityQuestionController.saveAdvanceSecurityQuestion(req, res);
      expect(res.ok.calledOnce).to.be.true;

      const updatedConfig = await Config.findOne({ id: existingConfig.id });
      expect(updatedConfig.subConfigs.COUNT_QUESTION.value).to.equal(10);
      expect(updatedConfig.subConfigs).to.not.have.property("UNAUTHORIZED_FIELD");
   });

   it("should maintain correct data types when updating subConfigs", async function () {
      req.body = {
         id: existingConfig.id,
         code: "SECURITY_QUESTION",
         subConfigs: [
            { key: "COUNT_QUESTION", value: 15 },
            { key: "MUST_FILL", value: false },
         ],
      };

      await SecurityQuestionController.saveAdvanceSecurityQuestion(req, res);
      expect(res.ok.calledOnce).to.be.true;

      const updatedConfig = await Config.findOne({ id: existingConfig.id });
      expect(updatedConfig.subConfigs.COUNT_QUESTION.value).to.be.a("number");
      expect(updatedConfig.subConfigs.MUST_FILL.value).to.be.a("boolean");
   });
});

function createMockRequest() {
   return {
      body: {
         name: "test-permission",
         ctrl: "testCtrl",
         action: "testAction",
         desc: "Test permission description",
         ctg: "cli",
      },
      info: {
         user: { id: 1, name: "Test User", roles: ["admin"] },
         client: { code: "testClient" },
      },
   };
}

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
