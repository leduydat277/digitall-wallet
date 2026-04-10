/**
 * HomeIcon.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const moment = require('moment')

module.exports = {
  cache: [],
  TYPE: {
    STATIC: 'static',
    DYNAMIC: 'dynamic'
  },
  attributes: {
    nameDefault: { type: 'string' },//  
    name: { type: 'json', columnType: 'text' },//    
    shortName: { type: 'json', columnType: 'text' },
    client: { type: 'string', defaultsTo: 'agent' },
    icon: { type: 'string' },// iconId
    logo: { type: 'string', columnType: 'text' },// 

    status: { type: 'boolean', defaultsTo: true }, // status

    form: { type: 'string' },
    data: { type: 'json', columnType: 'longtext' },
    lever: { type: 'string' },
    serviceId: { type: 'string' },
    type: { type: 'string' }, // Static/dynamic

    subMenu: { type: 'json', columnType: 'longtext', defaultsTo: [] },
    fetchFieldForm: { type: 'json', columnType: 'longtext' },
    priority: { type: 'number', defaultsTo: 0 },//   
    country: { type: 'json', columnType: 'longtext', defaultsTo: [] },// country have permistion access
    message: { type: 'json', columnType: 'text' },// message when service not allow, {[language]:{block, warning, none}}

    isDeleted: { type: 'boolean', defaultsTo: false },
    createdBy: { type: 'json' },//{id, name, roles, }
    updatedBy: { type: 'json' },//{id, name, roles, }
    deletedBy: { type: 'json' },//{id, name, roles,}
    isCorporate: { type: 'boolean', defaultsTo: false },


    condition: { type: 'string', defaultsTo: 'none', isIn: ['block', 'warning', 'none'] },
    startTime: { type: 'ref', columnType: 'datetime' },
    endTime: { type: 'ref', columnType: 'datetime' },
  },

  bootstrap: () => {

  },


  searchHomeIcon: async (req, res) => {
    try {
      let { search, start, number } = req.body;
      start = start || 0;
      number = number || constant.NUM_LIST_ITEM;
      let { user, client } = req.info;
      let temp = { arrIdBiller: [] }
      if (start == null && !number) {
        return res.badRequest()
      }
      let db = HomeIcon.getDatastore().manager;
      let collection = db.collection(HomeIcon.tableName);

      let options = { isDeleted: false }
      if (search) {
        options.$or = [
          { name: { '$regex': new RegExp(search, 'i') } },
          { nameDefault: { '$regex': new RegExp(search, 'i') } },
          { ['createdBy.name']: { '$regex': new RegExp(search, 'i') } },
          { ['updatedBy.name']: { '$regex': new RegExp(search, 'i') } },
        ]
      }
      let total = await collection.countDocuments(options)
      let rs = await collection.find(options).skip(start).limit(number).sort({ _id: -1 }).toArray()
      for (let item of rs) {
        item.id = item._id.toString()
        delete item._id
      }
      
      return res.ok({ data: rs, total: total })
    } catch (err) {
      return res.serverError(err)
    }
  },




  createHomeIcon: async (req, res) => {
    let data = req.body;
    data.condition = data.condition || 'none'
    let temp = { user: req.info.user }
    try {
      let field = await validateForm(req, res, data)
      if (!field || field != true) return res.json();
      temp.exFormBill = await HomeIcon.count({ nameDefault: data.nameDefault, isDeleted: false });
      if (temp.exFormBill)
        return res.dataExists('Home icon existed')

      temp.dataCreate = {
        nameDefault: data.nameDefault,
        name: data.name,
        shortName: data.shortName || data.name,
        logo: data.logo || '',
        client: data.client || '',
        icon: data.icon || '',
        status: data.status || false,
        form: data.form || '',
        data: data.data || '',
        lever: data.lever || 0,
        serviceId: data.serviceId || '',
        type: data.type || '',
        subMenu: data.subMenu || [],
        message: data.message || '',
        fetchFieldForm: data.fetchFieldForm || '',
        priority: data.priority || 0,
        createdBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles },
        isCorporate: data.isCorporate || false,
        condition: data.condition || 'none',
        startTime: data.startTime ? new Date(data.startTime) : null,
        endTime: data.endTime ? new Date(data.endTime) : null
      }
    
      temp.rowCreated = await HomeIcon.create(temp.dataCreate)

      return res.ok({ data: temp.rowCreated || {} });

    } catch (err) {
      return res.serverError(err);
    }
  },


  detailsHomeIcon: async (req, res) => {
    let data = req.body;

    try {
      if (!data.id)
        return res.invalidParams();
      let homeIcon = await HomeIcon.findOne({ where: { id: data.id } })
      if (!homeIcon) return res.notFound();
      let icons = []
      homeIcon.status = homeIcon.status ? 1 : 0;
      for (let item of homeIcon.subMenu) {
        icons.push(item.iconId);
      }
      icons = await Icon.find({ where: { id: icons, status: true, isDeleted: false } });
      for (let item of homeIcon.subMenu) {
        item.id = item.iconId;
        item.priorityOld = item.priority;
        item.icon = icons.find(b => b.id == item.iconId) || {};
        item.readonly = true
      }
      return res.ok({ data: homeIcon || {} });
    } catch (err) {
      return res.serverError(err);
    }
  },


  updateHomeIcon: async (req, res) => {
    let data = req.body;
    data.condition = data.condition || 'none'
    let temp = { user: req.info.user }
    try {
      let field = await validateForm(req, res, data, 'update')
      if (!field || field != true) return res.json();
      temp.checkExistsName = {
        where: {
          isDeleted: false,
          or: [{ nameDefault: data.nameDefault, id: { '!=': data.id } }, { id: data.id }]
        }, select: ['id'], skip: 0, limit: 2
      }
      let dataOld = await HomeIcon.find(temp.checkExistsName);
      if (!dataOld || !dataOld.length || (dataOld && dataOld.length == 1 && dataOld[0].id != data.id))
        return res.notFound()
      if (dataOld && dataOld.length > 1)
        return res.dataExists("HomeIcon already exists");

      temp.dataUpdate = {
        nameDefault: data.nameDefault,
        name: data.name,
        shortName: data.shortName || data.name,
        logo: data.logo || '',
        client: data.client || '',
        icon: data.icon || '',
        status: data.status || false,
        form: data.form || '',
        data: data.data || '',
        lever: data.lever || 0,

        serviceId: data.serviceId || '',
        type: data.type || '',
        subMenu: data.subMenu || [],
        message: data.message || '',
        fetchFieldForm: data.fetchFieldForm || '',
        priority: data.priority || 0,
        country: data.country || [],
        updatedBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles },
        isCorporate: data.isCorporate || false,
        condition: data.condition,
        startTime: data.startTime ? new Date(data.startTime) : null,
        endTime: data.endTime ? new Date(data.endTime) : null
      }
      temp.rowUpdated = await HomeIcon.update({ id: data.id }, temp.dataUpdate)
      if (temp.rowUpdated && temp.rowUpdated.length) {
      
        return res.ok({ data: temp.rowUpdated });
      } else {
        return res.notFound();
      }

    } catch (err) {

      return res.serverError(err);
    }
  },
  deleteHomeIcon: async (req, res) => {
    let data = req.body;
    let temp = { user: req.info.user }
    try {
      if (!data.id)
        return res.invalidParams()
      temp.dataDel = { isDeleted: true, deletedBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles } }
      temp.exBillFormOld = await HomeIcon.count({ id: data.id });
      if (!temp.exBillFormOld)
        return res.notFound({ message: 'Biller not found' });
      temp.rowDeleted = await HomeIcon.update({ id: data.id }, temp.dataDel)
      if (temp.rowDeleted && temp.rowDeleted.length) {
       
        return res.ok({ data: temp.rowDeleted });
      } else {
        return res.notFound({ message: 'Biller not found' });
      }
    } catch (err) {
      return res.serverError(err);
    }
  },
  setStatusHomeIcon: async (req, res) => {
    let data = req.body;
    let temp = { user: req.info.user }
    try {
      if (!data.id)
        return res.invalidParams()

      let options = { where: { isDeleted: false, id: data.id }, select: ['id', 'status'] }
      let dataExists = await HomeIcon.findOne(options);
      if (!dataExists)
        return res.notFound();
      if (dataExists && dataExists.status == data.status)
        return res.ok({ data: dataExists })

      temp.dataUpdate = { status: data.status || 0, updatedBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles } }
      let rowUpdated = await HomeIcon.update({ where: { id: data.id } }, { status: data.status, updatedBy: req.info.user.id });
      rowUpdated = rowUpdated[0]
      if (rowUpdated) {

        return res.ok({ data: rowUpdated });
      } else {
        return res.notFound({ message: 'HomeIcon.Icon not found' });
      }
    } catch (err) {

      return res.serverError(err);
    }
  },

  getHomeIcons: async (req, res) => {
    try {
      let temp = { homeIcon: [], service: [], homeIconQuery: { where: { isDeleted: false, client: req.info.client.code, status: true, isCorporate: false } } }
      let { client, user } = req.info

      if (user.type && user.type == 'corporate') temp.homeIconQuery.where.isCorporate = true
      temp.dataOrigin = await HomeIcon.find(temp.homeIconQuery);

      if (req.info.client && req.info.client.code == constant.CLIENT.AGENT) {

        temp.homeIcon = temp.dataOrigin.filter(b => b.isDeleted == false && b.status == 1 && b.client == constant.CLIENT.AGENT).sort((a, b) => { return a.priority - b.priority }).map(function (item) {
          if (item.serviceId) temp.service.push(item.serviceId)
          item.logo = item.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.logo : '';
          item.subMenu = item.subMenu.filter(f => f.status == true).sort((a, b) => { return a.priority - b.priority })
          for (let bf of item.subMenu) {
            if (bf.serviceId) temp.service.push(bf.serviceId)
            bf.logo = bf.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + bf.logo : '';
            bf.serviceState = true;
            delete bf.priority; delete bf.client; delete bf.status; delete bf.country;
          }
          return { serviceState: true, id: item.id, name: item.name, shortName: item.shortName, logo: item.logo, form: item.form, data: item.data, lever: item.lever, serviceId: item.serviceId, type: item.type, subMenu: item.subMenu, fetchFieldForm: item.fetchFieldForm, message: item.message, condition: item.condition, startTime: item.startTime, endTime: item.endTime }
        })

      } else if (req.info.client && req.info.client.code == constant.CLIENT.CUSTOMER) {

        temp.homeIcon = temp.dataOrigin.filter(b => b.isDeleted == false && b.status == 1 && b.client == constant.CLIENT.CUSTOMER).sort((a, b) => { return a.priority - b.priority }).map(function (item) {
          if (item.serviceId) temp.service.push(item.serviceId)

          item.logo = item.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.logo : '';
          item.subMenu = item.subMenu.filter(f => f.status == true).sort((a, b) => { return a.priority - b.priority })
          for (let bf of item.subMenu) {
            if (bf.serviceId) temp.service.push(bf.serviceId)

            bf.logo = bf.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + bf.logo : '';
            bf.serviceState = true;
            delete bf.priority; delete bf.client; delete bf.status; delete bf.country;
          }
          return { serviceState: true, id: item.id, name: item.name, shortName: item.shortName, logo: item.logo, form: item.form, data: item.data, lever: item.lever, serviceId: item.serviceId, type: item.type, subMenu: item.subMenu, fetchFieldForm: item.fetchFieldForm, message: item.message, condition: item.condition, startTime: item.startTime, endTime: item.endTime }
        })

      } else {
        return res.invalidParams()
      }


      //map service again

      if (temp.service && temp.service.length) {
        let serviceConfig = await ServiceConfig.find({ where: { offer: user.offer, service: temp.service, serviceState: 1 }, select: ['id', 'offer', 'service', 'serviceState'] });
        for (let item of temp.homeIcon) {
          if (item.serviceId && !serviceConfig.find(s => s.service == item.serviceId && s.serviceState == true))
            item.serviceState = false;
          else item.serviceState = true;//

          for (let icon of item.subMenu) {
            if (icon.serviceId && !serviceConfig.find(s => s.service == icon.serviceId && s.serviceState == true))
              icon.serviceState = false;
            else
              icon.serviceState = true;//

          }
        }
      }

      log.logFile(req.info.client?.code, 'getHomeIcons', 'SUCCESS', {
        "reqId": req.id,
        "type": req.info.client?.code,
        "category": "operation",
        "action": 'Get list home icon',
        "date": new Date().toISOString(),
        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
        "feature": "audit",
        "message": `${req.info.client?.code}: Get list home icon`,
        "input": {
          "headers": common.getHeadersLog(req),
          "body": { ...req.body }
        },
        "output": {
          'statusCode': 200,
          'data': { ...temp.homeIcon }
        }
      });



      return res.ok({ data: temp.homeIcon })
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },



  getVersion: async (req, res) => {
    try {

      let country = req.headers['cloudfront-viewer-country'] || Config.data.COUNTRY.subConfigs.COUNTRY_DEFAULT.value
      let data = req.body
      if (!data.version || data.version != Config.data.VERSION_ICON_HOME.subConfigs.NEW_VERTION.value || (data.country && data.country != country))
        data = { refresh: true, }
      else
        data = { refresh: false }
      data.country = req.headers['cloudfront-viewer-country'] || Config.data.COUNTRY.subConfigs.COUNTRY_DEFAULT.value
      data.version = Config.data.VERSION_ICON_HOME.subConfigs.NEW_VERTION.value

      return res.ok(data)
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },
};




async function validateForm(req, res, data, type) {
  try {
    let temp = {}
    temp.language = await Language.find()

    if (!data.client || ['customer', 'agent', 'merchant', 'corporate'].indexOf(data.client) == -1) return res.dataInvalid('Client is invalid.');
    if (!data.type) return res.dataInvalid('HomeIcon.Please enter name icon');

    if (data.condition !== 'none') {
      if (!data.startTime || !moment(data.startTime).isValid()) return res.dataInvalid("Start time invalid");
      if (!data.endTime || !moment(data.endTime).isValid()) return res.dataInvalid("End time invalid");
      if (moment(data.startTime) <= moment()) return res.dataInvalid("Start time cannot be is in the past");
      if (moment(data.endTime).diff(moment(data.startTime), 'millisecond') <= 0) return res.dataInvalid("End time cannot less than start time");
    }

    for (let lang of temp.language) {

      if (!data.name[lang.code]) return res.dataInvalid('HomeIcon.Please enter name icon ' + lang.name);
      if (!data.shortName[lang.code]) return res.dataInvalid('HomeIcon.Please enter name icon ' + lang.name);
      if (!data.message[lang.code] || !data.message[lang.code].none) return res.dataInvalid('HomeIcon.Please enter message ' + lang.name);

      if (data.condition === 'block' && !data.message[lang.code].block) return res.dataInvalid('Invalid blocking message ' + lang.name);
      if (data.condition === 'waring' && !data.message[lang.code].waring) return res.dataInvalid('Invalid waring message ' + lang.name);

      data.name[lang.code] = data.name[lang.code].trim(); data.shortName[lang.code] = data.shortName[lang.code].trim();
      if (lang.isDefault) {
        data.nameDefault = data.name[lang.code].trim()
        if (data.icon && data.icon.id) data.icon = data.icon.id;
       
        data.lever = data.lever || 0
        try {
          if (data.type == HomeIcon.TYPE.STATIC) {
            if (!data.form) return res.dataInvalid('HomeIcon.Please add form');
            if (data.lever)
              if (!data.subMenu || !data.subMenu.length)
                return res.dataInvalid('HomeIcon.Please add icon');
          } else {
            if (!data.fetchFieldForm) return res.dataInvalid('HomeIcon.Please add fetch data');
          }
          data.fetchFieldForm = data.fetchFieldForm ? JSON.parse(data.fetchFieldForm) : "";
          data.data = data.data ? JSON.parse(data.data) : "";
          if (data.data && !_.isObject(data.data))
            return res.dataInvalid('HomeIcon.Data invalid');;
          if (data.fetchFieldForm && !_.isObject(data.fetchFieldForm))
            return res.dataInvalid('HomeIcon.Data invalid');;
        } catch (err) {
          return res.dataInvalid('HomeIcon.Data invalid');;
        }
      }
      for (let item of data.subMenu) {
        if (lang.isDefault)
          if (!item.icon || !item.icon.id) return res.dataInvalid('HomeIcon.Please add icon to list');

        if (!item.name[lang.code]) return res.dataInvalid('HomeIcon.Please enter name icon in list ' + lang.name);
        if (!item.shortName[lang.code]) return res.dataInvalid('HomeIcon.Please enter short name icon in list ' + lang.name);

        if (lang.isDefault) {
          if (!item.client) return res.dataInvalid('HomeIcon.Please enter client icon in list');
          
          if (item.priority == null || item.priority == undefined)
            return res.dataInvalid('HomeIcon.Please enter priority in list');
        }
        if (!item.message[lang.code] || !item.message[lang.code].none) return res.dataInvalid('HomeIcon.Please enter message icon in list ' + lang.name);
        if (item.condition === 'block' && !item.message[lang.code].block) return res.dataInvalid('Invalid blocking message ' + lang.name);
        if (item.condition === 'waring' && !item.message[lang.code].waring) return res.dataInvalid('Invalid waring message ' + lang.name);

        if (lang.isDefault) {
          temp.fDuplicate = data.subMenu.filter(i => (i.icon ? i.icon.id : '') == item.id)
          if (temp.fDuplicate.length > 1) return res.dataInvalid('HomeIcon.Icon duplicate in list');
        }
      }
    }

    data.subMenu = data.subMenu.map(function (item) {
      return { iconId: item.id, name: item.name, shortName: item.shortName || item.name, status: item.status || false, logo: item.logo || '', type: item.type || HomeIcon.TYPE.STATIC, form: item.form || '', client: item.client, priority: item.priority || 0, country: item.country, fetchFieldForm: item.fetchFieldForm || '', data: item.data || '', priority: item.priority, serviceId: item.serviceId, message: item.message, startTime: item.startTime ? new Date(item.startTime) : null, endTime: item.endTime ? new Date(item.endTime) : null, condition: item.condition }
    })
    if (type && type == "update") {
      if (!data.id)
        return res.invalidParams();
    }
    return true;

  } catch (error) {
    return res.serverError(error)
  }

}

