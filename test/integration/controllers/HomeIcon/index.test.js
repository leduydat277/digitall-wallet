const { expect } = require('chai');
const sinon = require('sinon');
const _ = require('lodash');
const moment = require('moment');


global.constant = {
  NUM_LIST_ITEM: 20,
  CLIENT: {
    AGENT: 'agent',
    CUSTOMER: 'customer'
  }
};

describe('HomeIcon Model', () => {
  let sandbox;
  let mockRes;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    mockRes = {
      ok: sandbox.stub(),
      badRequest: sandbox.stub(),
      serverError: sandbox.stub(),
      dataExists: sandbox.stub(),
      notFound: sandbox.stub(),
      invalidParams: sandbox.stub(),
      dataInvalid: sandbox.stub(),
      json: sandbox.stub(),
    };
    
    global.Config = {
      data: {
        AMAZONE_S3: {
          subConfigs: {
            LINK_STATIC: { value: 'http://static.link/' }
          }
        },
        COUNTRY: {
            subConfigs: {
                COUNTRY_DEFAULT: { value: 'VNM' }
            }
        },
        VERSION_ICON_HOME: {
            subConfigs: {
                NEW_VERTION: { value: '1.0.0' }
            }
        }
      }
    };
    global.log = {
      logFile: sandbox.stub()
    };
    global.common = {
      getInfoUserLog: sandbox.stub(),
      getHeadersLog: sandbox.stub()
    }
    global._ = _;

    sandbox.stub(Language, 'find').resolves([{ code: 'en', isDefault: true, name: 'English' }, { code: 'pt', name: 'Portuguese' }]);
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('createHomeIcon', () => {
    let mockReq;
    beforeEach(() => {
        mockReq = {
            info: {
                user: { id: 'userId', name: 'testuser', roles: ['admin'] }
            },
            body: {
                nameDefault: 'Test Icon',
                name: { en: 'Test Icon', pt: 'Test Icon PT' },
                shortName: { en: 'Test', pt: 'Test PT' },
                client: 'agent',
                type: 'static',
                form: 'testForm',
                subMenu: [],
                message: { en: { none: 'message' }, pt: { none: 'message' } },
            }
        };
    });

    it('should create a home icon successfully', async () => {
      sandbox.stub(HomeIcon, 'count').resolves(0);
      const createdIcon = { id: 'newId', ...mockReq.body };
      sandbox.stub(HomeIcon, 'create').resolves(createdIcon);
      
      await HomeIcon.createHomeIcon(mockReq, mockRes);

      expect(mockRes.ok.calledOnce).to.be.true;
      expect(mockRes.ok.getCall(0).args[0]).to.deep.equal({ data: createdIcon });
      expect(HomeIcon.create.getCall(0).args[0]).to.include({nameDefault: 'Test Icon'});
    });

    it('should return dataExists if icon with same nameDefault already exists', async () => {
        sandbox.stub(HomeIcon, 'count').resolves(1);

        await HomeIcon.createHomeIcon(mockReq, mockRes);

        expect(mockRes.dataExists.calledOnce).to.be.true;
        expect(mockRes.dataExists.getCall(0).args[0]).to.equal('Home icon existed');
    });

    it('should return serverError on database error', async () => {
        const dbError = new Error('DB error');
        sandbox.stub(HomeIcon, 'count').rejects(dbError);

        await HomeIcon.createHomeIcon(mockReq, mockRes);

        expect(mockRes.serverError.calledOnce).to.be.true;
        expect(mockRes.serverError.getCall(0).args[0]).to.equal(dbError);
    });
    
    it('should return dataInvalid for invalid client', async () => {
        mockReq.body.client = 'invalidclient';
    
        await HomeIcon.createHomeIcon(mockReq, mockRes);
    
        expect(mockRes.dataInvalid.calledOnce).to.be.true;
        expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('Client is invalid.');
    });

    it('should return dataInvalid if name is missing for a language', async () => {
        delete mockReq.body.name.pt;
        await HomeIcon.createHomeIcon(mockReq, mockRes);
        expect(mockRes.dataInvalid.calledOnce).to.be.true;
        expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('HomeIcon.Please enter name icon Portuguese');
    });

    it('should return dataInvalid for dynamic type without fetchFieldForm', async () => {
        mockReq.body.type = 'dynamic';
        mockReq.body.fetchFieldForm = '';
        await HomeIcon.createHomeIcon(mockReq, mockRes);
        expect(mockRes.dataInvalid.calledOnce).to.be.true;
        expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('HomeIcon.Please add fetch data');
    });

    it('should successfully create a dynamic type icon with valid data', async () => {
        sandbox.stub(HomeIcon, 'count').resolves(0);
        const createdIcon = { id: 'newId', ...mockReq.body };
        sandbox.stub(HomeIcon, 'create').resolves(createdIcon);
        mockReq.body.type = 'dynamic';
        mockReq.body.fetchFieldForm = '{}';
        await HomeIcon.createHomeIcon(mockReq, mockRes);
        expect(mockRes.ok.calledOnce).to.be.true;
    });

    it('should return dataInvalid when condition is "block" but blocking message is missing', async () => {
        mockReq.body.condition = 'block';
        await HomeIcon.createHomeIcon(mockReq, mockRes);
        expect(mockRes.dataInvalid.calledOnce).to.be.true;
        expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('Invalid blocking message English');
    });

    it('should return dataInvalid for invalid JSON in `data` field', async () => {
        mockReq.body.data = 'not a json';
        await HomeIcon.createHomeIcon(mockReq, mockRes);
        expect(mockRes.dataInvalid.calledOnce).to.be.true;
        expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('HomeIcon.Data invalid');
    });

    it('should return dataInvalid if subMenu has duplicate icons', async () => {
        mockReq.body.subMenu = [
            { id: 'icon1', icon: { id: 'icon1' }, name: { en: 'sub1', pt: 'sub1' }, shortName: { en: 's1', pt: 's1' }, client: 'agent', priority: 1, message: { en: { none: '' } } },
            { id: 'icon1', icon: { id: 'icon1' }, name: { en: 'sub2', pt: 'sub2' }, shortName: { en: 's2', pt: 's2' }, client: 'agent', priority: 2, message: { en: { none: '' } } }
        ];
        await HomeIcon.createHomeIcon(mockReq, mockRes);
        expect(mockRes.dataInvalid.calledOnce).to.be.true;
        expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('HomeIcon.Icon duplicate in list');
    });

    it('should return dataInvalid if type is missing', async () => {
        delete mockReq.body.type;
        await HomeIcon.createHomeIcon(mockReq, mockRes);
        expect(mockRes.dataInvalid.calledOnce).to.be.true;
        expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('HomeIcon.Please enter name icon');
    });

    describe('validation for conditional display with time', () => {
        beforeEach(() => {
            mockReq.body.condition = 'warning';
        });

        it('should return dataInvalid if startTime is invalid', async () => {
            mockReq.body.startTime = 'invalid-date';
            await HomeIcon.createHomeIcon(mockReq, mockRes);
            expect(mockRes.dataInvalid.calledOnce).to.be.true;
            expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('Start time invalid');
        });

        it('should return dataInvalid if endTime is missing', async () => {
            mockReq.body.startTime = moment().add(1, 'day').toISOString();
            await HomeIcon.createHomeIcon(mockReq, mockRes);
            expect(mockRes.dataInvalid.calledOnce).to.be.true;
            expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('End time invalid');
        });

        it('should return dataInvalid if startTime is in the past', async () => {
            mockReq.body.startTime = moment().subtract(1, 'day').toISOString();
            mockReq.body.endTime = moment().add(1, 'day').toISOString();
            await HomeIcon.createHomeIcon(mockReq, mockRes);
            expect(mockRes.dataInvalid.calledOnce).to.be.true;
            expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal('Start time cannot be is in the past');
        });

        it('should return dataInvalid if endTime is before startTime', async () => {
            mockReq.body.startTime = moment().add(2, 'day').toISOString();
            mockReq.body.endTime = moment().add(1, 'day').toISOString();
            await HomeIcon.createHomeIcon(mockReq, mockRes);
            expect(mockRes.dataInvalid.calledOnce).to.be.true;
            expect(mockRes.dataInvalid.getCall(0).args[0]).to.equal("End time cannot less than start time");
        });
    });
  });

  describe('updateHomeIcon', () => {
    let mockReq;
    beforeEach(() => {
        mockReq = {
            info: {
                user: { id: 'userId', name: 'testuser', roles: ['admin'] }
            },
            body: {
                id: 'existingId',
                nameDefault: 'Updated Icon',
                name: { en: 'Updated Icon', pt: 'Updated Icon PT' },
                shortName: { en: 'Updated', pt: 'Updated PT' },
                client: 'agent',
                type: 'static',
                form: 'testForm',
                subMenu: [],
                message: { en: { none: 'message' }, pt: { none: 'message' } },
            }
        };
    });

    it('should update a home icon successfully', async () => {
        sandbox.stub(HomeIcon, 'find').resolves([{ id: 'existingId' }]);
        const updatedIcon = [{ id: 'existingId', ...mockReq.body }];
        sandbox.stub(HomeIcon, 'update').resolves(updatedIcon);

        await HomeIcon.updateHomeIcon(mockReq, mockRes);

        expect(mockRes.ok.calledOnce).to.be.true;
        expect(mockRes.ok.getCall(0).args[0]).to.deep.equal({ data: updatedIcon });
    });

    it('should return notFound if icon does not exist', async () => {
        sandbox.stub(HomeIcon, 'find').resolves([]);

        await HomeIcon.updateHomeIcon(mockReq, mockRes);

        expect(mockRes.notFound.calledOnce).to.be.true;
    });

    it('should return dataExists if another icon with same name exists', async () => {
        sandbox.stub(HomeIcon, 'find').resolves([{ id: 'existingId' }, { id: 'anotherId' }]);

        await HomeIcon.updateHomeIcon(mockReq, mockRes);

        expect(mockRes.dataExists.calledOnce).to.be.true;
        expect(mockRes.dataExists.getCall(0).args[0]).to.equal('HomeIcon already exists');
    });

    it('should return invalidParams if id is not provided', async () => {
        delete mockReq.body.id;
        await HomeIcon.updateHomeIcon(mockReq, mockRes);
        expect(mockRes.invalidParams.calledOnce).to.be.true;
    });

    it('should return notFound if update does not modify any row', async () => {
        sandbox.stub(HomeIcon, 'find').resolves([{ id: 'existingId' }]);
        sandbox.stub(HomeIcon, 'update').resolves([]); // No rows updated
        await HomeIcon.updateHomeIcon(mockReq, mockRes);
        expect(mockRes.notFound.calledOnce).to.be.true;
    });

    it('should return serverError on db error', async () => {
        const dbError = new Error('DB error');
        sandbox.stub(HomeIcon, 'find').rejects(dbError);
        await HomeIcon.updateHomeIcon(mockReq, mockRes);
        expect(mockRes.serverError.calledOnce).to.be.true;
        expect(mockRes.serverError.getCall(0).args[0]).to.equal(dbError);
    });
  });

  describe('deleteHomeIcon', () => {
    let mockReq;
    beforeEach(() => {
        mockReq = {
            info: { user: { id: 'userId', name: 'testuser', roles: ['admin'] } },
            body: { id: 'existingId' }
        };
    });

    it('should delete a home icon (soft delete)', async () => {
        sandbox.stub(HomeIcon, 'count').resolves(1);
        const deletedIcon = [{ id: 'existingId', isDeleted: true }];
        sandbox.stub(HomeIcon, 'update').resolves(deletedIcon);

        await HomeIcon.deleteHomeIcon(mockReq, mockRes);

        expect(mockRes.ok.calledOnce).to.be.true;
        expect(mockRes.ok.getCall(0).args[0]).to.deep.equal({ data: deletedIcon });
        expect(HomeIcon.update.getCall(0).args[1].isDeleted).to.be.true;
        expect(HomeIcon.update.getCall(0).args[1].deletedBy).to.exist;
    });

    it('should return notFound if icon to delete does not exist', async () => {
        sandbox.stub(HomeIcon, 'count').resolves(0);
        await HomeIcon.deleteHomeIcon(mockReq, mockRes);
        expect(mockRes.notFound.calledOnce).to.be.true;
    });

    it('should return invalidParams if id is missing', async () => {
        delete mockReq.body.id;
        await HomeIcon.deleteHomeIcon(mockReq, mockRes);
        expect(mockRes.invalidParams.calledOnce).to.be.true;
    });

    it('should return serverError on db error', async () => {
        const dbError = new Error('DB error');
        sandbox.stub(HomeIcon, 'count').rejects(dbError);
        await HomeIcon.deleteHomeIcon(mockReq, mockRes);
        expect(mockRes.serverError.calledOnce).to.be.true;
        expect(mockRes.serverError.getCall(0).args[0]).to.equal(dbError);
    });
  });

  describe('setStatusHomeIcon', () => {
    let mockReq;
    beforeEach(() => {
        mockReq = {
            info: { user: { id: 'userId', name: 'testuser', roles: ['admin'] } },
            body: { id: 'existingId', status: false }
        };
    });

    it('should set status of a home icon', async () => {
        sandbox.stub(HomeIcon, 'findOne').resolves({ id: 'existingId', status: true });
        const updatedIcon = [{ id: 'existingId', status: false }];
        sandbox.stub(HomeIcon, 'update').resolves(updatedIcon);

        await HomeIcon.setStatusHomeIcon(mockReq, mockRes);

        expect(mockRes.ok.calledOnce).to.be.true;
        expect(HomeIcon.update.getCall(0).args[1].status).to.be.false;
    });

    it('should return notFound if icon does not exist', async () => {
        sandbox.stub(HomeIcon, 'findOne').resolves(null);
        await HomeIcon.setStatusHomeIcon(mockReq, mockRes);
        expect(mockRes.notFound.calledOnce).to.be.true;
    });

    it('should do nothing if status is already the same', async () => {
        const existingIcon = { id: 'existingId', status: false };
        sandbox.stub(HomeIcon, 'findOne').resolves(existingIcon);
        await HomeIcon.setStatusHomeIcon(mockReq, mockRes);
        expect(mockRes.ok.calledOnce).to.be.true;
        expect(mockRes.ok.getCall(0).args[0]).to.deep.equal({ data: existingIcon });
    });

    it('should return invalidParams if id is missing', async () => {
        delete mockReq.body.id;
        await HomeIcon.setStatusHomeIcon(mockReq, mockRes);
        expect(mockRes.invalidParams.calledOnce).to.be.true;
    });

    it('should return serverError on db error', async () => {
        const dbError = new Error('DB error');
        sandbox.stub(HomeIcon, 'findOne').rejects(dbError);
        await HomeIcon.setStatusHomeIcon(mockReq, mockRes);
        expect(mockRes.serverError.calledOnce).to.be.true;
        expect(mockRes.serverError.getCall(0).args[0]).to.equal(dbError);
    });
  });
  
  describe('searchHomeIcon', () => {
    let mockReq, collectionStub, findResultStub;
    beforeEach(() => {
        findResultStub = {
            skip: sandbox.stub().returnsThis(),
            limit: sandbox.stub().returnsThis(),
            sort: sandbox.stub().returnsThis(),
            toArray: sandbox.stub().resolves([{_id: 'someid', name: 'test icon'}])
        };
        collectionStub = {
            countDocuments: sandbox.stub().resolves(1),
            find: sandbox.stub().returns(findResultStub)
        };
        const db = { collection: sandbox.stub().returns(collectionStub) };
        sandbox.stub(HomeIcon, 'getDatastore').returns({ manager: db });
        mockReq = {
            info: { user: { id: 'userId' }, client: { code: 'agent'} },
            body: { search: 'test', start: 0, number: 10 }
        };
    });

    it('should search for home icons with a search term', async () => {
        await HomeIcon.searchHomeIcon(mockReq, mockRes);
        expect(mockRes.ok.calledOnce).to.be.true;
        const resData = mockRes.ok.getCall(0).args[0];
        expect(resData.total).to.equal(1);
        expect(resData.data[0].name).to.equal('test icon');
        const findQuery = collectionStub.find.getCall(0).args[0];
        expect(findQuery).to.have.property('$or');
        expect(findQuery.$or.length).to.equal(4);
    });

    it('should search for home icons without a search term', async () => {
        mockReq.body.search = '';
        await HomeIcon.searchHomeIcon(mockReq, mockRes);
        expect(collectionStub.find.getCall(0).args[0]).to.deep.equal({ isDeleted: false });
    });

    it('should respect pagination parameters', async () => {
        mockReq.body.start = 10;
        mockReq.body.number = 5;
        await HomeIcon.searchHomeIcon(mockReq, mockRes);
        expect(findResultStub.skip.calledWith(10)).to.be.true;
        expect(findResultStub.limit.calledWith(5)).to.be.true;
    });

    it('should return badRequest if pagination params are invalid', async () => {
        mockReq.body = { start: null };
        await HomeIcon.searchHomeIcon(mockReq, mockRes);
        expect(mockRes.badRequest.calledOnce).to.be.true;
    });

    it('should return serverError on db error', async () => {
        const dbError = new Error('DB error');
        HomeIcon.getDatastore.restore();
        sandbox.stub(HomeIcon, 'getDatastore').throws(dbError);
        await HomeIcon.searchHomeIcon(mockReq, mockRes);
        expect(mockRes.serverError.calledOnce).to.be.true;
    });
  });

  describe('detailsHomeIcon', () => {
    let mockReq;
    beforeEach(() => {
        mockReq = {
            body: { id: 'existingId' }
        };
    });

    it('should get details of a home icon', async () => {
        const iconDetails = { id: 'existingId', name: 'test', status: true, subMenu: [{iconId: 'subicon', priority: 1}] };
        sandbox.stub(HomeIcon, 'findOne').resolves(iconDetails);
        sandbox.stub(Icon, 'find').resolves([{id: 'subicon', name: 'sub icon'}]);
        await HomeIcon.detailsHomeIcon(mockReq, mockRes);
        expect(mockRes.ok.calledOnce).to.be.true;
        const resData = mockRes.ok.getCall(0).args[0].data;
        expect(resData.id).to.equal('existingId');
        expect(resData.status).to.equal(1); // boolean true becomes 1
        expect(resData.subMenu[0].icon.name).to.equal('sub icon');
        expect(resData.subMenu[0].readonly).to.be.true;
    });

    it('should return notFound if icon does not exist', async () => {
        sandbox.stub(HomeIcon, 'findOne').resolves(null);
        await HomeIcon.detailsHomeIcon(mockReq, mockRes);
        expect(mockRes.notFound.calledOnce).to.be.true;
    });

    it('should handle subMenu icons that are not found in Icon model', async () => {
        const iconDetails = { id: 'existingId', name: 'test', status: true, subMenu: [{iconId: 'subicon', priority: 1}] };
        sandbox.stub(HomeIcon, 'findOne').resolves(iconDetails);
        sandbox.stub(Icon, 'find').resolves([]); // No icons found
        await HomeIcon.detailsHomeIcon(mockReq, mockRes);
        const resData = mockRes.ok.getCall(0).args[0].data;
        expect(resData.subMenu[0].icon).to.deep.equal({});
    });

    it('should convert status false to 0', async () => {
        const iconDetails = { id: 'existingId', name: 'test', status: false, subMenu: [] };
        sandbox.stub(HomeIcon, 'findOne').resolves(iconDetails);
        sandbox.stub(Icon, 'find').resolves([]);
        await HomeIcon.detailsHomeIcon(mockReq, mockRes);
        const resData = mockRes.ok.getCall(0).args[0].data;
        expect(resData.status).to.equal(0);
    });

    it('should return serverError on db error', async () => {
        const dbError = new Error('DB error');
        sandbox.stub(HomeIcon, 'findOne').rejects(dbError);
        await HomeIcon.detailsHomeIcon(mockReq, mockRes);
        expect(mockRes.serverError.calledOnce).to.be.true;
    });
  });

  describe('getHomeIcons', () => {
    let mockReq;
    beforeEach(() => {
        mockReq = {
            info: {
                client: { code: 'agent' },
                user: { type: 'normal', offer: 'default' }
            },
            body: {},
            ipSource: '127.0.0.1',
            id: 'reqId'
        };
        sandbox.stub(ServiceConfig, 'find').resolves([]);
    });

    const sampleIcons = [
        { id: '1', isDeleted: false, status: true, client: 'agent', priority: 2, logo: 'logo1.png', subMenu: [], serviceId: 'service1', isCorporate: false },
        { id: '2', isDeleted: false, status: true, client: 'agent', priority: 1, logo: 'logo2.png', subMenu: [], serviceId: 'service2', isCorporate: false },
        { id: '3', isDeleted: false, status: false, client: 'agent', priority: 3, logo: 'logo3.png', subMenu: [], serviceId: 'service3', isCorporate: false },
        { id: '4', isDeleted: false, status: true, client: 'customer', priority: 1, logo: 'logo4.png', subMenu: [], serviceId: 'service4', isCorporate: false },
        { id: '5', isDeleted: false, status: true, client: 'agent', priority: 1, logo: 'logo5.png', subMenu: [], serviceId: 'service5', isCorporate: true },
    ];

    it('should get home icons for an agent, sorted by priority', async () => {
        sandbox.stub(HomeIcon, 'find').resolves(sampleIcons);
        await HomeIcon.getHomeIcons(mockReq, mockRes);
        expect(mockRes.ok.calledOnce).to.be.true;
        const resData = mockRes.ok.getCall(0).args[0].data;
        expect(resData.length).to.equal(2);
        expect(resData[0].id).to.equal('2'); // priority 1
        expect(resData[1].id).to.equal('1'); // priority 2
        expect(log.logFile.calledOnce).to.be.true;
    });

    it('should get home icons for a customer client', async () => {
        mockReq.info.client.code = 'customer';
        sandbox.stub(HomeIcon, 'find').resolves(sampleIcons);
        await HomeIcon.getHomeIcons(mockReq, mockRes);
        const resData = mockRes.ok.getCall(0).args[0].data;
        expect(resData.length).to.equal(1);
        expect(resData[0].id).to.equal('4');
    });

    it('should correctly set serviceState based on ServiceConfig', async () => {
        sandbox.stub(HomeIcon, 'find').resolves(sampleIcons);
        ServiceConfig.find.resolves([{ service: 'service1', serviceState: true }]); // only service1 is active
        await HomeIcon.getHomeIcons(mockReq, mockRes);
        const resData = mockRes.ok.getCall(0).args[0].data;
        const icon1 = resData.find(i => i.id === '1');
        const icon2 = resData.find(i => i.id === '2');
        expect(icon1.serviceState).to.be.true;
        expect(icon2.serviceState).to.be.false;
    });

    it('should get icons for a corporate user', async () => {
        mockReq.info.user.type = 'corporate';
        sandbox.stub(HomeIcon, 'find').resolves(sampleIcons.filter(i => i.isCorporate));
        await HomeIcon.getHomeIcons(mockReq, mockRes);
        const findQuery = HomeIcon.find.getCall(0).args[0];
        expect(findQuery.where.isCorporate).to.be.true;
        const resData = mockRes.ok.getCall(0).args[0].data;
        expect(resData.length).to.equal(1);
        expect(resData[0].id).to.equal('5');
    });

    it('should filter and sort subMenu icons', async () => {
        const iconsWithSubMenu = [{
            ...sampleIcons[0],
            subMenu: [
                { id: 'sub1', status: true, priority: 2, serviceId: 'subService1' },
                { id: 'sub2', status: false, priority: 3, serviceId: 'subService2' },
                { id: 'sub3', status: true, priority: 1, serviceId: 'subService3' },
            ]
        }];
        sandbox.stub(HomeIcon, 'find').resolves(iconsWithSubMenu);
        ServiceConfig.find.resolves([{ service: 'subService3', serviceState: true }]);
        await HomeIcon.getHomeIcons(mockReq, mockRes);
        const resData = mockRes.ok.getCall(0).args[0].data;
        expect(resData[0].subMenu.length).to.equal(2);
        expect(resData[0].subMenu[0].id).to.equal('sub3'); // priority 1
        expect(resData[0].subMenu[1].id).to.equal('sub1'); // priority 2
        expect(resData[0].subMenu.find(sm => sm.id === 'sub3').serviceState).to.be.true;
        expect(resData[0].subMenu.find(sm => sm.id === 'sub1').serviceState).to.be.false;
    });

    it('should return invalidParams for an unknown client type', async () => {
        mockReq.info.client.code = 'unknown';
        sandbox.stub(HomeIcon, 'find').resolves(sampleIcons);
        await HomeIcon.getHomeIcons(mockReq, mockRes);
        expect(mockRes.invalidParams.calledOnce).to.be.true;
    });

    it('should return serverError on db error', async () => {
        const dbError = new Error('DB error');
        sandbox.stub(HomeIcon, 'find').rejects(dbError);
        await HomeIcon.getHomeIcons(mockReq, mockRes);
        expect(mockRes.serverError.calledOnce).to.be.true;
    });
  });

  describe('getVersion', () => {
    let mockReq;
    beforeEach(() => {
      mockReq = {
        headers: {
          'cloudfront-viewer-country': 'VNM'
        },
        body: {
          version: '1.0.0',
          country: 'VNM'
        }
      };
    });

    it('should return refresh: false if version and country match', async () => {
      await HomeIcon.getVersion(mockReq, mockRes);
      expect(mockRes.ok.calledOnce).to.be.true;
      expect(mockRes.ok.getCall(0).args[0]).to.deep.equal({
        refresh: false,
        country: 'VNM',
        version: '1.0.0'
      });
    });

    it('should return refresh: true if version does not match', async () => {
      mockReq.body.version = '0.9.0';
      await HomeIcon.getVersion(mockReq, mockRes);
      expect(mockRes.ok.calledOnce).to.be.true;
      expect(mockRes.ok.getCall(0).args[0]).to.deep.equal({
        refresh: true,
        country: 'VNM',
        version: '1.0.0'
      });
    });

    it('should return refresh: true if country does not match', async () => {
      mockReq.body.country = 'USA';
      await HomeIcon.getVersion(mockReq, mockRes);
      expect(mockRes.ok.calledOnce).to.be.true;
      expect(mockRes.ok.getCall(0).args[0]).to.deep.equal({
        refresh: true,
        country: 'VNM',
        version: '1.0.0'
      });
    });

    it('should return refresh: true if body is empty', async () => {
        mockReq.body = {};
        await HomeIcon.getVersion(mockReq, mockRes);
        expect(mockRes.ok.calledOnce).to.be.true;
        expect(mockRes.ok.getCall(0).args[0]).to.deep.equal({
          refresh: true,
          country: 'VNM',
          version: '1.0.0'
        });
    });

    it('should use default country if header is not present', async () => {
        mockReq.headers = {};
        mockReq.body = {};
        await HomeIcon.getVersion(mockReq, mockRes);
        expect(mockRes.ok.getCall(0).args[0].country).to.equal('VNM');
    });

    it('should return serverError on error', async () => {
        const error = new Error('Config error');
        delete global.Config.data.COUNTRY;
        await HomeIcon.getVersion(mockReq, mockRes);
        expect(mockRes.serverError.calledOnce).to.be.true;
    });
  });
});
