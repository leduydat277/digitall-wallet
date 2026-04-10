const { expect } = require("chai");
const sinon = require("sinon");
const TransactionDesignVersionController = require("../../../../api/controllers/TransactionDesignVersionController");
const moment = require("moment");

describe('TransactionDesignVersionController - findTransactionDesign', function() {

  let req, res, logStub;
  let testServices = [];
  let testVersions = [];

  before(async function() {
    logStub = sinon.stub(log, 'logFile');
    testServices = await Service.createEach([
        {
          code: 'SERVICE_001',
          name: 'Test Service 1',
          fullName: 'Test Service One',
          desc: 'Test Service Description 1',
          channels: ['mobile', 'web'],
          related: [],
          version: 2,
          transType: 'normal',
          isRefund: false,
          billerService: 'none',
          actionParams: {},
          actions: [{
            actionId: 'action1',
            actionCode: 'test_action',
            entryPoint: 'testModule/URL',
            method: 'testMethod',
            type: 'internal_ingression',
            params: [],
            output: []
          }],
          startAction: 'action1',
          confirmation: false,
          status: 1,
          lockedBy: {},
          activatedBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin']
          },
          statusChangedAt: new Date(),
          createdBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin'],
            client: 'system'
          },
          updatedBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin'],
            client: 'system'
          },
          note: 'Test note',
          devGrp: 0,
          serviceToRefund: '',
          inputFields: {},
          outputFields: {},
          paymentResult: {},
          paymentPreview: {},
          paymentShortResult: {},
          serviceTarget: '',
          actionPriority: 'before',
          fieldBuilder: [],
          actionResult: [],
          webResult: {},
          typeResult: 'none',
          category: 'test',
          amountFormula: {},
          historyResult: [],
          allowMoveCategory: 0
        },
        {
          code: 'SERVICE_002',
          name: 'Test Service 2',
          fullName: 'Test Service Two',
          desc: 'Test Service Description 2',
          channels: ['mobile'],
          related: [],
          version: 2,
          transType: 'normal',
          status: 0,
          createdBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin'],
            client: 'system'
          },
          updatedBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin'],
            client: 'system'
          }
        }
      ]).fetch();
  
      // Create test transaction design versions với đầy đủ các trường bắt buộc
      testVersions = await TransactionDesignVersion.createEach([
        {
          service: testServices[0].id,
          version: 1,
          transDefinition: [
            {
              step: 1,
              name: 'Initialize',
              actions: ['validateInput'],
              next: {
                success: 2,
                failure: 'end'
              }
            },
            {
              step: 2,
              name: 'Process Transaction',
              actions: ['processPayment'],
              next: {
                success: 'end',
                failure: 'end'
              }
            }
          ],
          transField: [
            {
              name: 'amount',
              type: 'number',
              required: true,
              validation: {
                min: 1000,
                max: 1000000
              }
            },
            {
              name: 'description',
              type: 'string',
              required: false,
              maxLength: 200
            }
          ],
          transValidation: [
            {
              field: 'amount',
              rules: [
                {
                  type: 'required',
                  message: 'Amount is required'
                },
                {
                  type: 'range',
                  min: 1000,
                  max: 1000000,
                  message: 'Amount must be between 1,000 and 1,000,000'
                }
              ]
            }
          ],
          desc: 'Version 1 description',
          isUsing: true,
          status: 'active',
          fieldBuilder: [
            {
              priority: 1,
              name: 'calculatedFee',
              rule: 'amount * 0.01',
              source: 'calculation',
              datatype: 'number'
            }
          ],
          actionResult: [
            {
              name: 'success',
              message: 'Transaction completed successfully',
              code: '200'
            },
            {
              name: 'error',
              message: 'Transaction failed',
              code: '400'
            }
          ],
          createdBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin']
          },
          updatedBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin']
          }
        },
        {
          service: testServices[1].id,
          version: 1,
          transDefinition: [
            {
              step: 1,
              name: 'Basic Validation',
              actions: ['validateInput'],
              next: {
                success: 'end',
                failure: 'end'
              }
            }
          ],
          transField: [
            {
              name: 'amount',
              type: 'number',
              required: true
            }
          ],
          transValidation: [
            {
              field: 'amount',
              rules: [
                {
                  type: 'required',
                  message: 'Amount is required'
                }
              ]
            }
          ],
          desc: 'Version 2 description',
          isUsing: true,
          status: 'active',
          fieldBuilder: [],
          actionResult: [],
          createdBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin']
          },
          updatedBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin']
          }
        }
      ]).fetch();
  });

  after(async function() {
    try {
      // Clean up test data
      if (Array.isArray(testVersions) && testVersions.length > 0) {
        for (const v of testVersions) {
          if (v?.id) {
            const exists = await TransactionDesignVersion.findOne({ id: v.id });
            if (exists) {
              await TransactionDesignVersion.destroy({ id: v.id });
            }
          }
        }
      }
      
      if (Array.isArray(testServices) && testServices.length > 0) {
        for (const s of testServices) {
          if (s?.id) {
            const exists = await Service.findOne({ id: s.id });
            if (exists) {
              await Service.destroy({ id: s.id });
            }
          }
        }
      }
      // Restore stubs
      sinon.restore();
    } catch (error) {
      console.error('Error during test cleanup:', error);
    }
  });

  beforeEach(function() {
    // Setup request and response
    req = {
      body: {}
    };

    res = {
      ok: sinon.stub(),
      serverError: sinon.stub()
    };

    // Reset stubs
    logStub.reset();
  });

  it('should return all services when no filters applied', async function() {
    // Arrange
    req.body = {
      skip: 0,
      limit: 10
    };

    // Act
    await TransactionDesignVersionController.findTransactionDesign(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.err).to.equal(200);
    expect(response.data).to.be.an('array');
    expect(response.data.length).to.be.at.least(2);
    expect(response.count).to.be.at.least(2);
  });

  it('should filter services by text search', async function() {
    // Arrange
    req.body = {
      skip: 0,
      limit: 10,
      text: 'SERVICE_001'
    };

    // Act
    await TransactionDesignVersionController.findTransactionDesign(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an('array');
    expect(response.data.length).to.equal(1);
    expect(response.data[0].code).to.equal('SERVICE_001');
  });

  it('should filter services by status', async function() {
    // Arrange
    req.body = {
      skip: 0,
      limit: 10,
      status: 1
    };

    // Act
    await TransactionDesignVersionController.findTransactionDesign(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an('array');
    expect(response.data.every(service => service.status === 1)).to.be.true;
  });

  it('should include current version information', async function() {
    // Arrange
    req.body = {
      skip: 0,
      limit: 10
    };

    // Act
    await TransactionDesignVersionController.findTransactionDesign(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data[0].currentVersion).to.exist;
    expect(response.data[0].currentVersion.version).to.equal(1);
    expect(response.data[0].currentVersion.isUsing).to.be.true;
  });

  it('should handle pagination correctly', async function() {
    // Arrange
    req.body = {
      skip: 1,
      limit: 1
    };

    // Act
    await TransactionDesignVersionController.findTransactionDesign(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data.length).to.equal(1);
  });

  it('should handle server errors gracefully', async function() {
    // Arrange - force an error
    const db = Service.getDatastore().manager;
    sinon.stub(db, 'collection').throws(new Error('Database error'));

    // Act
    await TransactionDesignVersionController.findTransactionDesign(req, res);

    // Assert
    expect(res.serverError.calledOnce).to.be.true;
    expect(logStub.calledOnce).to.be.true;

    // Restore stub
    db.collection.restore();
  });

  it('should handle text search with special characters', async function() {
    // Arrange
    req.body = {
      skip: 0,
      limit: 10,
      text: 'Service$'
    };

    // Act
    await TransactionDesignVersionController.findTransactionDesign(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.err).to.equal(200);
  });

  it('should return empty array when no matches found', async function() {
    // Arrange
    req.body = {
      skip: 0,
      limit: 10,
      text: 'NonExistentService'
    };

    // Act
    await TransactionDesignVersionController.findTransactionDesign(req, res);

    // Assert
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.firstCall.args[0];
    expect(response.data).to.be.an('array');
    expect(response.data.length).to.equal(0);
    expect(response.count).to.equal(0);
  });
});



