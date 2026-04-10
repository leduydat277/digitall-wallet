/**
 * Shop.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const ObjectId = require('mongodb').ObjectId;
let mongo = require('mongodb');
module.exports = {

  PUBLIC_FIELDS: ['id', 'code', 'name', 'shortName', 'email', 'province', 'country', 'township', 'openHoursType', 'openHours', 'lat', 'long', 'shopImages', 'address', 'owner', 'status'],
  SHORT_FIELDS: ['id', 'code', 'name', 'shortName', 'shopImages'],
  SHORT_FIELDS_TRANSACTION: ['id', 'code', 'name', 'shortName', 'address'],

  STATUS: {
    PENDING: 'pending',// initial state when create user on database 
    INIT: 'init',// initial state when create user on database 
    ACTIVE: 'active',// status of active user, after finish all registration
    INACTIVE: 'inactive',// status of active user, after finish all registration
    LOCKED: 'locked',// status when user's locked by admin
    // DEACTIVATED: 'deleted',// user is deleted by admin
    CLOSED: 'closed'// user is deleted by admin
  },
  cache: {},
  attributes: {
    code: { type: 'string', required: true, unique: true },
    name: { type: 'string', required: true },
    shortName: { type: 'string', required: true },
    phone: { type: 'string', defaultsTo: '' },
    email: { type: 'string', defaultsTo: '', allowNull: true },
    address: { type: 'string', allowNull: true },
    township: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
    district: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
    province: { type: 'json', defaultsTo: {} }, //{id, name,code}
    country: { type: 'json', defaultsTo: {} },//{id, name,code}
    openHoursType: { type: 'string', defaultsTo: "customHour", allowNull: true },//["24/7", "customHour"]
    //openHours: [{"day":"Monday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Tuesday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Wednesday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Thursday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Friday","status":true,"openHours":{"timeFrom":"09:00 AM","timeTo":"10:00 PM"}},{"day":"Saturday","status":false,"openHours":{"timeFrom":"-","timeTo":"-"}},{"day":"Sunday","status":false,"openHours":{"timeFrom":"-","timeTo":"-"}}]
    openHours: { type: 'json', defaultsTo: [], columnType: 'array' },
    shopImages: { type: 'json', defaultsTo: [], columnType: 'array' },
    owner: { type: 'json' },//{id, name, phone, code}
    status: { type: 'string', defaultsTo: 'pending' },//active, pending, inactive
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    desc: { type: 'string', defaultsTo: '', allowNull: true }, //this field is only for officer
    qrcode: { type: 'string', allowNull: true },
    lat: { type: 'number', defaultsTo: 0, columnType: 'float' },
    long: { type: 'number', defaultsTo: 0, columnType: 'float' },
    isDefault: { type: 'boolean', defaultsTo: false },
    statusChangedAt: { type: 'ref', columnType: 'datetime' }


  },
  bootstrap: () => {
  },

  createShop: async (opts) => {
    try {
      let { code, owner, name, shortName, desc, status, phone, email, township, district, province, country, openHoursType, openHours, shopImages, address, createdBy, updatedBy, qrcode, lat, long, isDefault } = opts;
      let db = await Shop.getDatastore().manager;
      let collection = await db.collection(Shop.tableName);
     
      let data = await collection.insertOne({
        "code": String(await Counters.getNextSequenceValue("shop")),
        "owner": owner ? owner : "",
        "name": name ? name : "",
        "shortName": shortName ? shortName : "",
        "status": status ? status : 'active',
        "createdAt": new Date(),
        "updatedAt": new Date(),
        "phone": phone ? phone : "",
        "email": email ? email : "",
        "township": township ? township : {},
        "province": province ? province : {},
        "district": district ? district : {},
        "country": country ? country : {},
        "openHoursType": openHoursType ? openHoursType : "customHour",
        "openHours": openHours ? openHours : [],
        "shopImages": shopImages ? shopImages : [],
        "address": address ? address : "",
        "createdBy": createdBy ? createdBy : {},
        "updatedBy": updatedBy ? updatedBy : {},
        "lat": lat ? new mongo.Double(lat) : 0,
        "long": long ? new mongo.Double(long) : 0,
        "isDefault": isDefault ? isDefault : false
      })


      if (data && data.insertedCount) {
        let result = data.ops[0];
        result.id = result._id.toString();


        return result;
      }
      else {
        return respCode.ERR_CREATE_SHOP;

      }
    } catch (err) {
      console.log('Merchant', 'createShop', err.stack);
      return respCode.INTERNAL_SERVER_ERROR;


    }

  },

  /**** For Mobile
  * @author  Dev02
  * @function: getListShop
  * @creator  : Dev02: init function (04/08/2020)
  */

  getListShop: async (req, res) => {
    let { search } = req.body;
    let { user, client } = req.info;
    if (!user) {
      return res.invalidParams();
    }
    try {
      let merchant = !user.owner || !user.owner.id ? user : await Merchant.findOne({ id: user.owner.id }).select(Merchant.PUBLIC_FIELDS);
      if (!merchant) {
        return res.invalidParams();
      }
      let options = {
        where: {
          name: search ? { contains: search } : null,
          'owner.id': merchant.id,
          status: constant.STATUS.ACTIVE,
        },
        select: ['id', 'code', 'name', 'shortName', 'owner', 'qrcode']
      }
      if (user.limitShop) {
        options.where.id = user.listShop;
      }
      Object.keys(options.where).forEach(key => { options.where[key] === null && delete options.where[key] });
      let list = await Shop.find(options).meta({ enableExperimentalDeepTargets: true }).sort('id DESC');
      for (let i = 0; i < list.length; i++) {
        list[i].qrcodeUser = await QRCode.createQRCode({ method: constant.METHOD_QR.STATIC, client: client.code, user: merchant, subUser: user, shopId: list[i].id, shop: list });
      }
      return res.ok({ data: list });

    } catch (err) {
      log.logFile('ShopController', ' getListShop', err.stack);
      return res.serverError();
    }

  },

  createDefaultShop: async (item) => {
    try {
      if (item.id && !item.isSubMerchant) {
        item.lat = item.lat >= -90 && item.lat <= 90 ? item.lat : 0; item.long = item.long >= -180 && item.long <= 180 ? item.long : 0;
        let createParams = {
          owner: { id: item.id, name: item.name, regName: item.regName, phone: item.phone, code: item.code },
          name: item.name,
          shortName: item.name,
          phone: item.contactNumber || item.phone2,
          email: item.email,
          address: item.address,
          country: item.country,
          district: item.district,
          province: item.province,
          township: item.township,
          shopImages: item.shopImages,
          lat: item.lat,
          long: item.long,
          openHoursType: item.openHoursType,
          openHours: item.openHours,
          isDefault: true

        };
        let check = await Shop.find({ 'owner.id': item.id, isDefault: true }).meta({ enableExperimentalDeepTargets: true }).limit(1);
        if (check.length == 0) {
          let result = await Shop.createShop(createParams);
          if (!result.err) {
            item.shopId = result.id;
            let QRcode = await common.createQRCode(item, null, 'merchant');
            let objectShop = await Shop.updateOne({ id: result.id }).set({ qrcode: QRcode.data });
            objectShop.objectType = constant.CLIENT.MERCHANT;

            pubsub.publish('SHOP_CREATED', { user: objectShop });
            return objectShop;

          }
          return result;

        }
        return check
      }
      else {
        return null
      }

    } catch (err) {
      log.logFile("Shop", "createDefaultShop", { err: err.stack, user: item.id });
      return null
    }

  },
  updateDefaultShop: async (item) => {
    try {
      if (item.id && !item.isSubMerchant) {
        item.lat = item.lat >= -90 && item.lat <= 90 ? item.lat : 0; item.long = item.long >= -180 && item.long <= 180 ? item.long : 0;
        let createParams = {
          owner: { id: item.id, name: item.name, regName: item.regName, phone: item.phone, code: item.code },
          name: item.name,
          shortName: item.name,
          phone: item.contactNumber || item.phone2,
          email: item.email,
          address: item.address,
          country: item.country,
          district: item.district,
          province: item.province,
          township: item.township,
          shopImages: item.shopImages,
          lat: item.lat,
          long: item.long,
          openHoursType: item.openHoursType,
          openHours: item.openHours,
          isDefault: true

        };
        let check = await Shop.find({ 'owner.id': item.id, isDefault: true }).meta({ enableExperimentalDeepTargets: true }).limit(1);
        if (check.length == 0) {
          let result = await Shop.createShop(createParams);
          if (!result.err) {
            let qr = await QRCode.createQRCode({ user: item, subUser: item, method: constant.METHOD_QR.STATIC, client: constant.CLIENT.MERCHANT, shopId: result.id })
            if (qr) {
              let updated = await Shop.updateOne({
                id: result.id
              }, { qrcode: qr });
              updated.objectType = constant.CLIENT.MERCHANT;

              pubsub.publish('SHOP_CREATED', { user: updated });
              return updated;

            }

          }
          return result;

        } else {
          let result = await Shop.updateOne({ id: check[0].id }).set(createParams);
          if (result) {
            let qr = await QRCode.createQRCode({ user: item, subUser: item, method: constant.METHOD_QR.STATIC, client: constant.CLIENT.MERCHANT, shopId: result.id })
            if (qr) {
              let updated = await Shop.updateOne({
                id: result.id
              }, { qrcode: qr });
              updated.objectType = constant.CLIENT.MERCHANT;
              pubsub.publish('SHOP_UPDATED', { user: updated });
              return updated;

            }

          }
          return result
        }
      }
      return null



    } catch (err) {
      log.logFile("Shop", "createDefaultShop", { err: err.stack, user: item.id });
      return null
    }

  }

}
