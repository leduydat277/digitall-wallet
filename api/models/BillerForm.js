/**
 * BillerForm.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
module.exports = {
  TYPE: {
    STATIC: "static",
    DYNAMIC: "dynamic",
  },
  SAVE_DATA: {
    FIELD_LIST: [
      "fieldName",
      "label",
      "dataType",
      "inputType",
      "minLength",
      "maxLength",
      "isRequired",
      "regex",
      "value",
      "viewDisplay",
      "valueRange",
      "keyName",
      "placeholder",
      "fieldMapping",
      "parent",
      "minBy",
      "mask",
      "childrenSub",
      "err",
      "message",
      "isFavourite",
      "isMapping",
      "valueMask",
      "priority",
      "isIncludedInMIS",
      "isFavouriteKey",
    ],

    PAYMENT_DETAIL: [
      "name",
      "value",
      "dataType",
      "priority",
      "inputType",
      "action",
    ],
  },

  STEP: "step",
  attributes: {
    code: { type: "string" },
    name: { type: "json" }, // name form
    shortName: { type: "json", defaultsTo: {} },
    description: { type: "json", defaultsTo: {} },
    logo: { type: "string" },
    client: { type: "string", defaultsTo: "agent" },
    status: { type: "boolean", defaultsTo: false }, // status
    serviceId: { type: "string" },
    biller: { type: "string" },
    fieldList: { type: "json", columnType: "longtext", defaultsTo: [] },

    fetchFieldForm: { type: "json", columnType: "longtext" },
    paymentDetail: { type: "json", columnType: "longtext", defaultsTo: [] },
    paymentResult: { type: "json", columnType: "longtext", defaultsTo: [] },
    endPointUrl: { type: "string" }, // url call request config nodered or 2c2p
    requestParams: { type: "json" }, // param request
    responsePartner: { type: "json" }, // responsePartner//fix using where not call thirtd party but have 4 step / transaction using isNotCallPartner=true in fetchFieldForm

    isDeleted: { type: "boolean", defaultsTo: false },
    createdBy: { type: "json" }, //{id, name, roles, }
    updatedBy: { type: "json" }, //{id, name, roles, }
    deletedBy: { type: "json" }, //{id, name, roles,}
    type: { type: "string" }, // Static/dynamic
    version: { type: "number", defaultsTo: 2 }, //version 2.0 // only create new
    oldId: { type: "string", allowNull: true }, // id biller old converted

    productId: { type: "string", allowNull: true },
    userId: { type: "string", allowNull: true },
  },

  searchBillerForm: async (req, res) => {
    try {
      let data = req.body;
      if (
        !(data.start = Number(data.start || 0)) &&
        !(data.number = Number(data.number || constant.NUM_LIST_ITEM))
      )
        return res.badRequest();
      let { user, client } = req.info;
      let temp = {
        total: 0,
        result: [],
        searchNameByLanguage: {},
        arrIdSerrvice: [],
        arrBiller: [],
        biller: [],
      };
      let language =
        req.headers["accept-language"] || sails.config.i18n.defaultLocale;
      temp.limit = { sort: [["createdAt", "DESC"]] }; // sort
      temp.pipeline = { isDeleted: false };
      if (!data.version) {
        data.version = 0;
        temp.pipeline.version = data.version;
        if (data.search) {
          temp.pipeline["$or"] = [
            { name: { $regex: data.search, $options: "i" } },
            { serviceId: { $regex: data.search, $options: "i" } },
            { "createdBy.name": { $regex: data.search, $options: "i" } },
            { "updatedBy.name": { $regex: data.search, $options: "i" } },
          ];
        }
      } else {
        temp.pipeline.version = data.version;
        if (data.search) {
          temp.pipeline["$or"] = [
            { serviceId: { $regex: data.search, $options: "i" } },
            { "createdBy.name": { $regex: data.search, $options: "i" } },
            { "updatedBy.name": { $regex: data.search, $options: "i" } },
          ];

          Object.values({ field: `name.${language}` }).map(
            (u) =>
              (temp.searchNameByLanguage[u] = {
                $regex: data.search,
                $options: "i",
              })
          );
          temp.pipeline["$or"].push(temp.searchNameByLanguage);
        }
      }
      let collection = await BillerForm.getDatastore().manager.collection(
        BillerForm.tableName
      );
      (temp.limit.skip = data.start), (temp.limit.limit = data.number);
      temp.total = await collection.countDocuments(
        Object.assign({}, temp.pipeline)
      );
      temp.result = await collection.find(temp.pipeline, temp.limit).toArray();
      for (let item of temp.result) {
        item.id = item._id.toString();
        delete item._id;
        temp.arrIdSerrvice.push(item.serviceId);
      }
      temp.service = Object.values(Service.cache).filter(function (s) {
        return temp.arrIdSerrvice.indexOf(s.id) > -1;
      });

      for (let item of temp.service) {
        item.actionParams && item.actionParams.billerId
          ? temp.arrBiller.push(item.actionParams.billerId)
          : "";
      }
      if (temp.arrBiller && temp.arrBiller.length)
        temp.biller = await Biller.find({ where: { id: temp.arrBiller } });
      for (let item of temp.result) {
        item.biller = temp.biller.find((b) => b.id == item.biller) || {};
        item.serviceId = temp.service.find((b) => b.id == item.serviceId) || {};
      }
      return res.ok({
        data: temp.result,
        total: temp.total,
        host: !data.start
          ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value
          : "",
      });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },

  createBillerForm: async (req, res) => {
    try {
      let field = await validateForm(req, res);
      if (!field || field.err != 200) return res.json();
      let data = field.data;
      let client = req.info;
      let temp = {};

      temp.dataCreate = {
        code: common.createCode("", 20),
        name: data.name,
        shortName: data.shortName,
        description: data.description,
        logo: data.logo ? data.logo.trim() : "",
        client: data.client,
        status: data.status || false,
        serviceId: data.serviceId || "",
        fetchFieldForm: data.fetchFieldForm || "",
        type: data.type || BillerForm.type.STATIC,
        fieldList: data.fieldList || [],
        paymentDetail: data.paymentDetail || [],
        paymentResult: data.paymentResult || [],

        endPointUrl: data.endPointUrl || "",
        biller: data.biller || "",
        requestParams: data.requestParams,
        responsePartner: data.responsePartner,
        createdBy: {
          id: client.user.id,
          name: client.user.name,
          roles: client.user.roles,
        },
        oldId: data.oldId,
        userId: req.body.corpId,
        productId: req.body.productId,
      };

      temp.billerFormCreated = await BillerForm.create(temp.dataCreate);

      log.logFile("officer", "createBillerForm", "SUCCESS", {
        reqId: req.id,
        type: "admin",
        category: "operation",
        action: "Create Biller Form",
        date: new Date().toISOString(),
        user: common.getInfoUserLog({
          user: req.info.user,
          client: req.info.client,
          body: req.body,
          ipSource: req.ipSource,
        }),
        feature: "audit",
        message: "officer createBillerForm",
        input: {
          headers: {
            clientip: req.headers.clientip,
            ipSource: req.ipSource,
            "accept-language": req.headers["accept-language"],
            "content-length": req.headers["content-length"],
            country: req.headers["cloudfront-viewer-country"] || undefined,
            host:
              req.ip +
              "|" +
              req.headers["x-forwarded-for"] +
              "|" +
              req.connection.remoteAddress,
          },
          body: { ...req.body },
        },
        output: {
          statusCode: 200,
          data: { ...temp.billerFormCreate },
        },
      });

      return res.ok({ data: temp.billerFormCreated || {} });
    } catch (error) {
      return res.serverError(error);
    }
  },
  detailsBillerForm: async (req, res) => {
    let data = req.body;

    try {
      if (!data.id) return res.invalidParams();
      let billerForm = await BillerForm.findOne({ id: data.id });
      if (!billerForm) return res.notFound();

      billerForm.requireQuery = billerForm.fetchFieldForm
        ? billerForm.fetchFieldForm.isRequired || 0
        : 0;
      billerForm.fetchFieldForm = billerForm.fetchFieldForm
        ? JSON.stringify(billerForm.fetchFieldForm)
        : "";
      if (billerForm.version == 0)
        billerForm.paymentDetail = billerForm.paymentDetail
          ? JSON.stringify(billerForm.paymentDetail)
          : "";
      billerForm.paymentResult = billerForm.paymentResult
        ? JSON.stringify(billerForm.paymentResult)
        : "";
      billerForm.requestParams = billerForm.requestParams
        ? JSON.stringify(billerForm.requestParams)
        : "";

      billerForm.status = billerForm.status ? 1 : 0;

      return res.ok({ data: billerForm || {} });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },

  updateBillerForm: async (req, res) => {
    try {
      let field = await validateForm(req, res, "update");
      if (!field || field.err != 200) return res.json();
      let data = field.data;
      let client = req.info;
      let temp = {};

      temp.dataUpdate = {
        code: data.code || common.createCode("", 15),
        name: data.name,
        shortName: data.shortName,
        description: data.description,
        logo: data.logo ? data.logo.trim() : "",
        client: data.client,
        status: data.status || false,
        serviceId: data.serviceId || "",
        fetchFieldForm: data.fetchFieldForm || "",
        requestParams: data.requestParams || "",
        type: data.type || BillerForm.type.STATIC,
        fieldList: data.fieldList || [],
        paymentDetail: data.paymentDetail || [],
        paymentResult: data.paymentResult || [],
        endPointUrl: data.endPointUrl || "",
        biller: data.biller || "",
        responsePartner: data.responsePartner,
        version: data.version || 0,

        updatedBy: {
          id: client.user.id,
          name: client.user.name,
          roles: client.user.roles,
        },
      };

      let rowUpdated = await BillerForm.updateOne(
        { id: data.id },
        temp.dataUpdate
      );
      log.logFile("officer", "updateBillerForm", "SUCCESS", {
        reqId: req.id,
        type: "admin",
        category: "operation",
        action: "Update Biller Form",
        date: new Date().toISOString(),
        user: common.getInfoUserLog({
          user: req.info.user,
          client: req.info.client,
          body: req.body,
          ipSource: req.ipSource,
        }),
        feature: "audit",
        message: "officer updateBillerForm",
        input: {
          headers: {
            clientip: req.headers.clientip,
            ipSource: req.ipSource,
            "accept-language": req.headers["accept-language"],
            "content-length": req.headers["content-length"],
            country: req.headers["cloudfront-viewer-country"] || undefined,
            host:
              req.ip +
              "|" +
              req.headers["x-forwarded-for"] +
              "|" +
              req.connection.remoteAddress,
          },
          body: { ...req.body },
        },
        output: {
          statusCode: 200,
          data: { ...rowUpdated },
        },
      });
      return res.ok({ data: rowUpdated });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },
  deleteBillerForm: async (req, res) => {
    let data = req.body;
    let temp = { user: req.info.user };
    try {
      if (!data.id) return res.invalidParams();
      temp.dataDel = {
        isDeleted: true,
        deletedBy: {
          id: temp.user.id,
          name: temp.user.name,
          roles: temp.user.roles,
        },
      };

      temp.exists = await BillerForm.findOne({ id: data.id });
      if (!temp.exists) return res.notFound();
      let rowUpdated = await BillerForm.updateOne(
        { id: data.id },
        temp.dataDel
      );
      updateStatusBillerCategory(rowUpdated);

      log.logFile("officer", "deleteBillerForm", "SUCCESS", {
        reqId: req.id,
        type: "admin",
        category: "operation",
        action: "deleteBillerForm",
        date: new Date().toISOString(),
        user: common.getInfoUserLog({
          user: req.info.user,
          client: req.info.client,
          body: req.body,
          ipSource: req.ipSource,
        }),
        feature: "audit",
        message: "officer deleteBillerForm",
        input: {
          headers: {
            clientip: req.headers.clientip,
            ipSource: req.ipSource,
            "accept-language": req.headers["accept-language"],
            "content-length": req.headers["content-length"],
            country: req.headers["cloudfront-viewer-country"] || undefined,
            host:
              req.ip +
              "|" +
              req.headers["x-forwarded-for"] +
              "|" +
              req.connection.remoteAddress,
          },
          body: { ...req.body },
        },
        output: {
          statusCode: 200,
          data: {},
        },
      });

      return res.ok({ data: rowUpdated });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },
  setStatusBillerForm: async (req, res) => {
    let data = req.body;
    let temp = { user: req.info.user };
    try {
      if (!data.id) return res.invalidParams();
      temp.dataUpdate = {
        status: data.status || 0,
        updatedBy: {
          id: temp.user.id,
          name: temp.user.name,
          roles: temp.user.roles,
        },
      };
      temp.exists = await BillerForm.findOne({ id: data.id });
      if (!temp.exists) return res.notFound();
      let rowUpdated = await BillerForm.updateOne(
        { id: data.id },
        temp.dataUpdate
      );
      updateStatusBillerCategory(rowUpdated);

      log.logFile("officer", "setStatusBillerForm", "SUCCESS", {
        reqId: req.id,
        type: "admin",
        category: "operation",
        action: "Set Status BillerForm",
        date: new Date().toISOString(),
        user: common.getInfoUserLog({
          user: req.info.user,
          client: req.info.client,
          body: req.body,
          ipSource: req.ipSource,
        }),
        feature: "audit",
        message: "officer setStatusBillerForm",
        input: {
          headers: {
            clientip: req.headers.clientip,
            ipSource: req.ipSource,
            "accept-language": req.headers["accept-language"],
            "content-length": req.headers["content-length"],
            country: req.headers["cloudfront-viewer-country"] || undefined,
            host:
              req.ip +
              "|" +
              req.headers["x-forwarded-for"] +
              "|" +
              req.connection.remoteAddress,
          },
          body: { ...req.body },
        },
        output: {
          statusCode: 200,
          data: {},
        },
      });

      return res.ok({ data: rowUpdated });
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },

  getParams: async (req, res) => {
    let data = req.body;
    try {
      let language =
        req.headers["accept-language"] || sails.config.i18n.defaultLocale;
      if (!data.billerFormId) return res.invalidParams();
      let temp = {};
      let result = await BillerForm.findOne({
        where: { id: data.billerFormId, isDeleted: false, status: true },
        select: [
          "name",
          "shortName",
          "description",
          "logo",
          "serviceId",
          "biller",
          "fieldList",
          "fetchFieldForm",
          "paymentDetail",
          "paymentResult",
          "type",
          "status",
          "version",
        ],
      });

      if (!result) return res.notFound();
      result.requireQuery = result.fetchFieldForm
        ? result.fetchFieldForm.isRequired || 0
        : 0;
      result.fetchFieldForm =
        result.fetchFieldForm && _.isObject(result.fetchFieldForm)
          ? result.fetchFieldForm
          : "";
      result.paymentDetail =
        result.paymentDetail && Array.isArray(result.paymentDetail)
          ? result.paymentDetail
          : [];
      result.paymentResult =
        result.paymentResult && Array.isArray(result.paymentResult)
          ? result.paymentResult
          : [];

      result.status = result.status ? 1 : 0;
      if (result.logo) {
        result.logo =
          Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + result.logo;
      }

      if (result.version == 0) {
        result.fieldList = result.fieldList.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
        result.paymentDetail = result.paymentDetail.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
        result.paymentResult = result.paymentResult.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
      } else {
        result.name = result.name[language] || "";
        result.shortName = result.shortName[language] || "";
        result.description = result.description[language] || "";

        result.fieldList = result.fieldList.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
        result.paymentDetail = result.paymentDetail.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
        result.paymentResult = result.paymentResult.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });

        for (let item of result.fieldList) {
          item.label = item.label[language] || "";
          item.placeholder = item.placeholder[language] || "";
          item.message = item.message[language] || "";
        }
        for (let item of result.paymentDetail) {
          item.name = item.name[language] || "";
        }
      }

      delete result.version;

      log.logFile(req.info.client?.code, "getParams", "SUCCESS", {
        reqId: req.id,
        type: req.info.client?.code,
        category: "billerForm",
        action: "Get biller form",
        date: new Date().toISOString(),
        user: common.getInfoUserLog({
          user: req.info.user,
          client: req.info.client,
          body: req.body,
          ipSource: req.ipSource,
        }),
        feature: "audit",
        message: `${req.info.client?.code}: Get biller form`,
        input: {
          headers: common.getHeadersLog(req),
          body: { ...req.body },
        },
        output: {
          statusCode: 200,
          data: {},
        },
      });

      return res.ok({ data: result });
    } catch (err) {
      log.logFile("BillerFormController", " getParams", err.message);
      return res.serverError({ message: err.message });
    }
  },
  getParamsBillerFormSimulator: async (req, res) => {
    let data = req.body;
    console.log("getParamsBillerFormSimulator", data);
    try {
      let language =
        req.headers["accept-language"] || sails.config.i18n.defaultLocale;
      if (!data.billerFormId) return res.invalidParams();
      let temp = {};
      let result = await BillerForm.findOne({
        where: { id: data.billerFormId, isDeleted: false, status: true },
        select: [
          "name",
          "shortName",
          "description",
          "logo",
          "serviceId",
          "biller",
          "fieldList",
          "fetchFieldForm",
          "paymentDetail",
          "paymentResult",
          "type",
          "status",
          "version",
        ],
      });

      if (!result) return res.notFound();
      result.requireQuery = result.fetchFieldForm
        ? result.fetchFieldForm.isRequired || 0
        : 0;
      result.fetchFieldForm =
        result.fetchFieldForm && _.isObject(result.fetchFieldForm)
          ? result.fetchFieldForm
          : "";
      result.paymentDetail =
        result.paymentDetail && Array.isArray(result.paymentDetail)
          ? result.paymentDetail
          : [];
      result.paymentResult =
        result.paymentResult && Array.isArray(result.paymentResult)
          ? result.paymentResult
          : [];

      result.status = result.status ? 1 : 0;
      if (result.logo) {
        result.logo =
          Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + result.logo;
      }

      if (result.version == 0) {
        result.fieldList = result.fieldList.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
        result.paymentDetail = result.paymentDetail.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
        result.paymentResult = result.paymentResult.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
      } else {
        result.name = result.name[language] || "";
        result.shortName = result.shortName[language] || "";
        result.description = result.description[language] || "";

        result.fieldList = result.fieldList.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
        result.paymentDetail = result.paymentDetail.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });
        result.paymentResult = result.paymentResult.sort((a, b) => {
          return Number(a.priority || 0) - Number(b.priority || 0);
        });

        for (let item of result.fieldList) {
          item.label = item.label[language] || "";
          item.placeholder = item.placeholder[language] || "";
          item.message = item.message[language] || "";
        }
        for (let item of result.paymentDetail) {
          item.name = item.name[language] || "";
        }
      }

      delete result.version;

      return res.ok({ data: result });
    } catch (err) {
      log.logFile("BillerFormController", " getParams", err.message);
      return res.serverError({ message: err.message });
    }
  },

  listAllBillerForm: async (req, res) => {
    let data = req.body;
    try {
      let temp = {};
      temp.billerForm = await BillerForm.find({
        where: { isDeleted: false, status: true },
        select: ["id", "name", "shortName", "logo", "client", "type"],
      });
      return res.ok({
        data: temp.billerForm || [],
        host: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value,
      });
    } catch (err) {
      log.logFile("BillerFormController", " getParams", err.message);
      return res.serverError({ message: err.message });
    }
  },
};

async function updateStatusBillerCategory(data) {
  if (!data) return { err: 1 };
  let temp = {};
  try {
    temp.fBCInclude = await BillerCategory.find({
      where: { "billerForms.billerFormId": data.id },
    }).meta({ enableExperimentalDeepTargets: true });
    if (!temp.fBCInclude || !temp.fBCInclude.length) return { err: 0 };
    for (let bc of temp.fBCInclude) {
      for (let len = bc.billerForms.length - 1, i = len; i >= 0; i--) {
        if (bc.billerForms[i].billerFormId == data.id) {
          bc.billerForms[i].status = data.status;
          if (data.isDeleted == true) bc.billerForms.splice(i, 1);
        }
      }
      bc.billerForms.filter((b) => b.status == false).length ==
      bc.billerForms.length
        ? (bc.status = false)
        : "";
      temp.rowUpdated = await BillerCategory.updateOne(
        { id: bc.id },
        { status: bc.status, billerForms: bc.billerForms }
      );
    }
    return { err: 0 };
  } catch (err) {
    return { err: 3306 };
  }
}

async function validateForm(req, res, type) {
  try {
    let temp = {},
      requiredFields = [],
      client = req.info;
    let data = req.body;
    let language =
      req.headers["accept-language"] || sails.config.i18n.defaultLocale;

    temp.language = Object.values(Language.cache)
      .map((u) => Object.assign({}, u))
      .sort((a, b) => b.isDefault - a.isDefault);
    temp.langDefault = temp.language.find((u) => u.isDefault == true);
    if (!data.fieldList || !data.fieldList.length || !data.serviceId)
      return res.invalidParams();
    if (!Object.values(Service.cache).find((s) => s.id == data.serviceId))
      return res.invalidParams();

    if (type == "update" && data.version == 0) {
      // old version only for update

      for (let item of data.fieldList) {
        if (!item.fieldName) {
          temp.err = 1;
          break;
        }
        if (!item.dataType) {
          temp.err = 1;
          break;
        }
        if (!item.value) {
          temp.err = 1;
          break;
        }
        if (!item.viewDisplay) {
          temp.err = 1;
          break;
        }
        if (!item.valueRange) {
          temp.err = 1;
          break;
        }
        delete item.valueRangeSub;
        delete item.valueSub;
        delete item.childrenSub;
        delete item.errCode;
      }
      try {
        data.paymentDetail = data.paymentDetail
          ? JSON.parse(data.paymentDetail)
          : "";
        data.paymentResult = data.paymentResult
          ? JSON.parse(data.paymentResult)
          : "";
        data.fetchFieldForm = data.fetchFieldForm
          ? JSON.parse(data.fetchFieldForm)
          : "";
        data.requestParams = data.requestParams
          ? JSON.parse(data.requestParams)
          : "";
        data.responsePartner = data.responsePartner
          ? JSON.parse(data.responsePartner)
          : "";

        if (data.paymentDetail && !Array.isArray(data.paymentDetail))
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        if (data.paymentResult && !Array.isArray(data.paymentResult))
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        if (
          data.fetchFieldForm &&
          (!_.isObject(data.fetchFieldForm) ||
            Array.isArray(data.fetchFieldForm))
        )
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        if (data.requireQuery && !data.fetchFieldForm)
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        if (data.fetchFieldForm)
          data.fetchFieldForm.isRequired = data.requireQuery || false;
        if (data.requestParams && !_.isObject(data.requestParams))
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });

        if (data.endPointUrl && !common.validURL(data.endPointUrl)) {
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        }
      } catch (err) {
        return res.invalidParams({ message: sails.__("Data format invalid") });
      }
      if (temp.err) return res.invalidParams();

      temp.opfEx = {
        where: {
          or: [{ id: { "!=": data.id }, name: data.name }, { id: data.id }],
          isDeleted: false,
        },
        skip: 0,
        limit: 2,
      };
      temp.exists = await BillerForm.find(temp.opfEx);
      if (
        !temp.exists ||
        !temp.exists.length ||
        (temp.exists && temp.exists.length == 1 && temp.exists[0].id != data.id)
      )
        return res.notFound();
      if (temp.exists && temp.exists.length > 1)
        return res.invalidParams({ message: "Biller form name existed" });
    } else {
      try {
        data.paymentResult = data.paymentResult
          ? JSON.parse(data.paymentResult)
          : "";
        data.fetchFieldForm = data.fetchFieldForm
          ? JSON.parse(data.fetchFieldForm)
          : "";
        data.requestParams = data.requestParams
          ? JSON.parse(data.requestParams)
          : "";
        data.responsePartner = data.responsePartner
          ? JSON.parse(data.responsePartner)
          : "";

        if (data.paymentDetail && !Array.isArray(data.paymentDetail))
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        if (data.paymentResult && !Array.isArray(data.paymentResult))
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });

        if (
          data.fetchFieldForm &&
          (!_.isObject(data.fetchFieldForm) ||
            Array.isArray(data.fetchFieldForm))
        )
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        if (data.requireQuery && !data.fetchFieldForm)
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        if (data.fetchFieldForm)
          data.fetchFieldForm.isRequired = data.requireQuery || false;
        if (data.requestParams && !_.isObject(data.requestParams))
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });

        if (data.endPointUrl && !common.validURL(data.endPointUrl)) {
          return res.invalidParams({
            message: sails.__("Data format invalid"),
          });
        }
      } catch (err) {
        return res.invalidParams({ message: sails.__("Data format invalid") });
      }

      for (let lang of temp.language) {
        data.name = data.name || {};
        data.shortName = data.shortName || {};
        data.description = data.description || {};

        requiredFields.push(
          {
            field: data.name[lang.code],
            dataType: "string",
            regex: "",
            minLength: "",
            maxLength: "",
            message: "BILLER_FORM.BILLER_NAME_INVALID",
            dataTranslate: "",
          },
          {
            field: data.shortName[lang.code],
            dataType: "string",
            regex: "",
            minLength: "",
            maxLength: "",
            message: "BILLER_FORM.BILLER_SHORT_INVALID",
            dataTranslate: "",
          },
          {
            field: data.description[lang.code],
            dataType: "string",
            regex: "",
            minLength: "",
            maxLength: "",
            message: "BILLER_FORM.BILLER_DESCRIPTION_INVALID",
            dataTranslate: "",
            noRequired: true,
          }
        );

        for (let i = 0; i < data.fieldList.length; i++) {
          temp.item = Object.assign({}, data.fieldList[i]);
          if (lang.isDefault) {
            temp.item.label = temp.item.label || {};
            temp.item.placeholder = temp.item.placeholder || {};
            temp.item.message = temp.item.message || {};
            if (!temp.item.valueRange)
              return res.invalidParams({
                message: sails.__("Data format invalid"),
              });
            if (!temp.item.value)
              return res.invalidParams({
                message: sails.__("Data format invalid"),
              });

            requiredFields.push(
              {
                field: temp.item.fieldName,
                dataType: "string",
                regex: "",
                minLength: "",
                maxLength: "",
                message: "BILLER_FORM.FIELD_LIST_FIELD_NAME_INVALID",
                dataTranslate: "",
              },
              {
                field: temp.item.dataType,
                dataType: "string",
                regex: "",
                minLength: "",
                maxLength: "",
                message: "BILLER_FORM.FIELD_LIST_DATA_TYPE_INVALID",
                dataTranslate: "",
              },
              {
                field: temp.item.value,
                dataType: "string",
                regex: "",
                minLength: "",
                maxLength: "",
                message: "BILLER_FORM.FIELD_LIST_VALUE_INVALID",
                dataTranslate: "",
              }
            );
          }

          requiredFields.push(
            {
              field: temp.item.label[lang.code],
              dataType: "string",
              regex: "",
              minLength: "",
              maxLength: "",
              message: "BILLER_FORM.FIELD_LIST_LABEL_INVALID",
              dataTranslate: "",
            },
            {
              field: temp.item.message[lang.code],
              dataType: "string",
              regex: "",
              minLength: "",
              maxLength: "",
              message: "BILLER_FORM.FIELD_LIST_MESSAGE_INVALID",
              dataTranslate: "",
            }
          );

          data.fieldList[i] = {};
          for (let field of BillerForm.SAVE_DATA.FIELD_LIST) {
            data.fieldList[i][field] = temp.item[field];
          }
        }

        for (let i = 0; i < data.paymentDetail.length; i++) {
          temp.item = Object.assign({}, data.paymentDetail[i]);
          if (lang.isDefault) {
            temp.item.name = temp.item.name || {};
            requiredFields.push(
              {
                field: temp.item.value,
                dataType: "string",
                regex: "",
                minLength: "",
                maxLength: "",
                message: "BILLER_FORM.PAYMENT_DETAIL_VALUE_INVALID",
                dataTranslate: "",
              },
              {
                field: temp.item.dataType,
                dataType: "string",
                regex: "",
                minLength: "",
                maxLength: "",
                message: "BILLER_FORM.PAYMENT_DETAIL_DATA_TYPE_INVALID",
                dataTranslate: "",
              },
              {
                field: temp.item.priority,
                dataType: "number",
                regex: "",
                minLength: "",
                maxLength: "",
                message: "BILLER_FORM.PAYMENT_DETAIL_PRIORITY_INVALID",
                dataTranslate: "",
                noRequired: true,
              },
              {
                field: temp.item.inputType,
                dataType: "string",
                regex: "",
                minLength: "",
                maxLength: "",
                message: "BILLER_FORM.PAYMENT_DETAIL_INPUT_TYPE_INVALID",
                dataTranslate: "",
              }
            );
          }

          requiredFields.push({
            field: temp.item.name[lang.code],
            dataType: "string",
            regex: "",
            minLength: "",
            maxLength: "",
            message: "BILLER_FORM.PAYMENT_DETAIL_NAME_INVALID",
            dataTranslate: "",
          });
          data.paymentDetail[i] = {};
          for (let field of BillerForm.SAVE_DATA.PAYMENT_DETAIL) {
            data.paymentDetail[i][field] = temp.item[field];
          }
        }
      }
      if (type == "update")
        requiredFields.push({
          field: data.id,
          dataType: "string",
          regex: "",
          minLength: "24",
          maxLength: "24",
          message: "BILLER_FORM.PARAM_ERROR",
          dataTranslate: "",
        });
      let rs = common.validateFields(requiredFields);
      if (!rs || rs !== true) return res.json(rs);

      if (type && type == "update") {
        temp.opfEx = {
          where: { or: [{ id: data.id }], isDeleted: false },
          skip: 0,
          limit: 2,
        };
        temp.searchByName = { id: { "!=": data.id } };
        Object.values({ field: `name.${temp.langDefault.code}` }).map(
          (u) => (temp.searchByName[u] = data.name[temp.langDefault.code])
        );
        temp.opfEx.where.or.push(temp.searchByName);

        temp.exists = await BillerForm.find(temp.opfEx).meta({
          enableExperimentalDeepTargets: true,
        });
        if (
          !temp.exists ||
          !temp.exists.length ||
          (temp.exists &&
            temp.exists.length == 1 &&
            temp.exists[0].id != data.id)
        )
          return res.notFound();
        if (temp.exists && temp.exists.length > 1)
          return res.invalidParams({ message: "Biller form name existed" });
      } else {
        temp.opfEx = { where: {}, skip: 0, limit: 1 };
        Object.values({ field: `name.${temp.langDefault.code}` }).map(
          (u) => (temp.opfEx.where[u] = data.name[temp.langDefault.code])
        );
        temp.fEx = await BillerForm.find(temp.opfEx).meta({
          enableExperimentalDeepTargets: true,
        });
        if (temp.fEx && temp.fEx.length)
          return res.invalidParams({ message: "Biller form name existed" });
      }
    }
    return common.done({ data: data });
  } catch (error) {
    return res.serverError(error);
  }
}