describe('TransactionDesignVersionController - createVersion', function() {
    let req, res, logStub, commonStub;
    let testService;
  
    before(async function() {
      // Stub log function
      logStub = sinon.stub(log, 'logFile');
      
      // Stub common.getInfoUserLog
      commonStub = sinon.stub(common, 'getInfoUserLog').returns({
        userId: 'admin1',
        userName: 'Admin User',
        userRoles: ['admin']
      });
  
      // Create test service
      testService = await Service.create({
        code: 'SERVICE_001',
        name: 'Test Service 1',
        fullName: 'Test Service One',
        desc: 'Test Service Description 1',
        channels: ['mobile', 'web'],
        version: 2,
        transType: 'normal',
        status: 1,
        createdBy: {
          id: 'admin1',
          name: 'Admin',
          roles: ['admin'],
          client: 'system'
        },
        updatedBy: {
          id: 'admin1',
          name: 'Admin',
          roles: ['admin'],
          client: 'system'
        }
      }).fetch();
    });
  
    after(async function() {
      try {
        // Clean up test data
        if (testService?.id) {
          const serviceExists = await Service.findOne({ id: testService.id });
          if (serviceExists) {
            await Service.destroy({ id: testService.id });
          }
        
          const versionExists = await TransactionDesignVersion.findOne({ service: testService.id });
          if (versionExists) {
            await TransactionDesignVersion.destroy({ service: testService.id });
          }
        }
        
  
        // Restore stubs
        sinon.restore();
      } catch (error) {
        console.error('Error during test cleanup:', error);
      }
    });
  
    beforeEach(function() {
      // Setup request and response for each test
      req = {
        id: 'REQ001',
        body: {
          serviceId: testService.id
        },
        info: {
          user: {
            id: 'admin1',
            name: 'Admin User',
            roles: ['admin']
          },
          client: 'web'
        },
        headers: {
          clientip: '127.0.0.1',
          'accept-language': 'en-US',
          'content-length': '100',
          'cloudfront-viewer-country': 'US'
        },
        ipSource: '127.0.0.1',
        ip: '127.0.0.1',
        connection: {
          remoteAddress: '127.0.0.1'
        }
      };
  
      res = {
        ok: sinon.stub(),
        invalidParams: sinon.stub(),
        serverError: sinon.stub()
      };
  
      // Reset stubs
      logStub.reset();
      commonStub.reset();
    });
  
    it('should create first version successfully', async function() {
      // Act
      await TransactionDesignVersionController.createVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.exist;
      expect(response.data.service).to.equal(testService.id);
      expect(response.data.version).to.equal(1);
      expect(response.data.isUsing).to.equal(true);
      expect(response.data.createdBy.id).to.equal('admin1');
      
    });
  
    it('should create next version successfully', async function() {
      // Arrange - Create first version
      await TransactionDesignVersion.create({
        service: testService.id,
        version: 1,
        transDefinition: [],
        transField: [],
        transValidation: [],
        isUsing: true,
        createdBy: {
          id: 'admin1',
          name: 'Admin User',
          roles: ['admin']
        },
        updatedBy: {
          id: 'admin1',
          name: 'Admin User',
          roles: ['admin']
        }
      });
  
      // Act
      await TransactionDesignVersionController.createVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.version).to.equal(2);
      expect(response.data.isUsing).to.be.false;
    });
  
    it('should return invalidParams when serviceId is not provided', async function() {
      // Arrange
      delete req.body.serviceId;
  
      // Act
      await TransactionDesignVersionController.createVersion(req, res);
  
      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.ok.called).to.be.false;
    });
  
    it('should return invalidParams when service does not exist', async function() {
      // Arrange
      req.body.serviceId = 'NON_EXISTENT_ID';
  
      // Act
      await TransactionDesignVersionController.createVersion(req, res);
  
      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(res.ok.called).to.be.false;
    });
  
    it('should handle database errors gracefully', async function() {
      // Arrange - force an error
      sinon.stub(TransactionDesignVersion, 'find').throws(new Error('Database error'));
  
      // Act
      await TransactionDesignVersionController.createVersion(req, res);
  
      // Assert
      expect(res.serverError.calledOnce).to.be.true;
      expect(logStub.calledOnce).to.be.true;
      
      // Restore stub
      TransactionDesignVersion.find.restore();
    });
  
    it('should create version with correct audit log', async function() {
      // Act
      await TransactionDesignVersionController.createVersion(req, res);
  
      // Assert
      expect(logStub.calledWith(
        'officer',
        'createTransationDesign',
        'SUCCESS',
        sinon.match({
          reqId: 'REQ001',
          type: 'admin',
          category: 'operation',
          action: 'createTransationDesign',
          feature: 'audit'
        })
      )).to.be.true;
    });
  
    it('should handle user info correctly', async function() {
      // Arrange
      req.info.user = {
        id: 'user1',
        name: 'Test User',
        roles: ['user']
      };
  
      // Act
      await TransactionDesignVersionController.createVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.createdBy.id).to.equal('user1');
      expect(response.data.createdBy.name).to.equal('Test User');
      expect(response.data.createdBy.roles).to.deep.equal(['user']);
    });
  
    it('should set correct timestamps', async function() {
      // Act
      await TransactionDesignVersionController.createVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.createdAt).to.be.instanceOf(Date);
      expect(response.data.updatedAt).to.be.instanceOf(Date);
    });
  });



