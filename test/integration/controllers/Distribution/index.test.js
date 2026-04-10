const chai = require("chai");
const expect = chai.expect;
const sinon = require("sinon");
const DistributionController = require("../../../../api/controllers/DistributionController");
const { ObjectId } = require('mongodb');

describe('DistributionController.loadCreateDistribution', () => {
    let req, res;

    beforeEach(() => {
        req = {};
        res = {
            ok: sinon.spy(),
            serverError: sinon.spy()
        };
    });

    afterEach(() => {
        sinon.restore();
    });

    it('should return listFee and listCurrency as arrays', async () => {
        await DistributionController.loadCreateDistribution(req, res);

        const responseArg = res.ok.firstCall.args[0];
        expect(responseArg).to.have.property('listFee').that.is.an('array');
        expect(responseArg).to.have.property('listCurrency').that.is.an('array');
    });

    it('should return error', async () => {
        sinon.stub(Fee , 'find').throws(new Error('Database error'));
        await DistributionController.loadCreateDistribution(req, res);
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.notCalled).to.be.true;
        Fee.find.restore()
    });
});


describe('Distribution Controller - listDistribution', () => {
  let req, res, mockCollection, mockFind, mockCountDocuments, mockSkip, mockLimit, mockSort, mockToArray;

  beforeEach(() => {
    // Mock request
    req = {
      body: {
        search: '',
        start: 0,
        number: 10
      }
    };

    // Mock response
    res = {
      ok: sinon.stub().returns({ code: 200 }),
      serverError: sinon.stub().returns({ code: 500 })
    };

    // Create mock chain for MongoDB query
    mockToArray = sinon.stub().resolves([
      { _id: new ObjectId('60d5ec8f1233f32bf4749721'), name: 'Distribution 1', code: 'DIST123' },
      { _id: new ObjectId('60d5ec8f1233f32bf4749722'), name: 'Distribution 2', code: 'DIST456' }
    ]);
    mockSort = sinon.stub().returns({ toArray: mockToArray });
    mockLimit = sinon.stub().returns({ sort: mockSort });
    mockSkip = sinon.stub().returns({ limit: mockLimit });
    mockFind = sinon.stub().returns({ skip: mockSkip });
    mockCountDocuments = sinon.stub().resolves(2);
    mockCollection = {
      find: mockFind,
      countDocuments: mockCountDocuments
    };

    // Mock Distribution.getDatastore
    sinon.stub(Distribution, 'getDatastore').returns({
      manager: {
        collection: sinon.stub().returns(mockCollection)
      }
    });

    // Mock tableName property
    Distribution.tableName = 'distributions';
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should return list of distributions with default pagination', async () => {
    // Empty request body
    req.body = {};

    await DistributionController.listDistribution(req, res);

    // Verify default pagination was applied
    expect(mockSkip.calledWith(0)).to.be.true;
    expect(mockLimit.calledWith(constant.NUM_LIST_ITEM)).to.be.true;
    
    // Verify the response format
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.getCall(0).args[0];
    expect(response).to.have.property('data');
    expect(response).to.have.property('total', 2);
    expect(response.data).to.be.an('array');
    expect(response.data.length).to.equal(2);
    
    // Verify ID transformation
    expect(response.data[0]).to.have.property('id', '60d5ec8f1233f32bf4749721');
    expect(response.data[0]).to.not.have.property('_id');
  });

  it('should use provided pagination parameters', async () => {
    req.body = {
      start: 5,
      number: 20
    };

    await DistributionController.listDistribution(req, res);

    // Verify custom pagination was applied
    expect(mockSkip.calledWith(5)).to.be.true;
    expect(mockLimit.calledWith(20)).to.be.true;
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should apply search filter when provided', async () => {
    req.body = {
      search: 'test',
      start: 0,
      number: 10
    };

    await DistributionController.listDistribution(req, res);

    // Verify search was applied
    const searchOptions = mockFind.getCall(0).args[0];
    expect(searchOptions).to.have.property('$or');
    expect(searchOptions.$or).to.be.an('array');
    expect(searchOptions.$or[0]).to.have.property('name');
    expect(searchOptions.$or[1]).to.have.property('code');
    
    // Verify regex pattern
    expect(searchOptions.$or[0].name.$regex).to.be.an.instanceof(RegExp);
    expect(searchOptions.$or[0].name.$regex.toString()).to.include('test');
    expect(searchOptions.$or[0].name.$regex.flags).to.include('i');
    
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should handle database errors gracefully', async () => {
    // Force an error in MongoDB operation
    mockCountDocuments.rejects(new Error('Database connection failed'));

    await DistributionController.listDistribution(req, res);

    expect(res.serverError.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it('should sort results in descending order by _id', async () => {
    await DistributionController.listDistribution(req, res);

    expect(mockSort.calledWith({ _id: -1 })).to.be.true;
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should transform _id to id in response data', async () => {
    await DistributionController.listDistribution(req, res);

    const response = res.ok.getCall(0).args[0];
    expect(response.data[0]).to.have.property('id', '60d5ec8f1233f32bf4749721');
    expect(response.data[0]).to.not.have.property('_id');
    expect(response.data[1]).to.have.property('id', '60d5ec8f1233f32bf4749722');
    expect(response.data[1]).to.not.have.property('_id');
  });
});


describe('Distribution Controller - getInfoDistribution', () => {
  let req, res, findOneDistributionStub, findOneFeeStub;

  beforeEach(() => {
    // Mock request
    req = {
      body: {
        id: 'dist123'
      }
    };

    // Mock response
    res = {
      invalidParams: sinon.stub().returns({ code: 400 }),
      serverError: sinon.stub().returns({ code: 500 }),
      ok: sinon.stub().returns({ code: 200 })
    };

    // Mock Distribution.findOne
    findOneDistributionStub = sinon.stub(Distribution, 'findOne');
    
    // Mock Fee.findOne
    findOneFeeStub = sinon.stub(Fee, 'findOne');
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should return distribution info with fee details', async () => {
    // Mock distribution data
    const mockDistribution = {
      id: 'dist123',
      code: 'DIST001',
      name: 'Test Distribution',
      feeTarget: 'fee123',
      currency: 'USD',
      system: { debit: 10, credit: 10 },
      onBoardAgent: { debit: 10, credit: 10 },
      transAgent: { debit: 10, credit: 10 },
      redeemAgent: { debit: 10, credit: 10 },
    };
    
    // Mock fee data
    const mockFee = {
      id: 'fee123',
      name: 'Standard Fee',
      rate: 0.05,
      type: 'percentage'
    };
    
    // Setup stubs to return mock data
    findOneDistributionStub.resolves(mockDistribution);
    findOneFeeStub.resolves(mockFee);
    
    // Call the function
    await DistributionController.getInfoDistribution(req, res);
    
    // Check that the stubs were called with correct parameters
    expect(findOneDistributionStub.calledOnce).to.be.true;
    expect(findOneDistributionStub.calledWith({
      where: { id: 'dist123' }
    })).to.be.true;
    
    expect(findOneFeeStub.calledOnce).to.be.true;
    expect(findOneFeeStub.calledWith({
      where: { id: 'fee123' }
    })).to.be.true;
    
    // Check that res.ok was called with the correct data
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.getCall(0).args[0];
    expect(response).to.have.property('data');
    expect(response.data).to.deep.equal({
      ...mockDistribution,
      feeTarget: mockFee
    });
  });

  it('should return invalidParams if id is missing', async () => {
    // Missing id in request
    req.body = {};
    
    await DistributionController.getInfoDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(findOneDistributionStub.called).to.be.false;
    expect(findOneFeeStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle distribution not found', async () => {
    // Distribution not found
    findOneDistributionStub.resolves(null);
    
    await DistributionController.getInfoDistribution(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
    expect(findOneFeeStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle fee not found', async () => {
    // Mock distribution but fee not found
    const mockDistribution = {
      id: 'dist123',
      feeTarget: 'fee123'
    };
    
    findOneDistributionStub.resolves(mockDistribution);
    findOneFeeStub.resolves(null);
    
    await DistributionController.getInfoDistribution(req, res);
    
    // The function should set fee to null but not error out
    expect(res.ok.calledOnce).to.be.true;
    const response = res.ok.getCall(0).args[0];
    expect(response.data.feeTarget).to.be.null;
  });

  it('should handle database errors', async () => {
    // Force an error in findOne
    findOneDistributionStub.rejects(new Error('Database error'));
    
    await DistributionController.getInfoDistribution(req, res);
    
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it('should handle empty id parameter', async () => {
    // Empty id value
    req.body.id = '';
    
    await DistributionController.getInfoDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(findOneDistributionStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle null id parameter', async () => {
    // Null id value
    req.body.id = null;
    
    await DistributionController.getInfoDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(findOneDistributionStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });
});


describe('Distribution Controller - activateDistribution', () => {
  let req, res, updateStub, logFileStub, getInfoUserLogStub, clock;

  beforeEach(() => {
    // Use fake timers
    clock = sinon.useFakeTimers(new Date('2025-04-09T10:00:00Z'));
    
    // Mock request
    req = {
      body: {
        id: 'dist123',
        code: 'DIST001',
        note: 'Activation note'
      },
      info: {
        user: {
          id: 'user123',
          name: 'Test User',
          roles: ['admin']
        },
        client: {
          id: 'client123',
          name: 'Test Client'
        }
      },
      id: 'req123',
      ipSource: '127.0.0.1',
      headers: {
        clientip: '127.0.0.1',
        'accept-language': 'en-US',
        'content-length': '1000',
        'cloudfront-viewer-country': 'US',
        'x-forwarded-for': '127.0.0.1'
      },
      ip: '127.0.0.1',
      connection: {
        remoteAddress: '127.0.0.1'
      }
    };

    // Mock response
    res = {
      invalidParams: sinon.stub().returns({ code: 400 }),
      serverError: sinon.stub().returns({ code: 500 }),
      ok: sinon.stub().returns({ code: 200 })
    };

    // Mock Distribution.update
    updateStub = sinon.stub(Distribution, 'update').resolves({});
    
    // Mock log.logFile
    logFileStub = sinon.stub(log, 'logFile').returns(true);
    
    // Mock common.getInfoUserLog
    getInfoUserLogStub = sinon.stub(common, 'getInfoUserLog').returns({
      userId: 'user123',
      userName: 'Test User',
      roles: ['admin']
    });
  });

  afterEach(() => {
    sinon.restore();
    clock.restore();
  });

  it('should activate distribution successfully with note', async () => {
    await DistributionController.activateDistribution(req, res);
    
    // Check that update was called with correct parameters
    expect(updateStub.calledOnce).to.be.true;
    expect(updateStub.calledWith(
      { id: 'dist123', code: 'DIST001' },
      {
        status: 1,
        statusChangedAt: new Date('2025-04-09T10:00:00Z'),
        statusChangedBy: {
          id: 'user123',
          name: 'Test User',
          roles: ['admin']
        },
        note: 'Activation note'
      }
    )).to.be.true;
    
    // Check that log was called
    expect(logFileStub.calledOnce).to.be.true;
    expect(logFileStub.calledWith(
      'officer',
      'activateDistribution',
      'SUCCESS',
      sinon.match.object
    )).to.be.true;
    
    // Check log details
    const logArgs = logFileStub.getCall(0).args[3];
    expect(logArgs.reqId).to.equal('req123');
    expect(logArgs.action).to.equal('activateDistribution');
    expect(logArgs.date).to.equal('2025-04-09T10:00:00.000Z');
    expect(logArgs.input.body).to.deep.equal(req.body);
    expect(logArgs.output.statusCode).to.equal(200);
    
    // Check that response was sent
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should activate distribution successfully without note', async () => {
    // Remove note from request
    delete req.body.note;
    
    await DistributionController.activateDistribution(req, res);
    
    // Check that update was called with correct parameters (without note)
    expect(updateStub.calledOnce).to.be.true;
    const updateArgs = updateStub.getCall(0).args[1];
    expect(updateArgs).to.not.have.property('note');
    expect(updateArgs).to.have.property('status', 1);
    expect(updateArgs).to.have.property('statusChangedAt');
    expect(updateArgs).to.have.property('statusChangedBy');
    
    // Check that response was sent
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should return invalidParams if id is missing', async () => {
    // Missing id in request
    delete req.body.id;
    
    await DistributionController.activateDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(updateStub.called).to.be.false;
    expect(logFileStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should return invalidParams if code is missing', async () => {
    // Missing code in request
    delete req.body.code;
    
    await DistributionController.activateDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(updateStub.called).to.be.false;
    expect(logFileStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle empty id parameter', async () => {
    // Empty id value
    req.body.id = '';
    
    await DistributionController.activateDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(updateStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle empty code parameter', async () => {
    // Empty code value
    req.body.code = '';
    
    await DistributionController.activateDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(updateStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle database update errors', async () => {
    // Force an error in update
    updateStub.rejects(new Error('Database error'));
    
    await DistributionController.activateDistribution(req, res);
    
    expect(updateStub.calledOnce).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it('should capture all required user information in statusChangedBy', async () => {
    await DistributionController.activateDistribution(req, res);
    
    const updateArgs = updateStub.getCall(0).args[1];
    expect(updateArgs.statusChangedBy).to.deep.equal({
      id: 'user123',
      name: 'Test User',
      roles: ['admin']
    });
  });

  it('should set the correct timestamp in statusChangedAt', async () => {
    await DistributionController.activateDistribution(req, res);
    
    const updateArgs = updateStub.getCall(0).args[1];
    expect(updateArgs.statusChangedAt).to.deep.equal(new Date('2025-04-09T10:00:00Z'));
  });
});


describe('Distribution Controller - lockDistribution', () => {
  let req, res, updateStub, logFileStub, getInfoUserLogStub, clock;

  beforeEach(() => {
    // Use fake timers
    clock = sinon.useFakeTimers(new Date('2025-04-09T10:00:00Z'));
    
    // Mock request
    req = {
      body: {
        id: 'dist123',
        code: 'DIST001',
        note: 'Lock note'
      },
      info: {
        user: {
          id: 'user123',
          name: 'Test User',
          roles: ['admin']
        },
        client: {
          id: 'client123',
          name: 'Test Client'
        }
      },
      id: 'req123',
      ipSource: '127.0.0.1',
      headers: {
        clientip: '127.0.0.1',
        'accept-language': 'en-US',
        'content-length': '1000',
        'cloudfront-viewer-country': 'US',
        'x-forwarded-for': '127.0.0.1'
      },
      ip: '127.0.0.1',
      connection: {
        remoteAddress: '127.0.0.1'
      }
    };

    // Mock response
    res = {
      invalidParams: sinon.stub().returns({ code: 400 }),
      serverError: sinon.stub().returns({ code: 500 }),
      ok: sinon.stub().returns({ code: 200 })
    };

    // Mock Distribution.update
    updateStub = sinon.stub(Distribution, 'update').resolves({});
    
    // Mock log.logFile
    logFileStub = sinon.stub(log, 'logFile').returns(true);
    
    // Mock common.getInfoUserLog
    getInfoUserLogStub = sinon.stub(common, 'getInfoUserLog').returns({
      userId: 'user123',
      userName: 'Test User',
      roles: ['admin']
    });
  });

  afterEach(() => {
    sinon.restore();
    clock.restore();
  });

  it('should lock distribution successfully with note', async () => {
    await DistributionController.lockDistribution(req, res);
    
    // Check that update was called with correct parameters
    expect(updateStub.calledOnce).to.be.true;
    expect(updateStub.calledWith(
      { id: 'dist123', code: 'DIST001' },
      {
        status: 0,
        statusChangedAt: new Date('2025-04-09T10:00:00Z'),
        lockedBy: {
          id: 'user123',
          name: 'Test User',
          roles: ['admin']
        },
        note: 'Lock note'
      }
    )).to.be.true;
    
    // Check that log was called
    expect(logFileStub.calledOnce).to.be.true;
    expect(logFileStub.calledWith(
      'officer',
      'lockDistribution',
      'SUCCESS',
      sinon.match.object
    )).to.be.true;
    
    // Check log details
    const logArgs = logFileStub.getCall(0).args[3];
    expect(logArgs.reqId).to.equal('req123');
    expect(logArgs.action).to.equal('lockDistribution');
    expect(logArgs.date).to.equal('2025-04-09T10:00:00.000Z');
    expect(logArgs.input.body).to.deep.equal(req.body);
    expect(logArgs.output.statusCode).to.equal(200);
    
    // Check that response was sent
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should lock distribution successfully without note', async () => {
    // Remove note from request
    delete req.body.note;
    
    await DistributionController.lockDistribution(req, res);
    
    // Check that update was called with correct parameters (without note)
    expect(updateStub.calledOnce).to.be.true;
    const updateArgs = updateStub.getCall(0).args[1];
    expect(updateArgs).to.not.have.property('note');
    expect(updateArgs).to.have.property('status', 0);
    expect(updateArgs).to.have.property('statusChangedAt');
    expect(updateArgs).to.have.property('lockedBy');
    
    // Check that response was sent
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should return invalidParams if id is missing', async () => {
    // Missing id in request
    delete req.body.id;
    
    await DistributionController.lockDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(updateStub.called).to.be.false;
    expect(logFileStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should return invalidParams if code is missing', async () => {
    // Missing code in request
    delete req.body.code;
    
    await DistributionController.lockDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(updateStub.called).to.be.false;
    expect(logFileStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle empty id parameter', async () => {
    // Empty id value
    req.body.id = '';
    
    await DistributionController.lockDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(updateStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle empty code parameter', async () => {
    // Empty code value
    req.body.code = '';
    
    await DistributionController.lockDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(updateStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle database update errors', async () => {
    // Force an error in update
    updateStub.rejects(new Error('Database error'));
    
    await DistributionController.lockDistribution(req, res);
    
    expect(updateStub.calledOnce).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it('should use correct field name "lockedBy" instead of "statusChangedBy"', async () => {
    await DistributionController.lockDistribution(req, res);
    
    const updateArgs = updateStub.getCall(0).args[1];
    expect(updateArgs).to.have.property('lockedBy');
    expect(updateArgs).to.not.have.property('statusChangedBy');
  });

  it('should set the correct status value to 0', async () => {
    await DistributionController.lockDistribution(req, res);
    
    const updateArgs = updateStub.getCall(0).args[1];
    expect(updateArgs.status).to.equal(0);
  });

  it('should verify that all required log information is included', async () => {
    await DistributionController.lockDistribution(req, res);
    
    const logArgs = logFileStub.getCall(0).args[3];
    expect(logArgs).to.have.property('reqId');
    expect(logArgs).to.have.property('type', 'admin');
    expect(logArgs).to.have.property('category', 'operation');
    expect(logArgs).to.have.property('action', 'lockDistribution');
    expect(logArgs).to.have.property('date');
    expect(logArgs).to.have.property('user');
    expect(logArgs).to.have.property('feature', 'audit');
    expect(logArgs).to.have.property('message', 'officer lockDistribution');
    expect(logArgs).to.have.property('input');
    expect(logArgs).to.have.property('output');
  });
});



describe('Distribution Controller - removeDistribution', () => {
  let req, res, findOneStub, deleteStub, logFileStub, getInfoUserLogStub, clock;

  beforeEach(() => {
    // Use fake timers
    clock = sinon.useFakeTimers(new Date('2025-04-09T10:00:00Z'));
    
    // Mock request
    req = {
      body: {
        id: 'dist123'
      },
      info: {
        user: {
          id: 'user123',
          name: 'Test User',
          roles: ['admin']
        },
        client: {
          id: 'client123',
          name: 'Test Client',
          code: 'CLIENT001'
        }
      },
      id: 'req123',
      ipSource: '127.0.0.1',
      headers: {
        clientip: '127.0.0.1',
        'accept-language': 'en-US',
        'content-length': '1000',
        'cloudfront-viewer-country': 'US',
        'x-forwarded-for': '127.0.0.1'
      },
      ip: '127.0.0.1',
      connection: {
        remoteAddress: '127.0.0.1'
      }
    };

    // Mock response
    res = {
      invalidParams: sinon.stub().returns({ code: 400 }),
      serverError: sinon.stub().returns({ code: 500 }),
      notFound: sinon.stub().returns({ code: 404 }),
      error: sinon.stub().returns({ code: 400 }),
      ok: sinon.stub().returns({ code: 200 })
    };

    // Mock Distribution.findOne
    findOneStub = sinon.stub(Distribution, 'findOne');
    
    // Mock Distribution.delete
    deleteStub = sinon.stub(Distribution, 'delete').resolves({});
    
    // Mock log.logFile
    logFileStub = sinon.stub(log, 'logFile').returns(true);
    
    // Mock common.getInfoUserLog
    getInfoUserLogStub = sinon.stub(common, 'getInfoUserLog').returns({
      userId: 'user123',
      userName: 'Test User',
      roles: ['admin']
    });
  });

  afterEach(() => {
    sinon.restore();
    clock.restore();
  });

  it('should remove distribution successfully when inactive', async () => {
    // Mock distribution with status 0 (inactive)
    findOneStub.resolves({
      id: 'dist123',
      name: 'Test Distribution',
      status: 0
    });
    
    await DistributionController.removeDistribution(req, res);
    
    // Check that Distribution.findOne was called correctly
    expect(findOneStub.calledOnce).to.be.true;
    expect(findOneStub.calledWith({ id: 'dist123' })).to.be.true;
    
    // Check that Distribution.delete was called with correct parameters
    expect(deleteStub.calledOnce).to.be.true;
    expect(deleteStub.calledWith(
      { id: 'dist123' },
      {
        deletedBy: {
          id: 'user123',
          name: 'Test User',
          roles: ['admin'],
          client: 'CLIENT001'
        },
        deletedAt: new Date('2025-04-09T10:00:00Z')
      }
    )).to.be.true;
    
    // Check that log was called
    expect(logFileStub.calledOnce).to.be.true;
    
    // Check log details
    const logArgs = logFileStub.getCall(0).args[3];
    expect(logArgs.reqId).to.equal('req123');
    expect(logArgs.action).to.equal('removeDistribution');
    expect(logArgs.date).to.equal('2025-04-09T10:00:00.000Z');
    
    // Check response was sent
    expect(res.ok.calledOnce).to.be.true;
  });

  it('should return error when trying to remove active distribution', async () => {
    // Mock distribution with status 1 (active)
    findOneStub.resolves({
      id: 'dist123',
      name: 'Test Distribution',
      status: 1
    });
    
    await DistributionController.removeDistribution(req, res);
    
    // Check that error response was sent
    expect(res.error.calledOnce).to.be.true;
    expect(res.error.calledWith({ message: 'Cannot delete this distribution.' })).to.be.true;
    
    // Check that delete was not called
    expect(deleteStub.called).to.be.false;
    expect(logFileStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should return invalidParams if id is missing', async () => {
    // Missing id in request
    delete req.body.id;
    
    await DistributionController.removeDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(findOneStub.called).to.be.false;
    expect(deleteStub.called).to.be.false;
    expect(logFileStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should return notFound if distribution does not exist', async () => {
    // Distribution not found
    findOneStub.resolves(null);
    
    await DistributionController.removeDistribution(req, res);
    
    expect(findOneStub.calledOnce).to.be.true;
    expect(res.notFound.calledOnce).to.be.true;
    expect(deleteStub.called).to.be.false;
    expect(logFileStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle empty id parameter', async () => {
    // Empty id value
    req.body.id = '';
    
    await DistributionController.removeDistribution(req, res);
    
    expect(res.invalidParams.calledOnce).to.be.true;
    expect(findOneStub.called).to.be.false;
    expect(deleteStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle database errors in findOne', async () => {
    // Force an error in findOne
    findOneStub.rejects(new Error('Database error'));
    
    await DistributionController.removeDistribution(req, res);
    
    expect(findOneStub.calledOnce).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
    expect(deleteStub.called).to.be.false;
    expect(res.ok.called).to.be.false;
  });

  it('should handle database errors in delete', async () => {
    // Setup for successful findOne
    findOneStub.resolves({
      id: 'dist123',
      name: 'Test Distribution',
      status: 0
    });
    
    // Force an error in delete
    deleteStub.rejects(new Error('Database error'));
    
    await DistributionController.removeDistribution(req, res);
    
    expect(findOneStub.calledOnce).to.be.true;
    expect(deleteStub.calledOnce).to.be.true;
    expect(res.serverError.calledOnce).to.be.true;
    expect(res.ok.called).to.be.false;
  });

  it('should include client code in deletedBy object', async () => {
    // Mock distribution with status 0 (inactive)
    findOneStub.resolves({
      id: 'dist123',
      name: 'Test Distribution',
      status: 0
    });
    
    await DistributionController.removeDistribution(req, res);
    
    const deleteArgs = deleteStub.getCall(0).args[1];
    expect(deleteArgs.deletedBy.client).to.equal('CLIENT001');
  });

  it('should set the correct timestamp in deletedAt', async () => {
    // Mock distribution with status 0 (inactive)
    findOneStub.resolves({
      id: 'dist123',
      name: 'Test Distribution',
      status: 0
    });
    
    await DistributionController.removeDistribution(req, res);
    
    const deleteArgs = deleteStub.getCall(0).args[1];
    expect(deleteArgs.deletedAt).to.deep.equal(new Date('2025-04-09T10:00:00Z'));
  });
});

describe('Distribution Controller - createDistribution', () => {
    let req, res, validateDistributionsStub, createCodeStub, findStub, createStub, logFileStub, getInfoUserLogStub, clock;
  
    beforeEach(() => {
      // Use fake timers
      clock = sinon.useFakeTimers(new Date('2025-04-09T10:00:00Z'));
      
      // Mock request
      req = {
        body: {
          name: 'Test Distribution',
          feeTarget: 'test_fee',
          currency: 'USD',
          note: 'Test note',
          system: { debit: 10, credit: 10 },
          onBoardAgent: { debit: 10, credit: 10 },
          transAgent: { debit: 10, credit: 10 },
          redeemAgent: { debit: 10, credit: 10 },
          merchant: { debit: 10, credit: 10 },
          aggregator: { debit: 10, credit: 10 },
          distributor: { debit: 10, credit: 10 },
          customer: { debit: 10, credit: 10 },
          beneficiary: { debit: 10, credit: 10 },
          onBoardRedeemAgent: { debit: 10, credit: 10 },
          gl: 'test_gl'
        },
        info: {
          user: {
            id: 'user123',
            name: 'Test User',
            roles: ['admin']
          },
          client: {
            id: 'client123',
            name: 'Test Client',
            code: 'CLIENT001'
          }
        },
        id: 'req123',
        ipSource: '127.0.0.1',
        headers: {
          clientip: '127.0.0.1',
          'accept-language': 'en-US',
          'content-length': '1000',
          'cloudfront-viewer-country': 'US',
          'x-forwarded-for': '127.0.0.1'
        },
        ip: '127.0.0.1',
        connection: {
          remoteAddress: '127.0.0.1'
        }
      };
  
      // Mock response
      res = {
        invalidParams: sinon.stub().returns({ code: 400 }),
        serverError: sinon.stub().returns({ code: 500 }),
        json: sinon.stub().returns({ code: 400 }),
        ok: sinon.stub().returns({ code: 200 })
      };
  
      // Mock validateDistributions
      validateDistributionsStub = sinon.stub().returns(false);
      // Replace the global function with our stub
      global.validateDistributions = validateDistributionsStub;
  
      // Mock common.createCode
      createCodeStub = sinon.stub(common, 'createCode').returns('DIST123');
      
      // Mock Distribution.find
      findStub = sinon.stub(Distribution, 'find');
      
      // Mock Distribution.create
      createStub = sinon.stub(Distribution, 'create').resolves({});
      
      // Mock log.logFile
      logFileStub = sinon.stub(log, 'logFile').returns(true);
      
      // Mock common.getInfoUserLog
      getInfoUserLogStub = sinon.stub(common, 'getInfoUserLog').returns({
        userId: 'user123',
        userName: 'Test User',
        roles: ['admin']
      });
  
      // Define response codes
      respCode.ERR_EXISTED_DATA = { code: 409, message: 'Data already exists' };
    });
  
    afterEach(() => {
      sinon.restore();
      clock.restore();
    });
  
    
  
    it('should return error when distribution name already exists', async () => {
      // Mock existing distribution with same name
      findStub.resolves([{ id: 'existing123', name: 'Test Distribution' }]);
      
      await DistributionController.createDistribution(req, res);
      
      expect(findStub.calledOnce).to.be.true;
      expect(res.json.calledOnce).to.be.true;
      expect(res.json.calledWith(respCode.ERR_EXISTED_DATA)).to.be.true;
      
      // Check that create was not called
      expect(createStub.called).to.be.false;
      expect(logFileStub.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });
  
    it('should return invalidParams if required fields are missing', async () => {
      // Missing required field
      delete req.body.name;
      
      await DistributionController.createDistribution(req, res);
      
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(findStub.called).to.be.false;
      expect(createStub.called).to.be.false;
      expect(logFileStub.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });
  
    it('should return invalidParams if debit values are negative', async () => {
      // Negative debit value
      req.body.transAgent.debit = -10;
      
      await DistributionController.createDistribution(req, res);
      
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(findStub.called).to.be.false;
      expect(createStub.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });
  
    it('should return invalidParams if credit values are negative', async () => {
      // Negative credit value
      req.body.redeemAgent.credit = -5;
      
      await DistributionController.createDistribution(req, res);
      
      expect(res.invalidParams.calledOnce).to.be.true;
      expect(findStub.called).to.be.false;
      expect(createStub.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });
  
    
  
    it('should handle database errors in find', async () => {
      // Force an error in find
      findStub.rejects(new Error('Database error'));
      
      await DistributionController.createDistribution(req, res);
      
      expect(findStub.calledOnce).to.be.true;
      expect(res.serverError.calledOnce).to.be.true;
      expect(createStub.called).to.be.false;
      expect(res.ok.called).to.be.false;
    });
  
    it('should handle database errors in create', async () => {
      // Setup for successful find
      findStub.resolves([]);
      
      // Force an error in create
      createStub.rejects(new Error('Database error'));
      
      await DistributionController.createDistribution(req, res);
      
      expect(findStub.calledOnce).to.be.true;
      expect(createStub.calledOnce).to.be.true;
      expect(res.serverError.calledOnce).to.be.true;
      expect(res.ok.called).to.be.false;
    });
});
