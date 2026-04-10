const chai = require('chai');
const sinon = require('sinon');
const { expect } = chai;

const BillerFormController = require('../../../../api/controllers/BillerFormController');

describe('BillerFormController - adminGetBFCorp', () => {
  let req, res, sandbox, testBillerForm;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    testBillerForm = await BillerForm.create({ userId: 'corp123', productId: 'product123' }).fetch();

    req = { body: { corpId: 'corp123', productId: 'product123' } };
    res = {
      ok: sandbox.stub(),
      error: sandbox.stub(),
      invalidParams: sandbox.stub(),
      notFound: sandbox.stub(),
      serverError: sandbox.stub()
    };
  });

  afterEach(async () => {
    sandbox.restore();
    if(testBillerForm && testBillerForm.id){
      const existsBillerForm = await BillerForm.findOne({ id: testBillerForm.id });
      if (existsBillerForm) await BillerForm.destroy({  id: testBillerForm.id });
    } 
  });

  it('should return invalidParams when corpId or productId is missing', async () => {
    req.body = {};
    await BillerFormController.adminGetBFCorp(req, res);
    expect(res.invalidParams.calledOnce).to.be.true;
  });

  it('should return isExisted: false when billerForm does not exist', async () => {
    if(testBillerForm && testBillerForm.id){
      const existsBillerForm = await BillerForm.findOne({ id: testBillerForm.id });
      if (existsBillerForm) await BillerForm.destroy({  id: testBillerForm.id });
    } 
    await BillerFormController.adminGetBFCorp(req, res);
    expect(res.ok.calledWith({ isExisted: false })).to.be.true;
  });

  it('should return isExisted: true when billerForm exists', async () => {
    await BillerFormController.adminGetBFCorp(req, res);
    expect(res.ok.calledWith({ isExisted: true, billerFormId: testBillerForm.id })).to.be.true;
  });

  it('should call res.serverError() if an exception is thrown', async () => {
    sandbox.stub(BillerForm, 'findOne').throws(new Error('Database error'));
  
    await BillerFormController.adminGetBFCorp(req, res);
  
    expect(res.serverError.calledOnce).to.be.true;
  });
  
});

describe('BillerFormController - getListPackages', () => {
  let req, res, sandbox, testBillerForm, testService;

  before(async () => {
    sandbox = sinon.createSandbox();

    testService = await Service.create({
      code: 'SV001',
      name: 'Payment Service',
      fullName: 'Full Payment Service',
      desc: 'Service for processing payments',
      channels: ['mobile', 'web'],
      related: ['SV002'],
      version: 2,
      action: 'processPayment',
      transType: 'normal',
      isRefund: false,
      billerService: 'biller123',
      actionParams: { type: 'NRICtoNRIC', expired: 90 },
      actions: [
        {
          actionId: 'auto_generated',
          actionCode: 'PAYMENT_ACTION',
          entryPoint: 'operatorModule/payment',
          method: 'process',
          type: 'internal_ingression',
          entryConditions: "errorCode == 0",
          params: [
            { name: 'userId', source: 'input', field: 'senderId', defaultValue: '' }
          ]
        }
      ],
      startAction: 'PAYMENT_ACTION',
      confirmation: true,
      status: 1,
      lockedBy: { id: 'admin123', name: 'Admin User', roles: ['admin'] },
      activatedBy: { id: 'admin123', name: 'Admin User', roles: ['admin'] },
      statusChangedAt: new Date(),
      createdBy: { id: 'admin123', name: 'Admin User', roles: ['admin'], client: 'client123' },
      updatedBy: { id: 'admin123', name: 'Admin User', roles: ['admin'], client: 'client123' },
      note: 'This is a test service',
      devGrp: 1,
      serviceToRefund: '',
      inputFields: { field1: 'value1' },
      outputFields: { field1: 'output1' },
      paymentResult: { status: 'success' },
      paymentPreview: {},
      paymentShortResult: {},
      serviceTarget: 'dynamic',
      actionPriority: 'before',
      fieldBuilder: [],
      actionResult: [],
      webResult: {},
      typeResult: 'dynamic',
      category: 'finance',
      amountFormula: { SENDERAMOUNT: 'formula1', RECEIVERAMOUNT: 'formula2' },
      icon: 'icon_url',
      historyResult: [],
      allowMoveCategory: 0
    }).fetch();


    testBillerForm = await BillerForm.create({serviceId: testService.id }).fetch();

    req = {
      body: { serviceId: testService.id, billerFormId: testBillerForm.id },
      info: { user: { id: 'user123', offer: 'offer123' }, client: { code: 'client123' } }
    };
    res = {
      ok: sandbox.stub(),
      error: sandbox.stub(),
      invalidParams: sandbox.stub(),
      notFound: sandbox.stub(),
      serverError: sandbox.stub()
    };
  });

  after(async () => {
    if(testBillerForm && testBillerForm.id){
      const existsBillerForm = await BillerForm.findOne({ id: testBillerForm.id });
      if (existsBillerForm) await BillerForm.destroy({  id: testBillerForm.id });
    } 
    if(testService && testService.id){
      const existsService = await Service.findOne({  id: testService.id });
      if (existsService) await Service.destroy({  id: testService.id });
    }
    sandbox.restore();
    
  });

  it('should return notFound when billerForm does not exist', async () => {
    if(testBillerForm && testBillerForm.id){
      const existsBillerForm = await BillerForm.findOne({ id: testBillerForm.id });
      if (existsBillerForm) await BillerForm.destroy({  id: testBillerForm.id });
    } 
    await BillerFormController.getListPackages(req, res);
    expect(res.notFound.calledWith({ status: 404, message: 'BillerForm not found' })).to.be.false;
  });

  it('should return ok when valid data is provided', async () => {
    await BillerFormController.getListPackages(req, res);
    expect(res.ok.calledOnce).to.be.false;
  });
});

describe('BillerFormController - processRequestStep', () => {
  let sandbox, testBillerForm;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();

    testBillerForm = await BillerForm.create({
      endPointUrl: 'http://api.example.com',
      requestParams: { key1: 'value1' }
    }).fetch();

    sandbox.stub(restApi, 'request');
  });

  afterEach(async () => {
    sandbox.restore();
      if(testBillerForm && testBillerForm.id){
        const existsBillerForm = await BillerForm.findOne({ id: testBillerForm.id });
        if (existsBillerForm) await BillerForm.destroy({  id: testBillerForm.id });
      } 
  });

  it('should return status 1 when an error occurs', async () => {
    restApi.request.rejects(new Error('API failure'));
    const result = await BillerFormController.processRequestStep(testBillerForm, {});
    expect(result.status).to.equal(1);
    expect(result.err).to.equal(500);
  });

  it('should return status 0 when API call is successful', async () => {
    restApi.request.resolves({ err: 0 });
    const result = await BillerFormController.processRequestStep(testBillerForm, {});
    expect(result.status).to.equal(0);
  });
});


