/**
 * Icon.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const moment = require('moment');

module.exports = {
  TYPE: {
    STATIC: 'static',
    DYNAMIC: 'dynamic'
  },

  attributes: {
    name: { type: 'string' },// name form
    shortName: { type: 'string' },
    logo: { type: 'string' },

    client: { type: 'string', defaultsTo: 'agent' },
    status: { type: 'boolean', defaultsTo: false }, // status   

    serviceId: { type: 'string' },
    form: { type: 'string' },
    data: { type: 'json', columnType: 'longtext' },
    type: { type: 'string' }, // Static/dynamic

    fetchFieldForm: { type: 'json', columnType: 'longtext' },
    isDeleted: { type: 'boolean', defaultsTo: false },

    createdBy: { type: 'json' },//{id, name, roles, }
    updatedBy: { type: 'json' },//{id, name, roles, }
    deletedBy: { type: 'json' },//{id, name, roles,},

    message: { type: 'json', defaultsTo: {} },
    condition: { type: 'string', defaultsTo: 'none', isIn: ['block', 'warning', 'none'] },
    startTime: { type: 'ref', columnType: 'datetime' },
    endTime: { type: 'ref', columnType: 'datetime' },


  },

  searchIcon: async (req, res) => {
    try {
      let { search, start, number } = req.body;
      start = start || 0; number = number || constant.NUM_LIST_ITEM;
     
      let temp = { arrIdSerrvice: [] }
      if (start == null && !number)
        return res.badRequest()
      let db = Icon.getDatastore().manager;
      let collection = db.collection(Icon.tableName);

      let options = { isDeleted: false }
      if (search) {
        options.$or = [
          { name: { '$regex': new RegExp(search, 'i') } },
          { shortName: { '$regex': new RegExp(search, 'i') } },
          { form: { '$regex': new RegExp(search, 'i') } },
          { 'createdBy.name': { '$regex': new RegExp(search, 'i') } },
          { 'updatedBy.name': { '$regex': new RegExp(search, 'i') } },
        ]
      }
      let total = await collection.countDocuments(options)
      let rs = await collection.find(options).skip(start).limit(number).sort({ _id: -1 }).toArray()
      for (let item of rs) {
        item.id = item._id.toString()
        delete item._id
    }
      for (let item of rs) {
        temp.arrIdSerrvice.push(item.serviceId)
      }
      temp.service = Object.values(Service.cache).filter(function (s) {
        return temp.arrIdSerrvice.indexOf(s.id) > -1
      })
      for (let item of rs) {
        item.serviceId = temp.service.find(b => b.id == item.serviceId) || {}
      }
      return res.ok({ data: rs, total: total, host: !start ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value : '' })
    } catch (error) {
      return res.serverError(error)
    }
  },




  createIcon: async (req, res) => {
    let data = req.body;
    data.condition = data.condition || 'none'
    let temp = { user: req.info.user }

    try {
      let field = await validateForm(req, res, data)
      if (!field || field != true) return res.json();
      temp.opfExIcon = {
        where: { or: [{ name: data.name }], client: data.client, isDeleted: false },
        select: ['id'], limit: 1
      }
      temp.exFormBill = await Icon.find(temp.opfExIcon);
      if (temp.exFormBill && temp.exFormBill.length)
        return res.serverError({ message: 'Biller form name existed' });
      temp.dataCreate = {
        name: data.name.trim(),
        shortName: data.shortName.trim(),
        logo: data.logo ? data.logo.trim() : '',
        client: data.client,
        status: data.status || false,
        serviceId: data.serviceId || '',
        form: data.form ? data.form.trim() : '',
        data: data.data,
        fetchFieldForm: data.fetchFieldForm || '',
        type: data.type || Icon.TYPE.STATIC,
        createdBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles },
        condition: data.condition,
        startTime: data.startTime ? new Date(data.startTime) : null,
        endTime: data.endTime ? new Date(data.endTime) : null,
        message: data.message
      }

      temp.billerFormCreated = await Icon.create(temp.dataCreate)
      return res.ok({ data: temp.billerFormCreated || {} });
    } catch (err) {
      return res.serverError(err);
    }

  },
  detailsIcon: async (req, res) => {
    let data = req.body;

    try {
      if (!data.id) return res.invalidParams();
      let icon = await Icon.findOne({ id: data.id });
      if (!icon) return res.notFound();
      icon.requireQuery = icon.fetchFieldForm ? icon.fetchFieldForm.isRequired || 0 : 0;
      icon.fetchFieldForm = icon.fetchFieldForm ? JSON.stringify(icon.fetchFieldForm) : '';
      icon.status = icon.status ? 1 : 0
      icon.data = icon.data ? JSON.stringify(icon.data) : '';
      return res.ok({ data: icon || {} });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },


  updateIcon: async (req, res) => {
    let data = req.body;
    data.condition = data.condition || 'none'
    let temp = { user: req.info.user, proceed: [] }
    try {

      let field = await validateForm(req, res, data, 'update')
      if (!field || field != true) return res.json();

      temp.opExName = {
        where: {
          isDeleted: false, client: data.client,
          or: [{ name: data.name.trim(), id: { '!=': data.id } }, { id: data.id }]

        }, select: ['id'], skip: 0, limit: 2
      }
      let dataOld = await Icon.find(temp.opExName);
      if (!dataOld || !dataOld.length || (dataOld && dataOld.length == 1 && dataOld[0].id != data.id))
        return res.notFound()
      if (dataOld && dataOld.length > 1) return res.dataExists("Icon already exists");

      temp.dataUpdate = {
        name: data.name.trim(),
        shortName: data.shortName.trim(),
        logo: data.logo ? data.logo.trim() : '',
        client: data.client,
        status: data.status || false,
        serviceId: data.serviceId || '',
        form: data.form ? data.form.trim() : '',
        data: data.data,
        fetchFieldForm: data.fetchFieldForm || '',
        type: data.type || Icon.TYPE.STATIC,
        updatedBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles },
        condition: data.condition,
        startTime: data.startTime ? new Date(data.startTime) : null,
        endTime: data.endTime ? new Date(data.endTime) : null,
        message: data.message
      }

      temp.billerFormUpdate = await Icon.update({ id: data.id }, temp.dataUpdate);
      return res.ok({ data: temp.billerFormUpdate ? temp.billerFormUpdate[0] : {} });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },
  deleteIcon: async (req, res) => {
    let data = req.body;
    let temp = { user: req.info.user }
    try {
      if (!data.id)
        return res.invalidParams();
      let dataOld = await Icon.findOne({ where: { id: data.id, isDeleted: false }, select: ['id'] })
      if (!dataOld)
        return res.notFound();

   

      temp.dataDel = { isDeleted: true, deletedBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles } }
      let rowDeleted = await Icon.update({ id: data.id }, temp.dataDel)
      rowDeleted = rowDeleted[0] || {}
      return res.ok({ data: rowDeleted });
    } catch (err) {
      return res.serverError(err);
    }
  },
  setStatusIcon: async (req, res) => {
    let data = req.body;
    let temp = { user: req.info.user }
    try {
      if (!data.id)
        return res.invalidParams()
      temp.dataUpdate = { status: data.status || 0, updatedBy: { id: temp.user.id, name: temp.user.name, roles: temp.user.roles } }

      let options = {
        where: { isDeleted: false, id: data.id },
        select: ['id']
      }
      let dataOld = await Icon.findOne(options);
      if (!dataOld) return res.notFound();

      let rowUpdated = await Icon.update({ where: { id: data.id } }, { status: data.status, updatedBy: temp.user.id });
      rowUpdated = rowUpdated[0]
      return res.ok({ data: rowUpdated });
    } catch (err) {
      return res.serverError(err);
    }
  },

  listAllIcon: async (req, res) => {
    try {
      let icon = await Icon.find({ where: { isDeleted: false, status: true } })

      return res.ok({ data: icon || [], host: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value })
    } catch (error) {
      return res.serverError(error);
    }
  }

};

async function validateForm(req, res, data, type) {
  try {

    if (data.serviceId && !Object.values(Service.cache).find(s => s.id == data.serviceId))
      return res.invalidParams();
    if (!data.name || !data.name.trim())
      return res.dataInvalid('Icon.Please enter name icon');
    if (!data.shortName || !data.shortName.trim())
      return res.dataInvalid('Icon.Please enter name icon');
    if (!data.logo || !data.logo.trim())
      return res.dataInvalid('Icon.Please enter logo');
    if (!data.client)
      return res.dataInvalid('Icon.Please enter client');
    if (!data.type || !data.type.trim())
      return res.dataInvalid('Icon.Please enter type');

    try {
      data.fetchFieldForm = data.fetchFieldForm ? JSON.parse(data.fetchFieldForm) : "";
      data.data = data.data ? JSON.parse(data.data) : "";

      if (data.data && !_.isObject(data.data)) return res.invalidParams({ message: sails.__("Data format invalid") });
      if (data.fetchFieldForm && !_.isObject(data.fetchFieldForm)) return res.invalidParams({ message: sails.__("Data format invalid") });
    } catch (err) {
      return res.invalidParams({ message: sails.__("Data format invalid") })
    }

    if (data.condition && data.condition !== 'none') {
      if (!data.startTime || !moment(data.startTime).isValid()) return res.invalidParams({ message: sails.__("Start time invalid") });
      if (!data.endTime || !moment(data.endTime).isValid()) return res.invalidParams({ message: sails.__("End time invalid") });
      if (moment(data.endTime).diff(moment(data.startTime), 'millisecond') <= 0) return res.invalidParams({ message: sails.__("End time cannot less than start time") });
    }
    for (const lang of Language.cache) {
      if (!data.message || !data.message[lang.code] || !data.message[lang.code].none) {
        return res.invalidParams({ message: sails.__("Message invalid") });
      }
      if (data.condition === 'warning' && !data.message[lang.code].warning) res.invalidParams({ message: sails.__("Warning Message invalid") });
      if (data.condition === 'block' && !data.message[lang.code].block) res.invalidParams({ message: sails.__("Block Message invalid") });
    }

    if (type && type == "update") {
      if (!data.id)
        return res.invalidParams();
    }
    return true;
  } catch (error) {
    return res.serverError(error)
  }
}