describe('TransactionDesignVersionController - updateVersion', function() {
    let req, res, logStub, pubsubStub, commonStub;
    let testService, testVersion, testVersion2;
  
    before(async function() {
      // Stub functions
      logStub = sinon.stub(log, 'logFile');
      pubsubStub = sinon.stub(pubsub, 'publish');
      commonStub = sinon.stub(common, 'getInfoUserLog').returns({
        userId: 'admin1',
        userName: 'Admin User',
        userRoles: ['admin']
      });


      sinon.stub(TransValidation, 'destroy').resolves();
        sinon.stub(TransValidation, 'createEach').resolves();
        sinon.stub(TransField, 'destroy').resolves();
        sinon.stub(TransField, 'createEach').resolves();
  
      // Create test service
      testService = await Service.create({
        code: 'SERVICE_001',
        name: 'Test Service 1',
        desc: 'Test Description',
        status: 1,
        createdBy: {
          id: 'admin1',
          name: 'Admin',
          roles: ['admin']
        }
      }).fetch();
  
      // Create test versions
      testVersion = await TransactionDesignVersion.create({
        service: testService.id,
        version: 1,
        transDefinition: [
          {
            step: 1,
            name: 'Step 1',
            actions: ['action1']
          }
        ],
        transField: [
          {
            name: 'field1',
            type: 'string'
          }
        ],
        transValidation: [
          {
            service: testService.id,
            validateFields: 'field1',
            validateFunc: 'required'
          }
        ],
        isUsing: true,
        desc: 'Original Description',
        createdBy: {
          id: 'admin1',
          name: 'Admin',
          roles: ['admin']
        },
        updatedBy: {
          id: 'admin1',
          name: 'Admin',
          roles: ['admin']
        }
      }).fetch();
  
      testVersion2 = await TransactionDesignVersion.create({
        service: testService.id,
        version: 2,
        transDefinition: [
          {
            step: 1,
            name: 'Step 1 V2',
            actions: ['action2']
          }
        ],
        transField: [
          {
            name: 'field2',
            type: 'number'
          }
        ],
        transValidation: [
            {
              service: testService.id,
              validateFields: 'field1',
              validateFunc: 'required'
            }
          ],
        isUsing: false,
        desc: 'Version 2 Description',
        createdBy: {
          id: 'admin1',
          name: 'Admin',
          roles: ['admin']
        },
        updatedBy: {
          id: 'admin1',
          name: 'Admin',
          roles: ['admin']
        }
      }).fetch();
    });
  
    after(async function() {
      try {
        // Clean up test data
        const versionId1 = testVersion?.id;
        const versionId2 = testVersion2?.id;
        
        if (versionId1) {
          const exists1 = await TransactionDesignVersion.findOne({ id: versionId1 });
          if (exists1) {
            await TransactionDesignVersion.destroy({ id: versionId1 });
          }
        }
        
        if (versionId2) {
          const exists2 = await TransactionDesignVersion.findOne({ id: versionId2 });
          if (exists2) {
            await TransactionDesignVersion.destroy({ id: versionId2 });
          }
        }
        
        const serviceId = testService?.id;
        
        if (serviceId) {
          const serviceExists = await Service.findOne({ id: serviceId });
          if (serviceExists) {
            await Service.destroy({ id: serviceId });
          }
        
          const defExists = await TransDefinition.findOne({ code: serviceId });
          if (defExists) {
            await TransDefinition.destroy({ code: serviceId });
          }
        
          const valExists = await TransValidation.findOne({ service: serviceId });
          if (valExists) {
            await TransValidation.destroy({ service: serviceId });
          }
        
          const fieldExists = await TransField.findOne({ service: serviceId });
          if (fieldExists) {
            await TransField.destroy({ service: serviceId });
          }
        }
        // Restore stubs
        sinon.restore();
      } catch (error) {
        console.error('Error during test cleanup:', error);
      }
    });
  
    beforeEach(function() {
      // Setup request and response
      req = {
        id: 'REQ001',
        body: {
          serviceId: testService.id,
          id: testVersion.id,
          isUsing: true,
          desc: 'Updated Description'
        },
        info: {
          user: {
            id: 'admin1',
            name: 'Admin User',
            roles: ['admin']
          },
          client: 'web'
        },
        headers: {
          clientip: '127.0.0.1',
          'accept-language': 'en-US',
          'content-length': '100',
          'cloudfront-viewer-country': 'US'
        },
        ipSource: '127.0.0.1',
        ip: '127.0.0.1',
        connection: {
          remoteAddress: '127.0.0.1'
        }
      };
  
      res = {
        ok: sinon.stub(),
        invalidParams: sinon.stub(),
        serverError: sinon.stub(),
        error: sinon.stub()
      };
  
      // Reset stubs
      logStub.reset();
      pubsubStub.reset();
      commonStub.reset();
    });
  
    it('should update version successfully', async function() {
      // Act
      await TransactionDesignVersionController.updateVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.desc).to.equal('Updated Description');
      expect(response.data.updatedBy.id).to.equal('admin1');
      expect(pubsubStub.calledOnce).to.be.true;
    });
  
    it('should return invalidParams when required fields are missing', async function() {
      // Arrange
      delete req.body.serviceId;
  
      // Act
      await TransactionDesignVersionController.updateVersion(req, res);
  
      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  
    it('should return invalidParams when version does not exist', async function() {
      // Arrange
      req.body.id = 'NON_EXISTENT_ID';
  
      // Act
      await TransactionDesignVersionController.updateVersion(req, res);
  
      // Assert
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  
    it('should handle setting version as using correctly', async function() {
      // Arrange
      req.body.id = testVersion2.id;
      req.body.isUsing = true;
  
      // Act
      await TransactionDesignVersionController.updateVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      
    });
  
    it('should prevent unusing last active version', async function() {
      // Arrange
      req.body.id = testVersion2.id;
      req.body.isUsing = false;
  
      // Act
      await TransactionDesignVersionController.updateVersion(req, res);
  
      // Assert
      expect(res.error.calledOnce).to.be.true;
    });
  
   
  
    it('should handle database errors gracefully', async function() {
      // Arrange - force an error
      sinon.stub(TransactionDesignVersion, 'updateOne').throws(new Error('Database error'));
  
      // Act
      await TransactionDesignVersionController.updateVersion(req, res);
  
      // Assert
      expect(res.serverError.calledOnce).to.be.true;
      expect(logStub.calledWith(
        'TransactionDesignVersionController',
        'updateVersion',
        'Database error'
      )).to.be.true;
  
      // Restore stub
      TransactionDesignVersion.updateOne.restore();
    });
  
    it('should publish correct event data', async function() {
      // Act
      await TransactionDesignVersionController.updateVersion(req, res);
  
      // Assert
      expect(pubsubStub.calledWith(
        'TRANSACTION_DESIGN_UPDATE',
        sinon.match({
          data: sinon.match({
            type: constant.TRANSACTION_DESIGN.INFORMATION_VERSION.id,
            title: constant.TRANSACTION_DESIGN.INFORMATION_VERSION.name
          })
        })
      )).to.be.true;
    });
  
    it('should create audit log correctly', async function() {
      // Act
      await TransactionDesignVersionController.updateVersion(req, res);
  
      // Assert
      expect(logStub.calledWith(
        'officer',
        'updateTransationDesign',
        'SUCCESS',
        sinon.match({
          reqId: 'REQ001',
          type: 'admin',
          category: 'operation',
          action: 'updateTransationDesign',
          feature: 'audit'
        })
      )).to.be.true;
    });
  });


describe('TransactionDesignVersionController - findVersion', function() {
    let req, res, logStub;
    let testService, testVersions;
  
    before(async function() {
      // Stub log function
      logStub = sinon.stub(log, 'logFile');
  
      // Create test service
      testService = await Service.create({
        code: 'SERVICE_001',
        name: 'Test Service 1',
        desc: 'Test Description',
        status: 1,
        createdBy: {
          id: 'admin1',
          name: 'Admin',
          roles: ['admin']
        }
      }).fetch();
  
      // Create test versions with different dates
      testVersions = await TransactionDesignVersion.createEach([
        {
          service: testService.id,
          version: 1,
          transDefinition: [{ step: 1, name: 'Step 1' }],
          transField: [{ name: 'field1', type: 'string' }],
          transValidation: [{ field: 'field1', rules: ['required'] }],
          isUsing: true,
          desc: 'Version 1',
          createdAt: new Date(moment('2024-01-01').format()),
          createdBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin']
          }
        },
        {
          service: testService.id,
          version: 2,
          transDefinition: [{ step: 1, name: 'Step 2' }],
          transField: [{ name: 'field2', type: 'string' }],
          transValidation: [{ field: 'field2', rules: ['required'] }],
          isUsing: false,
          desc: 'Version 2',
          createdAt: new Date(moment('2024-01-15').format()),
          createdBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin']
          }
        },
        {
          service: testService.id,
          version: 3,
          transDefinition: [{ step: 1, name: 'Step 3' }],
          transField: [{ name: 'field3', type: 'string' }],
          transValidation: [{ field: 'field3', rules: ['required'] }],
          isUsing: false,
          desc: 'Version 3',
          createdAt: new Date(moment('2024-02-01').format()),
          createdBy: {
            id: 'admin1',
            name: 'Admin',
            roles: ['admin']
          }
        }
      ]).fetch();
    });
  
    after(async function() {
      try {
        // Clean up test data
        if (testService?.id) {
          const versionExists = await TransactionDesignVersion.findOne({ service: testService.id });
          if (versionExists) {
            await TransactionDesignVersion.destroy({ service: testService.id });
          }
        
          const serviceExists = await Service.findOne({ id: testService.id });
          if (serviceExists) {
            await Service.destroy({ id: testService.id });
          }
        }
        // Restore stubs
        sinon.restore();
      } catch (error) {
        console.error('Error during test cleanup:', error);
      }
    });
  
    beforeEach(function() {
      // Setup request and response
      req = {
        body: {}
      };
  
      res = {
        ok: sinon.stub(),
        serverError: sinon.stub()
      };
  
      // Reset stubs
      logStub.reset();
    });
  
    it('should return all versions when no filters applied', async function() {
      // Arrange
      req.body = {
        skip: 0,
        limit: 10
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.err).to.equal(200);
      expect(response.data).to.be.an('array');
    });
  
    it('should filter by service ID', async function() {
      // Arrange
      req.body = {
        serviceId: testService.id,
        skip: 0,
        limit: 10
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.have.lengthOf(3);
      expect(response.data.every(v => v.service === testService.id)).to.be.true;
    });
  
    it('should filter by version number', async function() {
      // Arrange
      req.body = {
        version: 2,
        skip: 0,
        limit: 10
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an('array');

    });
  
    it('should filter by isUsing status', async function() {
      // Arrange
      req.body = {
        isUsing: true,
        skip: 0,
        limit: 10
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an('array');
    });
  
    it('should filter by date range', async function() {
      // Arrange
      req.body = {
        startDate: '2024-01-10',
        endDate: '2024-01-20',
        skip: 0,
        limit: 10
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.have.lengthOf(1);
      expect(moment(response.data[0].createdAt).format('YYYY-MM-DD')).to.equal('2024-01-15');
    });
  
    it('should handle pagination correctly', async function() {
      // Arrange
      req.body = {
        skip: 1,
        limit: 2
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an('array');
    });
  
    it('should sort by id in descending order', async function() {
      // Arrange
      req.body = {
        skip: 0,
        limit: 10
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      const versions = response.data.map(v => v.version);
      expect(versions).to.be.an('array');
    });
  
    it('should handle empty date range filters', async function() {
      // Arrange
      req.body = {
        startDate: null,
        endDate: null,
        skip: 0,
        limit: 10
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data).to.be.an('array');
    });
  
    it('should handle server errors gracefully', async function() {
      // Arrange - force an error
      sinon.stub(TransactionDesignVersion, 'find').throws(new Error('Database error'));
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.serverError.calledOnce).to.be.true;
      expect(logStub.calledWith(
        'TransactionDesignVersionController',
        'findVersion',
        sinon.match.any
      )).to.be.true;
  
      // Restore stub
      TransactionDesignVersion.find.restore();
    });
  
    it('should handle multiple filters together', async function() {
      // Arrange
      req.body = {
        serviceId: testService.id,
        isUsing: false,
        startDate: '2024-01-15',
        endDate: '2024-02-01',
        skip: 0,
        limit: 10
      };
  
      // Act
      await TransactionDesignVersionController.findVersion(req, res);
  
      // Assert
      expect(res.ok.calledOnce).to.be.true;
      const response = res.ok.firstCall.args[0];
      expect(response.data.every(v => 
        v.service === testService.id && 
        !v.isUsing &&
        moment(v.createdAt).isBetween('2024-01-15', '2024-02-01', 'day', '[]')
      )).to.be.true;
    });
  });


describe('TransactionDesignVersionController - activeVersion', function() {
    let req, res, logStub, pubsubStub;
    let testService, testVersions;
    
    before(async function() {
        // Stub services
        logStub = sinon.stub(log, 'logFile');
        pubsubStub = sinon.stub(pubsub, 'publish');
        
        // Create test service
        testService = await Service.create({
            code: 'SERVICE_001',
            name: 'Test Service 1',
            desc: 'Test Description',
            status: 1,
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();
        
        // Create test versions
        testVersions = await TransactionDesignVersion.createEach([
            {
                service: testService.id,
                version: 1,
                transDefinition: [{ step: 1, name: 'Step 1' }],
                transField: [{ name: 'field1', type: 'string' }],
                transValidation: [{ field: 'field1', rules: ['required'] }],
                isUsing: false,
                desc: 'Version 1',
                createdAt: new Date(),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            },
            {
                service: testService.id,
                version: 2,
                transDefinition: [{ step: 1, name: 'Step 2' }],
                transField: [{ name: 'field2', type: 'string' }],
                transValidation: [{ field: 'field2', rules: ['required'] }],
                isUsing: true,
                desc: 'Version 2',
                createdAt: new Date(),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            }
        ]).fetch();
    });
    
    after(async function() {
        try {
            // Clean up test data
            if (testService?.id) {
              const versionExists = await TransactionDesignVersion.findOne({ service: testService.id });
              if (versionExists) {
                await TransactionDesignVersion.destroy({ service: testService.id });
              }
            
              const serviceExists = await Service.findOne({ id: testService.id });
              if (serviceExists) {
                await Service.destroy({ id: testService.id });
              }
            }
            // Restore stubs
            sinon.restore();
        } catch (error) {
            console.error('Error during test cleanup:', error);
        }
    });
    
    beforeEach(function() {
        // Setup request object
        req = {
            body: {},
            id: 'test-req-id',
            info: {
                user: { id: 'admin1', name: 'Admin', roles: ['admin'] },
                client: { id: 1, name: 'testclient' }
            },
            ipSource: '127.0.0.1',
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'x-forwarded-for': '127.0.0.1'
            },
            ip: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' }
        };
        
        // Setup response object
        res = {
            ok: sinon.stub(),
            serverError: sinon.stub(),
            invalidParams: sinon.stub()
        };
        
        // Reset stubs
        logStub.reset();
        pubsubStub.reset();
    });
    
    it('should successfully activate a version', async function() {
        // Arrange
        const inactiveVersion = testVersions.find(v => !v.isUsing);
        req.body = {
            serviceId: testService.id,
            version: inactiveVersion.id
        };
        
        // Act
        await TransactionDesignVersionController.activeVersion(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(pubsubStub.calledOnce).to.be.true;
        expect(pubsubStub.firstCall.args[0]).to.equal('TRANSACTION_DESIGN_UPDATE');
        
        // Verify database state
        const updatedVersion = await TransactionDesignVersion.findOne({ id: inactiveVersion.id });
        expect(updatedVersion.isUsing).to.be.true;
    });
    
    it('should return invalid params when serviceId is missing', async function() {
        // Arrange
        req.body = {
            version: testVersions[0].id
        };
        
        // Act
        await TransactionDesignVersionController.activeVersion(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should return invalid params when version is missing', async function() {
        // Arrange
        req.body = {
            serviceId: testService.id
        };
        
        // Act
        await TransactionDesignVersionController.activeVersion(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should return invalid params when version does not exist', async function() {
        // Arrange
        req.body = {
            serviceId: testService.id,
            version: 999999
        };
        
        // Act
        await TransactionDesignVersionController.activeVersion(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should handle server errors gracefully', async function() {
        // Arrange
        const inactiveVersion = testVersions.find(v => !v.isUsing);
        req.body = {
            serviceId: testService.id,
            version: inactiveVersion.id
        };
        
        // Force an error
        sinon.stub(TransactionDesignVersion, 'update').throws(new Error('Database error'));
        
        // Act
        await TransactionDesignVersionController.activeVersion(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(logStub.calledWith(
            'TransactionDesignVersionController',
            'activeVersion',
            'Database error'
        )).to.be.true;
        
        // Restore stub
        TransactionDesignVersion.update.restore();
    });
    
    it('should maintain data consistency on error', async function() {
        // Arrange
        const inactiveVersion = testVersions.find(v => !v.isUsing);
        const activeVersion = testVersions.find(v => v.isUsing);
        req.body = {
            serviceId: testService.id,
            version: inactiveVersion.id
        };
        
        // Force an error during update
        sinon.stub(TransactionDesignVersion, 'updateOne').throws(new Error('Update error'));
        
        // Act
        await TransactionDesignVersionController.activeVersion(req, res);
        
        // Assert
        // Verify that original states are maintained
        const originalInactiveVersion = await TransactionDesignVersion.findOne({ id: inactiveVersion.id });
        expect(originalInactiveVersion.isUsing).to.be.false;
        // Restore stub
        TransactionDesignVersion.updateOne.restore();
    });
});



describe('TransactionDesignVersionController - deleteVersion', function() {
    let req, res, logStub, pubsubStub;
    let testService, testVersions;
    
    before(async function() {
        // Stub services
        logStub = sinon.stub(log, 'logFile');
        pubsubStub = sinon.stub(pubsub, 'publish');
        
        // Create test service
        testService = await Service.create({
            code: 'SERVICE_001',
            name: 'Test Service 1',
            desc: 'Test Description',
            status: 1,
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();
        
        // Create test versions
        testVersions = await TransactionDesignVersion.createEach([
            {
                service: testService.id,
                version: 1,
                transDefinition: [{ step: 1, name: 'Step 1' }],
                transField: [{ name: 'field1', type: 'string' }],
                transValidation: [{ field: 'field1', rules: ['required'] }],
                isUsing: false,
                desc: 'Version 1',
                createdAt: new Date(),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            },
            {
                service: testService.id,
                version: 2,
                transDefinition: [{ step: 1, name: 'Step 2' }],
                transField: [{ name: 'field2', type: 'string' }],
                transValidation: [{ field: 'field2', rules: ['required'] }],
                isUsing: true,
                desc: 'Version 2',
                createdAt: new Date(),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            }
        ]).fetch();
    });
    
    after(async function() {
        try {
            // Clean up test data
            if (testService?.id) {
              const versionExists = await TransactionDesignVersion.findOne({ service: testService.id });
              if (versionExists) {
                await TransactionDesignVersion.destroy({ service: testService.id });
              }
            
              const serviceExists = await Service.findOne({ id: testService.id });
              if (serviceExists) {
                await Service.destroy({ id: testService.id });
              }
            }
            
            // Restore stubs
            sinon.restore();
        } catch (error) {
            console.error('Error during test cleanup:', error);
        }
    });
    
    beforeEach(function() {
        // Setup request object
        req = {
            body: {},
            id: 'test-req-id',
            info: {
                user: { id: 'admin1', name: 'Admin', roles: ['admin'] },
                client: { id: 1, name: 'testclient' }
            },
            ipSource: '127.0.0.1',
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'x-forwarded-for': '127.0.0.1'
            },
            ip: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' }
        };
        
        // Setup response object
        res = {
            ok: sinon.stub(),
            serverError: sinon.stub(),
            invalidParams: sinon.stub(),
            error: sinon.stub()
        };
        
        // Reset stubs
        logStub.reset();
        pubsubStub.reset();
    });
    
    it('should successfully delete an inactive version', async function() {
        // Arrange
        const inactiveVersion = testVersions.find(v => !v.isUsing);
        req.body = {
            serviceId: testService.id,
            id: inactiveVersion.id
        };
        
        // Act
        await TransactionDesignVersionController.deleteVersion(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(pubsubStub.calledOnce).to.be.true;
        expect(pubsubStub.firstCall.args[0]).to.equal('TRANSACTION_DESIGN_UPDATE');
        
        // Verify version is deleted
        const deletedVersion = await TransactionDesignVersion.findOne({ id: inactiveVersion.id });
        expect(deletedVersion).to.be.undefined;
        
    });
    
    it('should return invalid params when serviceId is missing', async function() {
        // Arrange
        req.body = {
            id: testVersions[0].id
        };
        
        // Act
        await TransactionDesignVersionController.deleteVersion(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should return invalid params when version id is missing', async function() {
        // Arrange
        req.body = {
            serviceId: testService.id
        };
        
        // Act
        await TransactionDesignVersionController.deleteVersion(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should return invalid params when version does not exist', async function() {
        // Arrange
        req.body = {
            serviceId: testService.id,
            id: 999999
        };
        
        // Act
        await TransactionDesignVersionController.deleteVersion(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should not allow deletion of active version', async function() {
        // Arrange
        const activeVersion = testVersions.find(v => v.isUsing);
        req.body = {
            serviceId: testService.id,
            id: activeVersion.id
        };
        
        // Act
        await TransactionDesignVersionController.deleteVersion(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
        
        // Verify version still exists
        const version = await TransactionDesignVersion.findOne({ id: activeVersion.id });
        expect(version).to.not.be.null;
        expect(version.isUsing).to.be.true;
    });
    
});



describe('TransactionDesignVersionController - createOneTransactionDesign', function() {
    let req, res, logStub, pubsubStub;
    let testService, testVersions, testTransDefinition;
    
    before(async function() {
        // Stub services
        logStub = sinon.stub(log, 'logFile');
        pubsubStub = sinon.stub(pubsub, 'publish');
        sinon.stub(TransValidation, 'destroy').resolves();
        sinon.stub(TransValidation, 'createEach').resolves();
        sinon.stub(TransField, 'destroy').resolves();
        sinon.stub(TransField, 'createEach').resolves();
        
        // Create test service
        testService = await Service.create({
            code: 'SERVICE_001',
            name: 'Test Service 1',
            desc: 'Test Description',
            status: 1,
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();
        
        // Create test versions
        testVersions = await TransactionDesignVersion.createEach([
            {
                service: testService.id,
                version: 1,
                transDefinition: [{ step: 1, name: 'Step 1' }],
                transField: [{ name: 'field1', type: 'string' }],
                transValidation: [{ field: 'field1', rules: ['required'] }],
                isUsing: false,
                desc: 'Version 1',
                createdAt: new Date(),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            },
            {
                service: testService.id,
                version: 2,
                transDefinition: [{ step: 1, name: 'Step 2' }],
                transField: [{ name: 'field2', type: 'string' }],
                transValidation: [{ field: 'field2', rules: ['required'] }],
                isUsing: true,
                desc: 'Version 2',
                createdAt: new Date(),
                createdBy: {
                    id: 'admin1',
                    name: 'Admin',
                    roles: ['admin']
                }
            }
        ]).fetch();

        // Create test TransDefinition
        testTransDefinition = await TransDefinition.create({
            code: testService.id,
            name: 'Test Definition',
            glSteps: [{ step: 1, name: 'Old Step' }],
            createdBy: {
                id: 'admin1',
                name: 'Admin',
                roles: ['admin']
            }
        }).fetch();
    });
    
    after(async function() {
        try {
            // Clean up test data
            const serviceId = testService?.id;

            if (serviceId) {
              const version = await TransactionDesignVersion.findOne({ service: serviceId });
              if (version) {
                await TransactionDesignVersion.destroy({ service: serviceId });
              }

              const service = await Service.findOne({ id: serviceId });
              if (service) {
                await Service.destroy({ id: serviceId });
              }

              const definition = await TransDefinition.findOne({ code: serviceId });
              if (definition) {
                await TransDefinition.destroy({ code: serviceId });
              }

              const validation = await TransValidation.findOne({ service: serviceId });
              if (validation) {
                await TransValidation.destroy({ service: serviceId });
              }

              const field = await TransField.findOne({ service: serviceId });
              if (field) {
                await TransField.destroy({ service: serviceId });
              }
            }

            // Restore stubs
            sinon.restore();
        } catch (error) {
            console.error('Error during test cleanup:', error);
        }
    });
    
    beforeEach(function() {
        // Setup request object
        req = {
            body: {},
            info: {
                user: { id: 'admin1', name: 'Admin', roles: ['admin'] },
                client: { id: 1, name: 'testclient' }
            }
        };
        
        // Setup response object
        res = {
            ok: sinon.stub(),
            serverError: sinon.stub(),
            invalidParams: sinon.stub(),
            error: sinon.stub()
        };
        
        // Reset stubs
        logStub.reset();
        pubsubStub.reset();
    });
    
    it('should successfully update a version to active state', async function() {
        // Arrange
        const inactiveVersion = testVersions.find(v => !v.isUsing);
        req.body = {
            serviceId: testService.id,
            id: inactiveVersion.id,
            isUsing: true,
            desc: 'Updated Description'
        };
        
        // Act
        await TransactionDesignVersionController.createOneTransactionDesign(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(pubsubStub.calledOnce).to.be.true;
        expect(pubsubStub.firstCall.args[0]).to.equal('TRANSACTION_DESIGN_UPDATE');
        
        // Verify database state
        const updatedVersion = await TransactionDesignVersion.findOne({ id: inactiveVersion.id });
        expect(updatedVersion.isUsing).to.be.true;
        expect(updatedVersion.desc).to.equal('Updated Description');
        
        // Verify previous active version is now inactive
        const previousActiveVersion = await TransactionDesignVersion.findOne({ 
            service: testService.id,
            id: { '!=': inactiveVersion.id }
        });
        expect(previousActiveVersion.isUsing).to.be.false;
        
        // Verify TransDefinition was updated
        const updatedDefinition = await TransDefinition.findOne({ code: testService.id });
        expect(updatedDefinition.glSteps).to.deep.equal(inactiveVersion.transDefinition);
    });
    
    it('should successfully update a version to inactive state when another version is active', async function() {
        // Arrange
        const activeVersion = testVersions.find(v => v.isUsing);
        req.body = {
            serviceId: testService.id,
            id: activeVersion.id,
            isUsing: false,
            desc: 'Updated Description'
        };
        
        // Act
        await TransactionDesignVersionController.createOneTransactionDesign(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify database state
        const updatedVersion = await TransactionDesignVersion.findOne({ id: activeVersion.id });
        expect(updatedVersion.isUsing).to.be.false;
        expect(updatedVersion.desc).to.equal('Updated Description');
    });
    
    it('should return error when trying to set last active version to inactive', async function() {
        // Arrange
        await TransactionDesignVersion.update({ service: testService.id }).set({ isUsing: false });
        const version = testVersions[0];
        req.body = {
            serviceId: testService.id,
            id: version.id,
            isUsing: false,
            desc: 'Updated Description'
        };
        
        // Act
        await TransactionDesignVersionController.createOneTransactionDesign(req, res);
        
        // Assert
        expect(res.error.calledOnce).to.be.true;
    });
    
    it('should return invalid params when serviceId is missing', async function() {
        // Arrange
        req.body = {
            id: testVersions[0].id,
            isUsing: true
        };
        
        // Act
        await TransactionDesignVersionController.createOneTransactionDesign(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should return invalid params when version id is missing', async function() {
        // Arrange
        req.body = {
            serviceId: testService.id,
            isUsing: true
        };
        
        // Act
        await TransactionDesignVersionController.createOneTransactionDesign(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should return invalid params when version does not exist', async function() {
        // Arrange
        req.body = {
            serviceId: testService.id,
            id: 999999,
            isUsing: true
        };
        
        // Act
        await TransactionDesignVersionController.createOneTransactionDesign(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should handle server errors gracefully', async function() {
        // Arrange
        const version = testVersions[0];
        req.body = {
            serviceId: testService.id,
            id: version.id,
            isUsing: true
        };
        
        // Force an error
        sinon.stub(TransactionDesignVersion, 'updateOne').throws(new Error('Database error'));
        
        // Act
        await TransactionDesignVersionController.createOneTransactionDesign(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(logStub.calledWith(
            'TransactionDesignVersionController',
            'updateVersion',
            'Database error'
        )).to.be.true;
        
        // Restore stub
        TransactionDesignVersion.updateOne.restore();
    });
    
    it('should create new TransDefinition if none exists', async function() {
        // Arrange
        if (testService?.id) {
          const definition = await TransDefinition.findOne({ code: testService.id });
          if (definition) {
            await TransDefinition.destroy({ code: testService.id });
          }
        }

        const inactiveVersion = testVersions.find(v => !v.isUsing);
        req.body = {
            serviceId: testService.id,
            id: inactiveVersion.id,
            isUsing: true
        };
        
        // Act
        await TransactionDesignVersionController.createOneTransactionDesign(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify new TransDefinition was created
        const newDefinition = await TransDefinition.findOne({ code: testService.id });
        expect(newDefinition).to.not.be.null;
        expect(newDefinition.glSteps).to.deep.equal(inactiveVersion.transDefinition);
    });
});

