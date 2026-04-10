/**
 * BillerCategory.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  cache: [],
  attributes: {
    name: { type: 'json' },// 
    shortName: { type: 'json', defaultsTo: {} },
    logo: { type: 'string', columnType: 'text' },// 
    group: { type: 'string' },
    country: { type: 'json', columnType: 'longtext', defaultsTo: [] },// country have permistion access
    client: { type: 'string', defaultsTo: 'agent' },

    billerForms: { type: 'json', columnType: 'longtext', defaultsTo: [] },
    isDeleted: { type: 'boolean', defaultsTo: false },
    priority: { type: 'number', defaultsTo: 0 },// 
    status: { type: 'boolean', defaultsTo: true }, // status
    createdBy: { type: 'json' },//{id, name, roles, }
    updatedBy: { type: 'json' },//{id, name, roles, }
    deletedBy: { type: 'json' },//{id, name, roles,}


    version: { type: 'number', defaultsTo: 2 }, //version 2.0 // only create new
    oldId: { type: 'string', allowNull: true }, // id biller old converted
    isCorporate: { type: 'boolean', defaultsTo: false }

  },




  searchBillerCategory: async (req, res) => {
    try {
      let data = req.body;
      if (!(data.start = Number(data.start || 0)) && !(data.number = Number(data.number || constant.NUM_LIST_ITEM)))
        return res.badRequest();
      let { user, client } = req.info;
      let temp = { total: 0, result: [], searchNameByLanguage: {}, arrIdBiller: [], };
      let language = req.headers['accept-language'] || sails.config.i18n.defaultLocale;

      temp.limit = { sort: [['createdAt', 'DESC']] };  // sort
      temp.pipeline = { isDeleted: false }
      if (!data.version) {
        data.version = 0;
        temp.pipeline.version = data.version;
        if (data.search) {
          temp.pipeline['$or'] = [
            { name: { '$regex': data.search, '$options': 'i' } },
            { biller: { '$regex': data.search, '$options': 'i' } },
            { 'createdBy.name': { '$regex': data.search, '$options': 'i' } },
            { 'updatedBy.name': { '$regex': data.search, '$options': 'i' } },
          ]
        }
      } else {
        temp.pipeline.version = data.version;
        if (data.search) {
          temp.pipeline['$or'] = [
            { name: { '$regex': data.search, '$options': 'i' } },
            { biller: { '$regex': data.search, '$options': 'i' } },
            { 'createdBy.name': { '$regex': data.search, '$options': 'i' } },
            { 'updatedBy.name': { '$regex': data.search, '$options': 'i' } },
          ]

          Object.values({ field: `name.${language}` }).map(u => temp.searchNameByLanguage[u] = { '$regex': data.search, '$options': 'i' });
          temp.pipeline['$or'].push(temp.searchNameByLanguage)
        }
      }

      let collection = await BillerCategory.getDatastore().manager.collection(BillerCategory.tableName);

      temp.limit.skip = data.start, temp.limit.limit = data.number;
      temp.total = await collection.countDocuments(Object.assign({}, temp.pipeline));
      temp.result = await collection.find(temp.pipeline, temp.limit).toArray();

      for (let item of temp.result) {
        item.id = item._id.toString(); delete item._id;
        temp.arrIdBiller.push(item.biller)
      }
      temp.biller = await Biller.find({ where: { id: temp.arrIdBiller } })
      for (let item of temp.result) {
        item.biller = temp.biller.find(b => b.id == item.biller) || {}
      }
      return res.ok({ data: temp.result, total: temp.total, host: !data.start ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value : '' })
    } catch (err) {
      return res.serverError({ message: err.message })
    }
  },




  createBillerCategory: async (req, res) => {

    try {

      let field = await validateForm(req, res)
      if (!field || field.err != 200) return res.json();
      let data = field.data;
      let client = req.info;
      let temp = {}

      temp.dataCreate = {
        name: data.name,
        shortName: data.shortName || data.name || '',
        logo: data.logo || '',
        group: data.group || '',
        country: data.country,

        billerForms: data.billerForms || [],
        priority: data.priority || 0,
        status: data.status || false,
        client: data.client,
        createdBy: { id: client.user.id, name: client.user.name, roles: client.user.roles },
        isCorporate: data.isCorporate || false
      }

      temp.rowCreated = await BillerCategory.create(temp.dataCreate)


      log.logFile('officer', 'createBillerCategory', 'SUCCESS', {
        "reqId": req.id,
        "type": "admin",
        "category": "operation",
        "action": 'createBillerCategory',
        "date": new Date().toISOString(),
        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
        "feature": "audit",
        "message": "officer createBillerCategory",
        "input": {
          "headers": {
            'clientip': req.headers.clientip,
            'ipSource': req.ipSource,
            'accept-language': req.headers['accept-language'],
            'content-length': req.headers['content-length'],
            'country': req.headers['cloudfront-viewer-country'] || undefined,
            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
          },
          "body": { ...req.body, }
        },
        "output": {
          'statusCode': 200,
          'data': { ...temp.rowCreated }
        }
      });

      return res.ok({ data: temp.rowCreated || {} });
    } catch (err) {
      return res.serverError({ message: err.message });
    }

  },


  detailsBillerCategory: async (req, res) => {
    let data = req.body;

    try {
      if (!data.id)
        return res.invalidParams();

      let billerCategory = await BillerCategory.findOne({ id: data.id })
      if (!billerCategory)
        return res.notFound();
      if (billerCategory.logo) {
        billerCategory.logo = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + billerCategory.logo;
      }
      billerCategory.country = billerCategory.country || []
      let arrBillerFormId = []
      billerCategory.status = billerCategory.status ? 1 : 0;
      for (let item of billerCategory.billerForms) {
        arrBillerFormId.push(item.billerFormId);
      }
      let bForm = await BillerForm.find({ where: { id: arrBillerFormId, status: true, isDeleted: false }, select: ['id', 'name', 'shortName', 'logo', 'client', 'type'] });
      for (let item of billerCategory.billerForms) {
        item.id = item.billerFormId;
        item.priorityOld = item.priority;
        item.country = item.country || []
        item.biller = bForm.find(b => b.id == item.billerFormId) || '';
        if (item.biller) {
          item.name = item.biller.name;
          item.shortName = item.biller.shortName;
        }
        item.priority = item.priority || 1;
        item.readonly = true
      }
      return res.ok({ data: billerCategory || {} });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },


  updateBillerCategory: async (req, res) => {

    try {

      let field = await validateForm(req, res, 'update')
      if (!field || field.err != 200) return res.json();
      let data = field.data;
      let client = req.info;
      let temp = {};

      temp.dataUpdate = {
        name: data.name,
        shortName: data.shortName || data.name || '',
        logo: data.logo || '',
        group: data.group || '',
        country: data.country,

        billerForms: data.billerForms || [],
        priority: data.priority || 0,
        status: data.status,
        client: data.client,
        updatedBy: { id: client.user.id, name: client.user.name, roles: client.user.roles },
        isCorporate: data.isCorporate || false
      }
      temp.rowUpdated = await BillerCategory.updateOne({ id: data.id }, temp.dataUpdate)


      log.logFile('officer', 'updateBillerCategory', 'SUCCESS', {
        "reqId": req.id,
        "type": "admin",
        "category": "operation",
        "action": 'Update Biller Category',
        "date": new Date().toISOString(),
        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
        "feature": "audit",
        "message": "officer updateBillerCategory",
        "input": {
          "headers": {
            'clientip': req.headers.clientip,
            'ipSource': req.ipSource,
            'accept-language': req.headers['accept-language'],
            'content-length': req.headers['content-length'],
            'country': req.headers['cloudfront-viewer-country'] || undefined,
            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
          },
          "body": { ...req.body, }
        },
        "output": {
          'statusCode': 200,
          'data': { ...temp.rowUpdated }
        }
      });

      return res.ok({ data: temp.rowUpdated });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },
  deleteBillerCategory: async (req, res) => {
    let data = req.body;
    let temp = { user: req.info.user }
    try {
      if (!data.id)
        return res.invalidParams()
      temp.dataDel = { isDeleted: true, deletedBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles } }
      temp.exBillFormOld = await BillerCategory.count({ id: data.id });
      if (!temp.exBillFormOld)
        return res.notFound({ message: 'Biller not found' });
      temp.rowDeleted = await BillerCategory.updateOne({ id: data.id }, temp.dataDel)

      log.logFile('officer', 'deleteBillerCategory', 'SUCCESS', {
        "reqId": req.id,
        "type": "admin",
        "category": "operation",
        "action": 'Delete Biller Category',
        "date": new Date().toISOString(),
        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
        "feature": "audit",
        "message": "officer deleteBillerCategory",
        "input": {
          "headers": {
            'clientip': req.headers.clientip,
            'ipSource': req.ipSource,
            'accept-language': req.headers['accept-language'],
            'content-length': req.headers['content-length'],
            'country': req.headers['cloudfront-viewer-country'] || undefined,
            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
          },
          "body": { ...req.body, }
        },
        "output": {
          'statusCode': 200,
          'data': { ...temp.rowDeleted }
        }
      });

      return res.ok({ data: temp.rowDeleted });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },
  setStatusBillerCategory: async (req, res) => {
    let data = req.body;
    let temp = { user: req.info.user }
    try {
      if (!data.id)
        return res.invalidParams()
      temp.dataUpdate = { status: data.status || 0, updatedBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles } }

      temp.exNameFormBill = await BillerCategory.count({ id: data.id, isDeleted: false });
      if (!temp.exNameFormBill)
        return res.notFound({ message: 'Biller not found' });

      temp.billerUpdated = await BillerCategory.updateOne({ id: data.id }, temp.dataUpdate)



      log.logFile('officer', 'setStatusBillerCategory', 'SUCCESS', {
        "reqId": req.id,
        "type": "admin",
        "category": "operation",
        "action": 'setStatusBillerCategory',
        "date": new Date().toISOString(),
        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
        "feature": "audit",
        "message": "officer setStatusBillerCategory",
        "input": {
          "headers": {
            'clientip': req.headers.clientip,
            'ipSource': req.ipSource,
            'accept-language': req.headers['accept-language'],
            'content-length': req.headers['content-length'],
            'country': req.headers['cloudfront-viewer-country'] || undefined,
            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
          },
          "body": { ...req.body, }
        },
        "output": {
          'statusCode': 200,
          'data': {}
        }
      });

      return res.ok({ data: temp.billerUpdated });

    } catch (err) {
      log.logFile('BillerCategoryController', ' setStatusBillerCategory', err.message);
      return res.serverError({ message: err.message });
    }
  },
  getBillerCategories: async (req, res) => {
    try {
      let temp = { billerCategories: [], billerCategoryQuery: { isDeleted: false, client: req.info.client.code, status: true, isCorporate: false } }
      // let country = req.headers['cloudfront-viewer-country'] || Config.data.COUNTRY.subConfigs.COUNTRY_DEFAULT.value;
      let language = req.headers['accept-language'] || sails.config.i18n.defaultLocale;
      let data = req.body;

      if (req.info.user.type && req.info.user.type == 'corporate') temp.billerCategoryQuery.isCorporate = true
      temp.dataOrigin = await BillerCategory.find({ where: temp.billerCategoryQuery, select: ['id', 'name', 'logo', 'group', 'client', 'shortName', 'billerForms', 'priority', 'status', 'isDeleted', 'country', 'version'] })
      if (req.info.client && req.info.client.code == constant.CLIENT.AGENT) {

        temp.billerCategories = temp.dataOrigin.filter(b => b.isDeleted == false && b.status && b.client == constant.CLIENT.AGENT && (data.group ? b.group == data.group : !b.group)).sort((a, b) => { return a.priority - b.priority }).map(function (item) {
          item.logo = item.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.logo : '';
          item.billerForms = item.billerForms.filter(f => f.status).sort((a, b) => { return a.priority - b.priority })
          for (let bf of item.billerForms) {
            bf.logo = bf.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + bf.logo : '';
            delete bf.priority; delete bf.client; delete bf.status; delete bf.country;
            if (item.version) {
              bf.name = bf.name[language];
              bf.shortName = bf.shortName[language];
            }
          }

          let output = {}
          if (!item.version) {
            output = { id: item.id, name: item.name, logo: item.logo, icon: item.logo, billerForms: item.billerForms, shortName: item.shortName };
          } else {
            output = { id: item.id, name: item.name[language], logo: item.logo, icon: item.logo, billerForms: item.billerForms, shortName: item.shortName[language] };
          }
          return output;

        })

      } else if (req.info.client && req.info.client.code == constant.CLIENT.CUSTOMER) {
        temp.billerCategories = temp.dataOrigin.filter(b => b.isDeleted == false && b.status && b.client == constant.CLIENT.CUSTOMER && (data.group ? b.group == data.group : !b.group)).sort((a, b) => { return a.priority - b.priority }).map(function (item) {
          item.logo = item.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.logo : '';
          item.billerForms = item.billerForms.filter(f => f.status).sort((a, b) => { return a.priority - b.priority })
          for (let bf of item.billerForms) {
            bf.logo = bf.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + bf.logo : '';
            delete bf.priority; delete bf.client; delete bf.status; delete bf.country;
            if (item.version) {
              bf.name = bf.name[language];
              bf.shortName = bf.shortName[language];
            }
          }
          let output = {}
          if (!item.version) {
            output = { id: item.id, name: item.name, logo: item.logo, icon: item.logo, billerForms: item.billerForms, shortName: item.shortName };
          } else {
            output = { id: item.id, name: item.name[language], logo: item.logo, icon: item.logo, billerForms: item.billerForms, shortName: item.shortName[language] };
          }
          return output;
        })

      } else {
        return res.invalidParams()
      }
      temp.billerCategories = temp.billerCategories.filter(b => b.billerForms.length)

      log.logFile(req.info.client?.code, 'getBillerCategories', 'SUCCESS', {
        "reqId": req.id,
        "type": req.info.client?.code,
        "category": "billerCategory",
        "action": 'Get biller categories',
        "date": new Date().toISOString(),
        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
        "feature": "audit",
        "message": `${req.info.client?.code}: Get biller categories`,
        "input": {
          "headers": common.getHeadersLog(req),
          "body": { ...req.body }
        },
        "output": {
          'statusCode': 200,
          'data': {}
        }
      });



      return res.ok({ data: temp.billerCategories })
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },
  getBillerChannels: async (req, res) => {
    try {
      const DATA_MAPPING = Config.data.VERSION_ICON_HOME.subConfigs?.DATA_MAPPING_BILLER_CHANNELS?.value || {};
      const LINK_S3 = Config.data.AMAZONE_S3.subConfigs?.LINK_STATIC?.value || "";
      let result = await restApi.request(Config.data.BRIDGE.subConfigs?.GET_BILLER_CHANNELS?.value);
      if (!result || result.err !== 0) {
        return res.error({ message: result.errorMsg });
      }
      let listChannels = result.data || [];
      for (let channel of listChannels) {
        channel?.services.sort((a, b) => a.sort - b.sort);
        let data = DATA_MAPPING?.providers?.[channel.code] || {};
        for (let service of channel.services) {
          service.meta = {
            billerFormId: (data.services && data.services[service.key]) ? data.services[service.key].billerFormId : ""
          };
          service.icon = (data.services && data.services[service.key]) ? LINK_S3 + data.services[service.key].icon : "";
        }
      }
      return res.ok({ data: listChannels });
    } catch (error) {
      return res.serverError();
    }
  }
};

async function validateForm(req, res, type) {
  try {
    let temp = {}, requiredFields = [], client = req.info;
    let data = req.body;
    let language = req.headers['accept-language'] || sails.config.i18n.defaultLocale;
    temp.language = Object.values(Language.cache).map(u => Object.assign({}, u)).sort((a, b) => b.isDefault - a.isDefault);
    temp.langDefault = temp.language.find(u => u.isDefault == true)

    if (!data.billerForms || !data.billerForms.length || !data.client)
      return res.invalidParams();
    if (type == 'update' && data.version == 0) {

      if (!data.name) return res.dataInvalid('BillerCategory.Please enter name biller category');
      if (!data.shortName) return res.dataInvalid('BillerCategory.Please enter name biller category');
      if (!data.billerForms || !data.billerForms.length) return res.dataInvalid('BillerCategory.Please enter name biller category');

      data.country = []
      for (let item of data.listCountry) {
        item.checked ? data.country.push(item.code) : ''
      }

      data.billerForms = data.billerForms.map(function (item) {
        if (!item.id) return res.dataInvalid('BillerCategory.Please add biller form to list');
        if (!item.name) return res.dataInvalid('BillerCategory.Please enter name biller form in list');
        item.shortName = item.shortName || item.name.trim()
        item.country = []

        
        if (item.priority == null || item.priority == undefined)
          return res.dataInvalid('BillerCategory.Please enter priority in list');
        temp.fDuplicate = data.billerForms.filter(i => (i.biller ? i.biller.id : '') == item.id)
        if (temp.fDuplicate.length > 1) return res.dataInvalid('BillerCategory.Billerform duplicate in list');

        return { billerFormId: item.id, name: item.name.trim(), shortName: item.shortName || item.name, priority: item.priority || 0, logo: item.logo || '', client: item.client, type: item.type || 'static', form: item.form || '', status: item.status || false, country: item.country, }
      })


      temp.opfEx = {
        where: { or: [{ name: data.name, id: { '!=': data.id } }, { id: data.id }], isDeleted: false },
        skip: 0, limit: 2
      }
      temp.exists = await BillerCategory.find(temp.opfEx);
      if ((!temp.exists || !temp.exists.length) || (temp.exists && temp.exists.length == 1 && temp.exists[0].id != data.id))
        return res.notFound();
      if (temp.exists && temp.exists.length > 1)
        return res.invalidParams({ message: 'Biller form name existed' });

    } else {
      for (let lang of temp.language) {
        data.name = data.name || {};
        data.shortName = data.shortName || {};
        requiredFields.push(
          { 'field': data.name[lang.code], dataType: 'string', regex: '', minLength: '', maxLength: '', message: "BILLER_FORM.BILLER_NAME_INVALID", dataTranslate: '' },
          { 'field': data.shortName[lang.code], dataType: 'string', regex: '', minLength: '', maxLength: '', message: "BILLER_FORM.BILLER_SHORT_INVALID", dataTranslate: '' },
        );
        if (lang.isDefault)
          requiredFields.push({ 'field': data.client, dataType: 'string', regex: '', minLength: '', maxLength: '', message: "BILLER_FORM.BILLER_NAME_INVALID", dataTranslate: '' });


        for (let i = 0; i < data.billerForms.length; i++) {
          temp.item = Object.assign({}, data.billerForms[i])
          if (lang.isDefault) {
            temp.item.name = temp.item.name || {};
            temp.item.shortName = temp.item.shortName || temp.item.name || {};
            temp.item.country = [];
           
            requiredFields.push(
              { 'field': temp.item.id, dataType: 'string', regex: '', minLength: '', maxLength: '', message: "BILLER_FORM.FIELD_LIST_FIELD_NAME_INVALID", dataTranslate: '' },
              { 'field': temp.item.priority, dataType: 'number', regex: '', minLength: '', maxLength: '', message: "BILLER_FORM.FIELD_LIST_VALUE_INVALID", dataTranslate: '' },
            );
            temp.fDuplicate = data.billerForms.filter(i => (i.biller ? i.biller.id : '') == temp.item.id)
            if (temp.fDuplicate.length > 1) return res.dataInvalid('BillerCategory.Billerform duplicate in list');
          }

          requiredFields.push(
            { 'field': temp.item.name[lang.code], dataType: 'string', regex: '', minLength: '', maxLength: '', message: "BILLER_FORM.FIELD_LIST_LABEL_INVALID", dataTranslate: '' },
            { 'field': temp.item.shortName[lang.code], dataType: 'string', regex: '', minLength: '', maxLength: '', message: "BILLER_FORM.FIELD_LIST_PLACEHOLDER_INVALID", dataTranslate: '' },
          );
          data.billerForms[i] = Object.assign({}, temp.item)
        }

      }
      data.country = [];

      data.billerForms = data.billerForms.map(function (item) {
        return { billerFormId: item.id, name: item.name, shortName: item.shortName || item.name, priority: item.priority || 0, logo: item.logo || '', client: item.client, type: item.type || 'static', form: item.form || '', status: item.status || false, }
      })

      if (type && type == "update") {

        temp.opfEx = { where: { or: [{ id: data.id }], isDeleted: false }, skip: 0, limit: 2 }
        temp.searchByName = { id: { '!=': data.id } };
        Object.values({ field: `name.${temp.langDefault.code}` }).map(u => temp.searchByName[u] = data.name[temp.langDefault.code]);
        temp.opfEx.where.or.push(temp.searchByName);
        temp.exists = await BillerCategory.find(temp.opfEx).meta({ enableExperimentalDeepTargets: true });

        if ((!temp.exists || !temp.exists.length) || (temp.exists && temp.exists.length == 1 && temp.exists[0].id != data.id))
          return res.notFound();
        if (temp.exists && temp.exists.length > 1)
          return res.invalidParams({ message: 'Biller form name existed' });
      } else {
        temp.opfEx = { where: {}, skip: 0, limit: 1 }
        Object.values({ field: `name.${temp.langDefault.code}` }).map(u => temp.opfEx.where[u] = data.name[temp.langDefault.code]);
        temp.fEx = await BillerCategory.find(temp.opfEx).meta({ enableExperimentalDeepTargets: true });
        if (temp.fEx && temp.fEx.length)
          return res.invalidParams({ message: 'Biller form name existed' })
      }

    }


    return common.done({ data: data });

  } catch (error) {
    return res.serverError(error)
  }

}

