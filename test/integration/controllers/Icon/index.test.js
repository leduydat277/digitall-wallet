const sinon = require('sinon');
const { ObjectId } = require('mongodb');
const { expect } = require('chai');

describe('Icon Model', function () {
  let req, res, sandbox;

  before(function () {
    global.Service = {
      cache: {
        'service1': { id: 'service1', name: 'Service 1' },
        'service2': { id: 'service2', name: 'Service 2' }
      }
    };
    global.Config = {
      data: {
        AMAZONE_S3: {
          subConfigs: {
            LINK_STATIC: { value: 'http://s3.host.com/' }
          }
        }
      }
    };
    global.Language = {
      cache: [
        { code: 'en' },
        { code: 'pt' }
      ]
    };
    global._ = require('lodash');
    global.sails = {
      __: (key) => key
    };
    global.constant = {
      NUM_LIST_ITEM: 20
    };
    // Mock the Icon model if it's not available globally during tests
    if (typeof Icon === 'undefined') {
      global.Icon = {
        getDatastore: sinon.stub(),
        find: sinon.stub(),
        findOne: sinon.stub(),
        create: sinon.stub(),
        update: sinon.stub(),
        count: sinon.stub(),
        TYPE: {
          STATIC: 'static',
          DYNAMIC: 'dynamic'
        },
        tableName: 'icon'
      };
    }
  });

  beforeEach(function () {
    sandbox = sinon.createSandbox();
    res = {
      ok: sandbox.spy(),
      badRequest: sandbox.spy(),
      serverError: sandbox.spy(),
      json: sandbox.spy(),
      invalidParams: sandbox.spy(),
      notFound: sandbox.spy(),
      dataExists: sandbox.spy(),
      dataInvalid: sandbox.spy()
    };
  });

  afterEach(function () {
    sandbox.restore();
    sinon.reset();
  });

  describe('createIcon', function () {
    it('should create an icon successfully', async function () {
      req = {
        body: {
          name: 'Test Icon',
          shortName: 'TI',
          logo: 'logo.png',
          client: 'agent',
          status: true,
          serviceId: 'service1',
          form: 'some-form',
          data: JSON.stringify({ key: 'value' }),
          fetchFieldForm: JSON.stringify({ isRequired: 1 }),
          type: 'static',
          condition: 'none',
          message: { en: { none: 'message' }, pt: { none: 'message' } }
        },
        info: { user: { id: 'user1', name: 'Test User', roles: ['admin'] } }
      };

      sandbox.stub(Icon, 'find').resolves([]);
      const createdIcon = { ...req.body };
      createdIcon.data = JSON.parse(createdIcon.data);
      createdIcon.fetchFieldForm = JSON.parse(createdIcon.fetchFieldForm);

      sandbox.stub(Icon, 'create').resolves(createdIcon);

      await Icon.createIcon(req, res);

      expect(res.ok.calledOnce).to.be.true;
      expect(res.ok.getCall(0).args[0].data).to.deep.equal(createdIcon);
      expect(Icon.find.calledOnce).to.be.true;
      expect(Icon.create.calledOnce).to.be.true;
    });

    it('should return serverError if icon name already exists', async () => {
      req = {
        body: {
          name: 'Existing Icon',
          shortName: 'EI',
          logo: 'logo.png',
          client: 'agent',
          status: true,
          serviceId: 'service1',
          form: 'some-form',
          data: JSON.stringify({ key: 'value' }),
          fetchFieldForm: JSON.stringify({ isRequired: 1 }),
          type: 'static',
          condition: 'none',
          message: { en: { none: 'message' }, pt: { none: 'message' } }
        },
        info: { user: { id: 'user1', name: 'Test User', roles: ['admin'] } }
      };
      sandbox.stub(Icon, 'find').resolves([{ id: 'existingId', name: 'Existing Icon' }]);

      await Icon.createIcon(req, res);

      expect(res.serverError.calledOnce).to.be.true;
      expect(res.serverError.getCall(0).args[0]).to.deep.equal({ message: 'Biller form name existed' });
      expect(Icon.find.calledOnce).to.be.true;
    });

    it('should return dataInvalid for missing name', async () => {
      req = {
        body: { shortName: 'TI', logo: 'logo.png', client: 'agent', type: 'static', message: { en: { none: 'message' }, pt: { none: 'message' } } },
        info: { user: { id: 'user1' } }
      };
      await Icon.createIcon(req, res);
      expect(res.dataInvalid.calledOnceWith('Icon.Please enter name icon')).to.be.true;
    });

    it('should return dataInvalid for invalid JSON in data field', async () => {
      req = {
        body: { name: 'Test', shortName: 'TI', logo: 'logo.png', client: 'agent', type: 'static', data: 'not-json', message: { en: { none: 'message' }, pt: { none: 'message' } } },
        info: { user: { id: 'user1' } }
      };
      await Icon.createIcon(req, res);
      expect(res.invalidParams.calledOnceWith({ message: sails.__("Data format invalid") })).to.be.true;
    });

    it('should return invalidParams for condition with invalid startTime', async () => {
      req = {
        body: { name: 'Test', shortName: 'TI', logo: 'logo.png', client: 'agent', type: 'static', condition: 'warning', startTime: 'invalid-date', message: { en: { none: 'message' }, pt: { none: 'message' } } },
        info: { user: { id: 'user1' } }
      };
      await Icon.createIcon(req, res);
      expect(res.invalidParams.calledOnceWith({ message: sails.__("Start time invalid") })).to.be.true;
    });

    it('should return invalidParams if endTime < startTime', async () => {
      const startTime = new Date();
      const endTime = new Date(startTime.getTime() - 1000);
      req = {
        body: {
          name: 'Test', shortName: 'TI', logo: 'logo.png', client: 'agent', type: 'static',
          condition: 'warning',
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          message: { en: { none: 'message', warning: 'w' }, pt: { none: 'message', warning: 'w' } }
        },
        info: { user: { id: 'user1' } }
      };
      await Icon.createIcon(req, res);
      expect(res.invalidParams.calledOnceWith({ message: sails.__("End time cannot less than start time") })).to.be.true;
    });

    it('should return invalidParams for missing warning message', async () => {
      const startTime = new Date();
      const endTime = new Date(startTime.getTime() + 10000);
      req = {
        body: {
          name: 'Test', shortName: 'TI', logo: 'logo.png', client: 'agent', type: 'static',
          condition: 'warning',
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          message: { en: { none: 'message' }, pt: { none: 'message' } }
        },
        info: { user: { id: 'user1' } }
      };
      await Icon.createIcon(req, res);
      expect(res.invalidParams.calledOnceWith({ message: sails.__("Warning Message invalid") })).to.be.true;
    });
  });

  describe('searchIcon', function () {
    it('should search for icons and return them', async function () {
      req = {
        body: {
          search: 'test',
          start: 0,
          number: 10
        }
      };

      const mockIcons = [{ _id: new ObjectId(), name: 'test icon', serviceId: 'service1' }];
      const mockCollection = {
        countDocuments: sandbox.stub().resolves(1),
        find: sandbox.stub().returns({
          skip: sandbox.stub().returnsThis(),
          limit: sandbox.stub().returnsThis(),
          sort: sandbox.stub().returnsThis(),
          toArray: sandbox.stub().resolves(mockIcons)
        })
      };
      const mockDb = {
        collection: sandbox.stub().returns(mockCollection)
      };
      sandbox.stub(Icon, 'getDatastore').returns({ manager: mockDb });

      await Icon.searchIcon(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const result = res.ok.getCall(0).args[0];
      expect(result.data).to.have.lengthOf(1);
      expect(result.total).to.equal(1);
      expect(result.data[0].name).to.equal('test icon');
      expect(result.data[0].serviceId).to.be.an('object');
    });

    it('should search without a search term', async () => {
      req = {
        body: {
          start: 0,
          number: 10
        }
      };

      const mockIcons = [{ _id: new ObjectId(), name: 'test icon', serviceId: 'service1' }];
      const mockCollection = {
        countDocuments: sandbox.stub().resolves(1),
        find: sandbox.stub().returns({
          skip: sandbox.stub().returnsThis(),
          limit: sandbox.stub().returnsThis(),
          sort: sandbox.stub().returnsThis(),
          toArray: sandbox.stub().resolves(mockIcons)
        })
      };
      const mockDb = {
        collection: sandbox.stub().returns(mockCollection)
      };
      sandbox.stub(Icon, 'getDatastore').returns({ manager: mockDb });

      await Icon.searchIcon(req, res);

      const findQuery = mockCollection.find.getCall(0).args[0];
      expect(findQuery).to.not.have.property('$or');
      expect(findQuery).to.deep.equal({ isDeleted: false });
    });

    it('should return badRequest for missing pagination params', async () => {
      req = { body: {} };
      await Icon.searchIcon(req, res);
      expect(res.badRequest.calledOnce).to.be.true;
    });
  });

  describe('detailsIcon', function () {
    it('should return icon details', async function () {
      req = { body: { id: 'icon1' } };
      const mockIcon = {
        id: 'icon1',
        name: 'Test Icon',
        fetchFieldForm: { isRequired: 1 },
        status: true,
        data: { key: 'value' }
      };
      sandbox.stub(Icon, 'findOne').resolves(mockIcon);

      await Icon.detailsIcon(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const result = res.ok.getCall(0).args[0].data;
      expect(result.id).to.equal('icon1');
      expect(result.data).to.equal('{"key":"value"}');
      expect(result.status).to.equal(1);
    });

    it('should return notFound if icon does not exist', async function () {
      req = { body: { id: 'nonexistent' } };
      sandbox.stub(Icon, 'findOne').resolves(null);

      await Icon.detailsIcon(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return invalidParams if id is missing', async () => {
      req = { body: {} };
      await Icon.detailsIcon(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe('updateIcon', function () {
    it('should update an icon successfully', async function () {
      req = {
        body: {
          id: 'icon1',
          name: 'Updated Icon',
          shortName: 'UI',
          logo: 'logo_updated.png',
          client: 'agent',
          status: true,
          serviceId: 'service1',
          form: 'some-form-updated',
          data: JSON.stringify({ key: 'value_updated' }),
          fetchFieldForm: JSON.stringify({ isRequired: 0 }),
          type: 'dynamic',
          condition: 'none',
          message: { en: { none: 'message' }, pt: { none: 'message' } }
        },
        info: { user: { id: 'user1', name: 'Test User', roles: ['admin'] } }
      };

      sandbox.stub(Icon, 'find').resolves([{ id: 'icon1' }]);
      const updatedIcon = { ...req.body };
      updatedIcon.data = JSON.parse(updatedIcon.data);
      updatedIcon.fetchFieldForm = JSON.parse(updatedIcon.fetchFieldForm);
      sandbox.stub(Icon, 'update').resolves([updatedIcon]);

      await Icon.updateIcon(req, res);

      expect(res.ok.calledOnce).to.be.true;
      expect(res.ok.getCall(0).args[0].data).to.deep.equal(updatedIcon);
      expect(Icon.find.calledOnce).to.be.true;
      expect(Icon.update.calledOnce).to.be.true;
    });

    it('should return notFound if icon to update is not found', async () => {
      req = {
        body: { id: 'nonexistent', name: 'some name', shortName: 'sn', logo: 'l', client: 'c', type: 't', message: { en: { none: 'm' }, pt: { none: 'm' } } },
        info: { user: { id: 'user1', name: 'Test User', roles: ['admin'] } }
      };
      sandbox.stub(Icon, 'find').resolves([]);

      await Icon.updateIcon(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return dataExists if new name for icon already exists', async () => {
      req = {
        body: {
          id: 'icon1',
          name: 'Existing Icon Name',
          shortName: 'UI',
          logo: 'logo_updated.png',
          client: 'agent',
          status: true,
          serviceId: 'service1',
          form: 'some-form-updated',
          data: JSON.stringify({ key: 'value_updated' }),
          fetchFieldForm: JSON.stringify({ isRequired: 0 }),
          type: 'dynamic',
          condition: 'none',
          message: { en: { none: 'message' }, pt: { none: 'message' } }
        },
        info: { user: { id: 'user1', name: 'Test User', roles: ['admin'] } }
      };
      sandbox.stub(Icon, 'find').resolves([{ id: 'icon1' }, { id: 'icon2' }]);

      await Icon.updateIcon(req, res);

      expect(res.dataExists.calledOnceWith("Icon already exists")).to.be.true;
    });

    it('should return invalidParams if id is missing', async () => {
      req = {
        body: { name: 'some name', shortName: 'sn', logo: 'l', client: 'c', type: 't', message: { en: { none: 'm' }, pt: { none: 'm' } } },
        info: { user: { id: 'user1' } }
      };
      await Icon.updateIcon(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe('deleteIcon', function () {
    it('should delete an icon', async function () {
      req = { body: { id: 'icon1' }, info: { user: { id: 'user1', name: 'Test user', roles: [] } } };
      const mockIcon = { id: 'icon1' };
      sandbox.stub(Icon, 'findOne').resolves(mockIcon);
      sandbox.stub(Icon, 'update').resolves([{ id: 'icon1', isDeleted: true }]);

      await Icon.deleteIcon(req, res);

      expect(res.ok.calledOnce).to.be.true;
      expect(Icon.findOne.calledOnce).to.be.true;
      expect(Icon.update.calledOnce).to.be.true;
      const updatedArg = Icon.update.getCall(0).args[1];
      expect(updatedArg.isDeleted).to.be.true;
    });

    it('should return notFound if icon to delete is not found', async function () {
      req = { body: { id: 'nonexistent' }, info: { user: { id: 'user1' } } };
      sandbox.stub(Icon, 'findOne').resolves(null);

      await Icon.deleteIcon(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return invalidParams if id is missing', async () => {
      req = { body: {}, info: { user: { id: 'user1' } } };
      await Icon.deleteIcon(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe('setStatusIcon', function () {
    it('should set status of an icon', async function () {
      req = { body: { id: 'icon1', status: true }, info: { user: { id: 'user1', name: 'test', roles: [] } } };
      sandbox.stub(Icon, 'findOne').resolves({ id: 'icon1' });
      sandbox.stub(Icon, 'update').resolves([{ id: 'icon1', status: true }]);

      await Icon.setStatusIcon(req, res);

      expect(res.ok.calledOnce).to.be.true;
      expect(Icon.findOne.calledOnce).to.be.true;
      expect(Icon.update.calledOnce).to.be.true;
      const updateQuery = Icon.update.getCall(0).args[1];
      expect(updateQuery.status).to.be.true;
    });

    it('should return notFound if icon to set status is not found', async function () {
      req = { body: { id: 'nonexistent', status: true }, info: { user: { id: 'user1' } } };
      sandbox.stub(Icon, 'findOne').resolves(null);

      await Icon.setStatusIcon(req, res);

      expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return invalidParams if id is missing', async () => {
      req = { body: { status: true }, info: { user: { id: 'user1' } } };
      await Icon.setStatusIcon(req, res);
      expect(res.invalidParams.calledOnce).to.be.true;
    });
  });

  describe('listAllIcon', function () {
    it('should list all active icons', async function () {
      req = {};
      const mockIcons = [{ id: 'icon1', name: 'Active Icon 1' }, { id: 'icon2', name: 'Active Icon 2' }];
      sandbox.stub(Icon, 'find').resolves(mockIcons);

      await Icon.listAllIcon(req, res);

      expect(res.ok.calledOnce).to.be.true;
      const result = res.ok.getCall(0).args[0];
      expect(result.data).to.deep.equal(mockIcons);
      expect(result.host).to.not.be.null;
    });

    it('should return an empty array when no icons are found', async () => {
      req = {};
      sandbox.stub(Icon, 'find').resolves([]);
      await Icon.listAllIcon(req, res);
      expect(res.ok.calledOnce).to.be.true;
      const result = res.ok.getCall(0).args[0];
      expect(result.data).to.deep.equal([]);
    });
  });
});
