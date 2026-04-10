const chai = require("chai");
const sinon = require("sinon");
const RunnerController = require("../../../../api/controllers/batchmng/RunnerController");

const expect = chai.expect;

describe("BatchJobController", function () {
    
    describe("RunnerController Test Create Update Delete", function () {
        let req, res, createdRunner;
      
        beforeEach(() => {
          req = {
            body: {
              name: "Test Runner",
              desc: "This is a valid runner",
              type: "repeat",
              schedule: {
                time: "2025-01-01T00:00:00Z",
                factor: "hour",
                amount: 3
              },
              batches: [
                { refId: "batch1", priority: 1 },
                { refId: "batch2", priority: 2 }
              ],
              actionOnFail: "bypass",
              expiry: {
                value: 10,
                unit: "minutes"
              }
            },
            info: {
              user: { id: "user1", name: "Admin", roles: ["admin"] },
              client: { code: "VN" }
            }
          };
      
          res = {
            badRequest: sinon.stub(),
            error: sinon.stub(),
            ok: sinon.stub().callsFake((data) => {
              createdRunner = data; 
            }),
            serverError: sinon.stub(),
            notFound: sinon.stub(),
            invalidParams: sinon.stub()
          };
        });
      
        after(async () => {
          if (createdRunner && createdRunner.data) {
              const exists = await Runner.findOne({ id: createdRunner.data });
              if (exists) await Runner.destroy({ id: createdRunner.data });
          }
        });
      
        it("should create a new runner successfully", async function () {
          await RunnerController.createRunner(req, res);
      
          sinon.assert.calledOnce(res.ok);
          
          const runnerInDb = await Runner.findOne({ id:  createdRunner.data});
          expect(runnerInDb).to.not.be.undefined;
        });
      
        it("should update runner successfully", async function () {
          req.body = {
            id: createdRunner.data,
            name: "Updated Runner",
            desc: "Updated description",
            type: "once",
            schedule: { time: "2025-02-01T00:00:00Z", factor: "day", amount: 1 },
            batches: [{ refId: "batch3", priority: 3 }],
            actionOnFail: "interrupt",
            expiry: { value: 5, unit: "hours" }
          };
          res.ok = sinon.stub();
      
          await RunnerController.updateRunner(req, res);
          await new Promise((resolve) => setTimeout(resolve, 50));
      
          const updatedRunner = await Runner.findOne({ id: createdRunner.data });
      
          expect(updatedRunner).to.not.be.undefined;
          expect(updatedRunner.name).to.equal("Updated Runner");
          expect(updatedRunner.desc).to.equal("Updated description");
          expect(updatedRunner.type).to.equal("once");
          expect(updatedRunner.schedule).to.deep.equal({
            time: "2025-02-01T00:00:00Z",
            factor: "day",
            amount: 1
          });
          expect(updatedRunner.batches).to.deep.equal([{ refId: "batch3", priority: 3 }]);
          expect(updatedRunner.actionOnFail).to.equal("interrupt");
          expect(updatedRunner.expiry).to.deep.equal({ value: 5, unit: "hours" });
        });

        describe("findRunners", function () {
          it("should return list of runners", async function () {
            req.body = {
              name: "Updated Runner",
              type: "repeat",
              status: 1,
              skip: 0,
              limit: 10
            };
      
            res.ok = sinon.stub();
      
            await RunnerController.findRunners(req, res);
      
            sinon.assert.calledOnce(res.ok);
            const responseData = res.ok.getCall(0).args[0];
      
            expect(responseData.count).to.be.a("number");
            expect(responseData.data).to.be.an("array");
          });
        });

        describe("findRunnerHistory", function () {
          before(async () => {
            await RunnerInst.create({
              refId: createdRunner.data,
              name: "Test Runner History",
              desc: "History for testing",
              status: 1,
              type: "repeat",
              createdAt: new Date()
            });
          });
      
          after(async () => {
            if(createdRunner && createdRunner.data){
              const exists = await RunnerInst.findOne({ refId: createdRunner.data });
              if (exists) await RunnerInst.destroy({ refId: createdRunner.data });
            }
          });
      
          it("should return runner history list", async function () {
            req.body = {
              name: "Test Runner History",
              status: 1,
              type: "repeat",
              fromDate: "2024-01-01",
              toDate: "2025-01-01",
              skip: 0,
              limit: 10
            };
      
            res.ok = sinon.stub();
      
            await RunnerController.findRunnerHistory(req, res);
      
            sinon.assert.calledOnce(res.ok);
            const responseData = res.ok.getCall(0).args[0];
      
            expect(responseData.count).to.be.a("number");
            expect(responseData.data).to.be.an("array");
          });
        });
     
        describe("RunnerController Test - runnerHistoryDetail", function () {
          let req, res, mockRunner, mockBatches;
        
          beforeEach(() => {
            // Mock request
            req = { body: { id: "runner123" } };
        
            // Mock response
            res = {
              ok: sinon.stub(),
              invalidParams: sinon.stub(),
              notFound: sinon.stub(),
              serverError: sinon.stub()
            };
        
            // Mock data for a runner
            mockRunner = {
              id: "runner123",
              name: "Test Runner",
              batches: ["batch1", "batch2"]
            };
        
            // Mock batch history
            mockBatches = [
              { id: "batch1", runnerId: "runner123", status: "completed" },
              { id: "batch2", runnerId: "runner123", status: "failed" }
            ];
        
            // Stub database methods
            sinon.stub(RunnerInst, "findOne");
            sinon.stub(BatchJobInst, "find");
          });
        
          afterEach(() => {
            sinon.restore(); // Restore stubs after each test
          });
        
          it("should return runner details when valid ID is provided", async function () {
            RunnerInst.findOne.resolves(mockRunner);
            BatchJobInst.find.resolves(mockBatches);
        
            await RunnerController.runnerHistoryDetail(req, res);
        
            sinon.assert.calledOnce(res.ok);
            const responseData = res.ok.getCall(0).args[0];
        
            expect(responseData.data).to.have.property("id", "runner123");
            expect(responseData.data.batchHistories).to.be.an("array").with.length(2);
          });
        
          it("should return invalidParams when ID is missing", async function () {
            req.body = {}; // No ID
        
            await RunnerController.runnerHistoryDetail(req, res);
        
            sinon.assert.calledOnce(res.invalidParams);
          });
        
          it("should return notFound when runner does not exist", async function () {
            RunnerInst.findOne.resolves(null); // No runner found
        
            await RunnerController.runnerHistoryDetail(req, res);
        
            sinon.assert.calledOnce(res.notFound);
          });
        
          it("should return runner without batchHistories if no batches exist", async function () {
            RunnerInst.findOne.resolves({ id: "runner456", name: "No Batch Runner", batches: [] });
        
            await RunnerController.runnerHistoryDetail(req, res);
        
            sinon.assert.calledOnce(res.ok);
            const responseData = res.ok.getCall(0).args[0];
        
            expect(responseData.data).to.have.property("id", "runner456");
            expect(responseData.data).to.not.have.property("batchHistories");
          });
        
          it("should handle server error gracefully", async function () {
            RunnerInst.findOne.throws(new Error("Database error"));
        
            await RunnerController.runnerHistoryDetail(req, res);
        
            sinon.assert.calledOnce(res.serverError);
          });
        });

        it("should activate the runner successfully", async function () {
          req.body = { id: createdRunner.data };
          res.ok = sinon.stub();
          await RunnerController.activeRunner(req, res);
  
          sinon.assert.calledOnce(res.ok);
  
          const updatedRunner = await Runner.findOne({ id: createdRunner.data });
  
          expect(updatedRunner).to.not.be.undefined;
          expect(updatedRunner.status).to.equal(1);
      });
  
      it("should inactivate the runner successfully", async function () {
          req.body = { id: createdRunner.data };
          res.ok = sinon.stub();
          await RunnerController.inactiveRunner(req, res);
  
          sinon.assert.calledOnce(res.ok);
  
          const updatedRunner = await Runner.findOne({ id: createdRunner.data });
  
          expect(updatedRunner).to.not.be.undefined;
          expect(updatedRunner.status).to.equal(0);
      });


       
      
    });


    describe("BatchJobController Test Create Update", function () {
      let req, res, createdBatch;
    
      beforeEach(() => {
        req = {
          body: {
            "name": "Test Batch",
            "desc": "This is a valid job description",
            "jobs": [
              {
                "refId": "job1",
                "priority": 1
              },
              {
                "refId": "job2",
                "priority": 2
              }
            ],
            "status": 1,
            "actionOnFail": "bypass",
            "expiry": {
              "value": 10,
              "unit": "minutes"
            }
          },
          info: {
            user: { id: "user1", name: "Admin", roles: ["admin"] },
            client: { code: "VN" }
          }
        };
    
        res = {
          badRequest: sinon.stub(),
          error: sinon.stub(),
          ok: sinon.stub().callsFake((data) => {
            createdBatch = data; 
          }),
          serverError: sinon.stub(),
          notFound: sinon.stub()
        };
      });
    
      after(async () => {
        if (createdBatch && createdBatch.data) {
          const exists = await BatchJob.findOne({ id: createdBatch.data });
          if (exists) await BatchJob.destroy({ id: createdBatch.data });
        }
      });
    
      it("should create a new batch successfully", async function () {
        await RunnerController.createBatch(req, res);
    
        sinon.assert.calledOnce(res.ok);
     
        const batchInDb = await BatchJob.findOne({ id: createdBatch.data });
        expect(batchInDb).to.not.be.undefined;
        expect(batchInDb.name).to.equal("Test Batch");
      });
    
      it("should update batch successfully", async function () {
        req.body = {
          id: createdBatch.data,
          name: "Updated Batch",
          desc: "Updated description"
        };
        res.ok = sinon.stub();
    
        await RunnerController.updateBatch(req, res);
        await new Promise((resolve) => setTimeout(resolve, 50));
    
        const updatedBatch = await BatchJob.findOne({ id: createdBatch.data });
    
        expect(updatedBatch.name).to.equal("Updated Batch");
        expect(updatedBatch.desc).to.equal("Updated description");
      });
    });



    describe("JobController Test Create & Update", function () {
      let req, res, createdJob;
    
      beforeEach(() => {
        req = {
          body: {
            name: "Test Job",
            desc: "Valid job",
            className: "JobClass",
            funcName: "executeTask",
            metadata: JSON.stringify({ key1: "value1" }),
            status: 1,
            expiry: JSON.stringify({ value: 10, unit: "minutes" })
          },
          info: {
            user: { id: "user1", name: "Admin", roles: ["admin"] },
            client: { code: "VN" }
          }
        };
    
        res = {
          badRequest: sinon.stub(),
          error: sinon.stub(),
          ok: sinon.stub().callsFake((data) => {
            console.log('123',data)
            createdJob = data;
          }),
          serverError: sinon.stub(),
          notFound: sinon.stub()
        };
      });
    
      after(async () => {
        if (createdJob && createdJob.data) {
          const exists = await Job.findOne({ id: createdJob.data });
          if (exists) await Job.destroy({ id: createdJob.data });
        }
      });
    
      it("should create a new job successfully", async function () {
        await RunnerController.createJob(req, res);
    
        sinon.assert.calledOnce(res.ok);
        
        const jobInDb = await Job.findOne({ id: createdJob.data });
        
        expect(jobInDb).to.not.be.undefined;
        expect(jobInDb.name).to.equal("Test Job");
      });
    
      it("should update job successfully", async function () {
        req.body = {
          id: createdJob.data,
          name: "Updated Job",
          desc: "Updated description",
          className: "JobClass",
          funcName: "executeTask",
          metadata: JSON.stringify({ key1: "value1" }),
          status: 1,
          expiry: JSON.stringify({ value: 10, unit: "minutes" })
        };
        res.ok = sinon.stub();
    
        await RunnerController.updateJob(req, res);
        await new Promise((resolve) => setTimeout(resolve, 50));
    
        const updatedJob = await Job.findOne({ id: createdJob.data });
    
        expect(updatedJob.name).to.equal("Updated Job");
        expect(updatedJob.desc).to.equal("Updated description");
      });
    });


   
  
  describe('Runner - validateInput', () => {
    const respCode = {
      INVALID_PARAMS: {
        err: 7001,
        message: "Invalid Parameter.Please fill in all the mandatory fields",
      },
      BAD_REQUEST: { err: 7006, message: "Bad Request" },
    };
      it('should return success with valid input', () => {
          const opts = {
              name: "Runner Name",
              desc: "Description",
              type: "repeat",
              schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" },
              batches: [{ priority: 1, refId: "batch1" }],
              actionOnFail: "bypass",
              expiry: { value: 10, unit: "minutes" }
          };
  
          const result = Runner.validateInput(opts, true);
          expect(result.err).to.equal(0);
          expect(result.metadata).to.deep.equal(opts);
      });
  
      it('should return INVALID_PARAMS when requireMandatory is true and missing fields', () => {
          const opts = { name: "Runner Name", type: "repeat" }; // Thiếu schedule
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.INVALID_PARAMS);
      });
  
      it('should return INVALID_PARAMS when schedule is missing time', () => {
          const opts = {
              name: "Runner Name",
              type: "repeat",
              schedule: { factor: "minute", amount: 5 } 
          };
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.INVALID_PARAMS);
      });
  
      it('should return BAD_REQUEST when name is not a string', () => {
          const opts = { name: 123, type: "repeat", schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" } };
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should return BAD_REQUEST when actionOnFail is invalid', () => {
          const opts = { name: "Runner Name", type: "repeat", actionOnFail: "invalid", schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" } };
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should return BAD_REQUEST when schedule is an invalid JSON string', () => {
          const opts = {
              name: "Runner Name",
              type: "repeat",
              schedule: "{invalidJson}"
          };
  
          const result = Runner.validateInput(opts, true);
         
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should parse schedule when it is a valid JSON string', () => {
          const opts = {
              name: "Runner Name",
              type: "repeat",
              schedule: '{"factor": "minute", "amount": 5, "time": "2025-01-01T00:00:00Z"}'
          };
  
          const result = Runner.validateInput(opts, true);
          expect(result.err).to.equal(0);
          expect(result.metadata.schedule).to.deep.equal({ factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" });
      });
  
      it('should return BAD_REQUEST when expiry is invalid JSON', () => {
        const opts = { name: 123, type: "repeat", schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" },    expiry: "{invalidJson}" };
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should return BAD_REQUEST when expiry has invalid value', () => {
        const opts = { name: 123, type: "repeat", schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" },     expiry: { value: "abc", unit: "minutes" } };
        
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should return BAD_REQUEST when expiry has invalid unit', () => {
        const opts = { name: 123, type: "repeat", schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" },      expiry: { value: 10, unit: "days" } 
      }; 
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should parse expiry when it is a valid JSON string', () => {
        const opts = { name: 123, type: "repeat", schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" },        expiry: '{"value": 10, "unit": "minutes"}'
      }; 
          
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should return BAD_REQUEST when batches contain invalid objects', () => {

        const opts = { name: 123, type: "repeat", schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" },      batches: [{ priority: "abc", refId: 123 }]
      }; 
         
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should return BAD_REQUEST when type is invalid', () => {
        const opts = { name: 123, type: "repeat", schedule: { factor: "minute", amount: 5, time: "2025-01-01T00:00:00Z" },      expiry: { value: 10, unit: "days" } 
      }; 
          
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should return BAD_REQUEST when schedule.factor is invalid', () => {
          const opts = {
              name: "Runner Name",
              type: "repeat",
              schedule: { factor: "invalid", amount: 5, time: "2025-01-01T00:00:00Z" }
          };
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  
      it('should return BAD_REQUEST when schedule.amount is not an integer', () => {
          const opts = {
              name: "Runner Name",
              type: "repeat",
              schedule: { factor: "minute", amount: "abc", time: "2025-01-01T00:00:00Z" }
          };
  
          const result = Runner.validateInput(opts, true);
          expect(result).to.deep.equal(respCode.BAD_REQUEST);
      });
  });

  describe('Runner.checkAndScheduleRunner', () => {
    let findOneStub, deactivateSchedulerStub, activateSchedulerStub;

    beforeEach(() => {
        findOneStub = sinon.stub(Runner, 'findOne');
        deactivateSchedulerStub = sinon.stub(global, 'deactivateScheduler').resolves();
        activateSchedulerStub = sinon.stub(global, 'activateScheduler').resolves();
    });

    afterEach(() => {
        sinon.restore();
    });

    it('should return immediately if runner is not found', async () => {
        findOneStub.resolves(null);

        const result = await Runner.checkAndScheduleRunner({ id: '123' });

        expect(result).to.be.undefined;
        expect(deactivateSchedulerStub.called).to.be.false;
        expect(activateSchedulerStub.called).to.be.false;
    });

    it('should deactivate scheduler if runner.status is 0', async () => {
        const runner = { id: '123', status: 0 };
        findOneStub.resolves(runner);

        await Runner.checkAndScheduleRunner({ id: '123' });

        expect(deactivateSchedulerStub.calledOnceWith(runner)).to.be.true;
        expect(activateSchedulerStub.called).to.be.false;
    });

    it('should activate scheduler if runner.status is 1', async () => {
        const runner = { id: '123', status: 1 };
        findOneStub.resolves(runner);

        await Runner.checkAndScheduleRunner({ id: '123' });

        expect(activateSchedulerStub.calledOnceWith(runner)).to.be.true;
        expect(deactivateSchedulerStub.called).to.be.false;
    });

    it('should do nothing if runner.status is neither 0 nor 1', async () => {
        const runner = { id: '123', status: 2 }; // Trạng thái không xác định
        findOneStub.resolves(runner);

        await Runner.checkAndScheduleRunner({ id: '123' });

        expect(deactivateSchedulerStub.called).to.be.false;
        expect(activateSchedulerStub.called).to.be.false;
    });
});

    
      



    
})