/**
 * FraudManagement.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const moment = require("moment");
const fs = require("fs");
const path = require("path");
const uuid = require("uuid");
const XlsxTemplate = require("xlsx-template");

const ObjectId = require("mongodb").ObjectId;
const apm = require("../../apmHelper");

const QUERY_CONFIG = {
  cust_projection: { kycLevel: 1, name: 1, phone: 1, occupation: 1, email: 1 }, // config các value cần lấy ở đây, field in collection customer
};

const PROJECT_FIELDS = (function () {
  let rs = {
    user: "$_id.user",
    client: "$_id.client",
    walletId: "$_id.walletId",
    _id: 0,
    "metadata.totalAmount": "$totalAmount",
    "metadata.totalTrans": "$totalTrans",
    "metadata.avgAmount": "$avgAmount",
    transRefIds: 1,
    totalAmount: 1,
    totalTrans: 1,
  };
  _.keys(QUERY_CONFIG.cust_projection).forEach((k) => {
    rs[k] = "$trans_customer." + k;
  });

  return rs;
})();

module.exports = self = {
  collectionName: "fraudmanagement",
  SCAN_STATUS: {
    NOT_SCAN: 0,
    IS_SCAN: 1,
    SCANNED: 2,
  },
  attributes: {
    user: { type: "string", required: true }, //  info user
    citizenId: { type: "string", allowNull: true }, // info user
    walletId: { type: "string", allowNull: true }, // info user -
    phone: { type: "string" }, // info user
    name: { type: "string" }, // info user
    kycLevel: { type: "number" }, // info user
    occupation: { type: "json" }, // info user
    client: { type: "string" }, // info user
    riskCode: { type: "string", defaultsTo: "" }, // R1_1, R1_2, R2_1, R2_2....
    /**
     * {
     *  totalAmount
     *  totalTrans
     *  closeBalance
     *
     * }
     */
    metadata: { type: "json" }, // info options for earch rule
    /*
    {queryString, type:[sender, receiver]}
    */
    query: { type: "json" }, // info query for earch rule
    transRefIds: { type: "json", defaultsTo: [] }, // list off transRefId in transaction, when query will select
    startDate: { type: "ref", columnType: "datetime" }, // time start query
    endDate: { type: "ref", columnType: "datetime" }, // time start query
    timeLockExpires: { type: "ref", columnType: "datetime" }, // thời gian khóa tạm thời
    status: { type: "string", defaultsTo: "active" }, // status of ops handle update record
    /**
     * case: 2 rule của 1 use được update. sẽ tính theo rule update sau cùng.
     */
    isScan: { type: "number", defaultsTo: 0 }, // điều kiện để scan mở khi có timeLockExpires. 0:not scan, 1: scan, 2: scaned
    note: { type: "string", allowNull: true }, // note for update action record
    attachFiles: { type: "json", defaultsTo: [] }, // file attach note of fraud teams. all file
    createdBy: { type: "json", defaultsTo: {} },
    updatedBy: { type: "json", defaultsTo: {} },
  },
  /*
  ! - update các câu query tương ứng với các rule
  ! params config: {
    totalAmount: number,
    servicesNotIn:[],// array of service  not in query
    servicesIn:[], // array of service in query
    nextAction: string,
     startDate: YYYY-MM-DD string,
     endDate: YYYY-MM-DD string,
     freezeTime: number,
     unitTime: string D/M/Y,
     name: string,
     riskCode: string R1_1,
     
  }
  !  Query đang sử dụng key "phone" join giữa customer - transaction.  Khi có dữ liệu hoàn chỉnh cần update lại các key join này , sử dụng code (walletId)
   
  document refer: https://neonstudio.atlassian.net/wiki/spaces/MT1/pages/7156989953/Process+Fraud
  */
  //! phase [1,2] process[-dev -test]

  //! Phase 1 -dev
  jobScanCustomerFraudRule1_1: async function (meta) {
    /**
     * Customers whose current address/work location/address according to their ID card is in a risky area
     * and whose total money received at the end of the day is ≥ 10,000 baht
     * (not including transactions received from banks and Incoming money list Average amount <=200)
     */
    //! fake data:
    //! meta.extra = await self.getCustomerInRiskyArea()
    //
    try {
      if (!meta.totalAmount) {
        return respCode.INVALID_PARAMS;
      }
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let { extra } = meta;
      if (!_.isArray(extra) || !extra.length) return respCode.INVALID_PARAMS;
      let listWalletId = extra; //filter((itx, index, arr) => arr.findIndex(ity => ity === itx) === index)
      let match = {
        "receiver.client": {
          $in: [constant.CLIENT.CUSTOMER, constant.CLIENT.MERCHANT],
        },
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
        "receiver.walletId": { $in: listWalletId },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }
      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: { walletId: "$receiver.walletId" }, // , user: '$receiver.id', client: '$receiver.client'
            totalAmount: { $sum: "$amountDetail.receiverAmount" },
            avgAmount: { $avg: "$amountDetail.receiverAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: meta.totalAmount || 10_000 },
            avgAmount: { $gt: Number(meta.avgAmount) || 200 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "receiver",
            riskCode: "R1_1",
            user: { $toString: "$trans_customer._id" },
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      console.log(error);
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule1_2: async function (meta) {
    /**
     * Customers whose current address/workplace/address according to their ID card is in a high-risk area
     * and There is a total of money out at the end of the day ≥10,000 baht(Items receiving loans from banks are not included.)
     *
     */
    //! prepare data getCustomerInRiskyArea
    try {
      if (!meta.totalAmount) return respCode.INVALID_PARAMS;
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let { extra } = meta;
      if (!_.isArray(extra) || !extra.length) return respCode.INVALID_PARAMS;
      let listWalletId = extra; //filter((itx, index, arr) => arr.findIndex(ity => ity === itx) === index)
      let match = {
        "sender.client": "customer",
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
        "sender.walletId": { $in: listWalletId },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }
      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: {
              walletId: "$sender.walletId",
              user: "$sender.id",
              client: "$sender.client",
            },
            totalAmount: { $sum: "$origAmount" },
            avgAmount: { $avg: "$origAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: meta.totalAmount || 10_000 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "sender",
            riskCode: "R1_2",
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule2_1: async function (meta) {
    /**
     * Customers with status/occupation include:
     * 1. Students/students
     *  2. Monks and priests
     * 3. Butlers and housekeepers (no occupation)
     * 4. Retired government officials.and
     * There is a list of money coming in at the end of the day ≥10,000 Baht
     * (not including incoming money items. Average amount <=200)
     */
    //! prepare func getCustomerVulnerable
    try {
      if (!meta.totalAmount) return respCode.INVALID_PARAMS;
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        log.logFile(
          "FraudManagement",
          "jobScanCustomerFraudRule2_1",
          result.message,
          { meta }
        );
        return result;
      }

      let { extra } = meta;
      if (!_.isArray(extra) || !extra.length) return respCode.INVALID_PARAMS;
      let listWalletId = extra; //filter((itx, index, arr) => arr.findIndex(ity => ity === itx) === index)

      let match = {
        "receiver.client": {
          $in: [constant.CLIENT.CUSTOMER, constant.CLIENT.MERCHANT],
        },
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
        "receiver.walletId": { $in: [...listWalletId] },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        {
          $match: { ...match },
        },
        {
          $group: {
            _id: { walletId: "$receiver.walletId" }, // , user: '$receiver.id', client: '$receiver.client'
            totalAmount: { $sum: "$amountDetail.receiverAmount" },
            totalTrans: { $sum: 1 },
            avgAmount: { $avg: "$amountDetail.receiverAmount" },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: meta.totalAmount || 10_000 },
            avgAmount: { $gt: Number(meta.avgAmount) || 200 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ["$code", "$$walletId"] },
                },
              },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "receiver",
            riskCode: "R2_1",
            user: { $toString: "$trans_customer._id" },
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule2",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule2_2: async function (meta) {
    /**
     * Customers with status/occupation include:
     * 1. Students/students
     * 2. Monks and priests
     * 3. Butlers and housekeepers (no occupation)
     * 4. Retired government officials.
     * and There is a list of money out at the end of the day ≥10,000 baht
     */
    //! prepare func getCustomerVulnerable
    try {
      if (!meta.totalAmount) return respCode.INVALID_PARAMS;
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        log.logFile(
          "FraudManagement",
          "jobScanCustomerFraudRule2_2",
          result.message,
          { meta }
        );
        return result;
      }
      let { extra } = meta;
      if (!_.isArray(extra) || !extra.length) return respCode.INVALID_PARAMS;
      let listWalletId = extra; //filter((itx, index, arr) => arr.findIndex(ity => ity === itx) === index)

      let match = {
        "sender.client": "customer",
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
        "sender.walletId": { $in: [...listWalletId] },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: {
              walletId: "$sender.walletId",
              user: "$sender.id",
              client: "$sender.client",
            },
            totalAmount: { $sum: "$origAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: meta.totalAmount || 10_000 },
            totalTrans: { $gt: 0 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              {
                $match: { $expr: { $eq: ["$code", "$$walletId"] } },
              },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "sender",
            riskCode: "R2_2",
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule2_2",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule3_1: async function (meta) {
    /**
     * Track transactions of customers who receive high-value transfers from other people's bank accounts.
     * The money transfer list at the end of the day has a total amount ≥100,000 baht
     * ( Items receiving loans from banks are not included )
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        log.logFile(
          "FraudManagement",
          "jobScanCustomerFraudRule3_1",
          result.message,
          { meta }
        );
        return result;
      }
      let match = {
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }
      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: { walletId: "$receiver.walletId" },
            totalAmount: { $sum: "$amountDetail.receiverAmount" },
            avgAmount: { $avg: "$amountDetail.receiverAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: meta.totalAmount || 100_000 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              {
                $project: {
                  ...QUERY_CONFIG.cust_projection,
                  id: { $toString: "$_id" },
                },
              },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "receiver",
            riskCode: "R3_1",
            user: { $toString: "$trans_customer._id" },
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule3_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule4_1: async function (meta) {
    /**
     * Track the transactions of customers who transfer money out with high value.
     * Money transfer list via PromptPay or the bank account at the end of the day has a total balance ≥100,000 baht
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        log.logFile(
          "FraudManagement",
          "jobScanCustomerFraudRule4_1",
          result.message,
          { meta }
        );
        return result;
      }

      let match = {
        "sender.client": "customer",
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: {
              walletId: "$sender.walletId",
              user: "$sender.id",
              client: "$sender.client",
            },
            totalAmount: { $sum: "$origAmount" },
            avgAmount: { $avg: "$origAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: meta.totalAmount || 100_000 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "sender",
            riskCode: "R4_1",
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule4_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 2
  jobScanCustomerFraudRule5_1: async function (meta) {
    /**
     * Average of incoming money and the money out each month increased 3 times by comparing with the average of incoming money items and money issued in the past 6 months(Items receiving loans from banks are not included.)
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let query = null;
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule5_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule6_1: async function (meta) {
    /**
     * Total money in during 11PM - 5AM ≥ 10,000 baht (Excluding Bank)
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        log.logFile(
          "FraudManagement",
          "jobScanCustomerFraudRule6_1",
          result.message,
          { meta }
        );
        return result;
      }
      /* 23h - 5h */
      let startDate = meta.startDate;
      meta.startDate = moment(startDate).subtract(1, "hours").toDate();
      meta.endDate = moment(startDate).add(5, "hours").toDate();
      let match = {
        "receiver.client": {
          $in: [constant.CLIENT.CUSTOMER, constant.CLIENT.MERCHANT],
        },
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }
      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: { walletId: "$receiver.walletId" }, //, user: '$receiver.id', client: '$receiver.client'
            totalAmount: { $sum: "$amountDetail.receiverAmount" },
            avgAmount: { $avg: "$amountDetail.receiverAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: meta.totalAmount || 10_000 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "receiver",
            riskCode: "R6_1",
            user: { $toString: "$trans_customer._id" },
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule6_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule6_2: async function (meta) {
    /**
     * Total money out during 11PM - 5AM ≥ 10,000 baht (Excluding transfer to bank)
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      /* 23h - 5h */
      let startDate = meta.startDate;
      meta.startDate = moment(startDate).subtract(1, "hours").toDate();
      meta.endDate = moment(startDate).add(5, "hours").toDate();

      let match = {
        "sender.client": "customer",
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: {
              walletId: "$sender.walletId",
              user: "$sender.id",
              client: "$sender.client",
            },
            totalAmount: { $sum: "$origAmount" },
            avgAmount: { $avg: "$origAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: meta.totalAmount || 10_000 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "sender",
            riskCode: "R6_2",
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule6_2",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule6_3: async function (meta) {
    /**
     * Conduct transactions during the night (11:00 p.m. - 5:00 a.m.)
     * and There are money out transactions only for bulk transfers.
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        log.logFile(
          "FraudManagement",
          "jobScanCustomerFraudRule6_3",
          result.message,
          { meta }
        );
        return result;
      }
      /* 23h - 5h */
      let startDate = meta.startDate;
      meta.startDate = moment(startDate).subtract(1, "hours").toDate();
      meta.endDate = moment(startDate).add(5, "hours").toDate();

      let match = {
        "sender.client": "customer",
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: {
              walletId: "$sender.walletId",
              user: "$sender.id",
              client: "$sender.client",
            },
            totalAmount: { $sum: "$origAmount" },
            avgAmount: { $avg: "$origAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: { totalTrans: { $gt: 0 } },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "sender",
            riskCode: "R6_3",
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule6_3",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 2:cronjob chạy vào cuối tháng
  jobScanCustomerFraudRule7_1: async function (meta) {
    /**
     * Listed as a high-risk person according to the AMLO office's list.
     * and There is a list of total money coming in at the end of the month ≥ 30,000 baht
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let match = {
        "receiver.client": "customer",
        createdAt: {
          $gte: moment(meta.startDate)
            .subtract(1, "month")
            .startOf("month")
            .toDate(),
          $lte: moment(meta.startDate)
            .subtract(1, "month")
            .endOf("month")
            .toDate(),
        },
        status: "done",
      };
      if (_.isArray(meta.services) && meta.services.length) {
        match.service = { $nin: meta.services };
      }
      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: {
              walletId: "$receiver.walletId",
              user: "$receiver.id",
              client: "$receiver.client",
            },
            totalAmount: { $sum: "$amountDetail.receiverAmount" },
            totalTrans: { $sum: 1 },
          },
        },
        {
          $match: {
            totalAmount: { $gte: Number(meta.totalAmount || 30000) },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { cusW: "$_id.walletId" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      {
                        $in: ["$kycLevel", [3]],
                      },
                      {
                        $eq: ["$walletId", "$$cusW"],
                      },
                    ],
                  },
                },
              },
              {
                $project: {
                  phone: 1,
                  walletId: 1,
                  occupation: 1,
                  citizenId: 1,
                  name: 1,
                  _id: 0,
                  kycLevel: 1,
                },
              },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            user: "$_id.user",
            walletId: "$_id.walletId",
            client: "$_id.client",
            phone: "$trans_customer.phone",
            name: "$trans_customer.name",
            code: "$trans_customer.code",
            citizenId: "$trans_customer.citizenId",
            kycLevel: "$trans_customer.kycLevel",
            "metadata.totalAmount": "$totalAmount",
            "metadata.totalTrans": "$totalTrans",
            occupation: "$trans_customer.occupation",
            totalAmount: 1,
            totalTrans: 1,
            type: "receiver",
            _id: 0,
            riskCode: "R7_1",
          },
        },
      ];
      //.explain('executionStats')
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule7_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 2
  jobScanCustomerFraudRule7_2: async function (meta) {
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let match = {
        "sender.client": "customer",
        createdAt: {
          $gte: moment(meta.startDate)
            .subtract(1, "month")
            .startOf("month")
            .toDate(),
          $lte: moment(meta.startDate)
            .subtract(1, "month")
            .endOf("month")
            .toDate(),
        },
        status: "done",
      };
      if (_.isArray(meta.services) && meta.services.length) {
        match.service = { $nin: meta.services };
      }
      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: {
              walletId: "$sender.walletId",
              user: "$sender.id",
              client: "$sender.client",
            },
            totalAmount: { $sum: "$origAmount" },
            totalTrans: { $sum: 1 },
          },
        },
        {
          $match: {
            totalAmount: { $gte: Number(meta.totalAmount || 30000) },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { cusW: "$_id.walletId" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      {
                        $in: ["$kycLevel", [3]],
                      },
                      {
                        $eq: ["$walletId", "$$cusW"],
                      },
                    ],
                  },
                },
              },
              {
                $project: {
                  phone: 1,
                  walletId: 1,
                  occupation: 1,
                  citizenId: 1,
                  name: 1,
                  _id: 0,
                  kycLevel: 1,
                },
              },
            ],
            as: "trans_customer",
          },
        },

        { $unwind: "$trans_customer" },
        {
          $project: {
            user: "$_id.user",
            walletId: "$_id.walletId",
            client: "$_id.client",
            phone: "$trans_customer.phone",
            name: "$trans_customer.name",
            code: "$trans_customer.code",
            citizenId: "$trans_customer.citizenId",
            kycLevel: "$trans_customer.kycLevel",
            "metadata.totalAmount": "$totalAmount",
            "metadata.totalTrans": "$totalTrans",
            occupation: "$trans_customer.occupation",
            totalAmount: 1,
            totalTrans: 1,
            type: "sender",
            _id: 0,
            riskCode: "R7_2",
          },
        },
      ];
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule7_2",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule8_1: async function (meta) {
    /**
    Total Money in and out >= 5000 baht 

Remaining balance EOD <= 50 baht
    */
    //! add func prepare getBalanceLessThanOrEquivalent_50
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }

      let { extra } = meta;
      if (!_.isArray(extra) || !extra.length) return respCode.INVALID_PARAMS;
      let listWalletId = extra; //filter((itx, index, arr) => arr.findIndex(ity => ity === itx) === index)

      let match = {
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
      };

      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        {
          $match: { ...match },
        },
        {
          $facet: {
            SENDER: [
              { $match: { "sender.walletId": { $in: [...listWalletId] } } },
              {
                $group: {
                  _id: {
                    walletId: "$sender.walletId",
                    user: "$sender.id",
                    client: "$sender.client",
                  },
                  totalAmount: { $sum: "$origAmount" },
                  totalTrans: { $sum: 1 },
                  transRefIds: { $push: "$transRefId" },
                },
              },
            ],
            RECEIVER: [
              { $match: { "receiver.walletId": { $in: [...listWalletId] } } },
              {
                $group: {
                  _id: {
                    walletId: "$receiver.walletId",
                    user: "$receiver.id",
                    client: "$receiver.client",
                  },
                  totalAmount: {
                    $sum: "$amountDetail.receiverAmount",
                  },
                  totalTrans: { $sum: 1 },
                  transRefIds: { $push: "$transRefId" },
                },
              },
            ],
          },
        },
        { $project: { RESULT: { $concatArrays: ["$SENDER", "$RECEIVER"] } } },
        { $unwind: "$RESULT" },
        { $replaceRoot: { newRoot: "$RESULT" } },
        {
          $group: {
            _id: {
              walletId: "$_id.walletId",
              user: "$_id.user",
              client: "$_id.client",
            },
            totalAmount: { $sum: "$totalAmount" },
            totalTrans: { $sum: "$totalTrans" },
            transList: { $addToSet: "$transRefIds" },
          },
        },
        { $match: { totalAmount: { $gte: Number(meta.totalAmount) || 5000 } } },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "sender|receiver",
            riskCode: "R8_1",
            transRefIds: {
              $reduce: {
                input: "$transList",
                initialValue: [],
                in: { $concatArrays: ["$$value", "$$this"] },
              },
            },
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule8_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule8_2: async function (meta) {
    /**
     * Total number of transactions in and out >= 30 times Average amount > 200
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }

      let match = {
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        {
          $match: { ...match },
        },
        {
          $facet: {
            SENDER: [
              {
                $group: {
                  _id: {
                    walletId: "$sender.walletId",
                    user: "$sender.id",
                    client: "$sender.client",
                  },
                  totalAmount: { $sum: "$origAmount" },
                  totalTrans: { $sum: 1 },
                  transRefIds: { $push: "$transRefId" },
                },
              },
            ],
            RECEIVER: [
              {
                $group: {
                  _id: {
                    walletId: "$receiver.walletId",
                    user: "$receiver.id",
                    client: "$receiver.client",
                  },
                  totalAmount: { $sum: "$amountDetail.receiverAmount" },
                  totalTrans: { $sum: 1 },
                  transRefIds: { $push: "$transRefId" },
                },
              },
            ],
          },
        },
        { $project: { RESULT: { $concatArrays: ["$SENDER", "$RECEIVER"] } } },
        { $unwind: "$RESULT" },
        { $replaceRoot: { newRoot: "$RESULT" } },
        {
          $group: {
            _id: {
              walletId: "$_id.walletId",
              user: "$_id.user",
              client: "$_id.client",
            },
            totalAmount: { $sum: "$totalAmount" },
            totalTrans: { $sum: "$totalTrans" },
            transList: { $addToSet: "$transRefIds" },
          },
        },
        {
          $addFields: {
            avgAmount: { $divide: ["$totalAmount", "$totalTrans"] },
          },
        },
        {
          $match: {
            totalTrans: { $gte: Number(meta.totalTrans) || 30 },
            avgAmount: { $gt: Number(meta.avgAmount) || 200 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "sender|receiver",
            riskCode: "R8_2",
            transRefIds: {
              $reduce: {
                input: "$transList",
                initialValue: [],
                in: { $concatArrays: ["$$value", "$$this"] },
              },
            },
          },
        },
      ];

      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule8_2",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule9_1: async function (meta) {
    /**
     * Being a high-risk customer (KYC level = 3)
     * and There is a list of total money entered at the end of the day ≥10,000 baht
     * (Items receiving loans from banks are not included.)
     */
    //! func prepare getCustomerKycLevel3
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let { extra } = meta;
      if (!_.isArray(extra) || !extra.length) return respCode.INVALID_PARAMS;
      let listWalletId = extra;

      let match = {
        "receiver.client": {
          $in: [constant.CLIENT.CUSTOMER, constant.CLIENT.MERCHANT],
        },
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
        "receiver.walletId": { $in: listWalletId },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: { walletId: "$receiver.walletId" }, // , user: '$receiver.id', client: '$receiver.client'
            totalAmount: { $sum: "$amountDetail.receiverAmount" },
            avgAmount: { $avg: "$amountDetail.receiverAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: Number(meta.totalAmount) || 10_000 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "receiver",
            riskCode: "R9_1",
            user: { $toString: "$trans_customer._id" },
          },
        },
      ];
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule9_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 1 -dev
  jobScanCustomerFraudRule9_2: async function (meta) {
    /**
     * Being a high-risk customer (KYC level = 3)
     * and There is a total of money out at the end of the day ≥10,000 baht
     * (Items receiving loans from banks are not included.)
     *
     */
    //! func prepare getCustomerKycLevel3
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let { extra } = meta;
      if (!_.isArray(extra) || !extra.length) return respCode.INVALID_PARAMS;
      let listWalletId = extra;

      let match = {
        "sender.client": "customer",
        createdAt: {
          $gte: meta.startDate,
          $lte: meta.endDate,
        },
        status: "done",
        transType: { $nin: ["non-trans"] },
        "sender.walletId": { $in: listWalletId },
      };
      if (_.isArray(meta.servicesNotIn) && meta.servicesNotIn.length) {
        match.service = { $nin: meta.servicesNotIn };
      } else if (meta.servicesNotIn && typeof meta.servicesNotIn === "string") {
        match.service = { $nin: meta.servicesNotIn.split(",") };
      }
      if (_.isArray(meta.servicesIn) && meta.servicesIn.length) {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn,
        });
      } else if (meta.servicesIn && typeof meta.servicesIn === "string") {
        match.service = Object.assign(match.service || {}, {
          $in: meta.servicesIn.split(","),
        });
      }

      let query = [
        { $match: { ...match } },
        {
          $group: {
            _id: {
              walletId: "$sender.walletId",
              user: "$sender.id",
              client: "$sender.client",
            },
            totalAmount: { $sum: "$origAmount" },
            avgAmount: { $avg: "$origAmount" },
            totalTrans: { $sum: 1 },
            transRefIds: { $addToSet: "$transRefId" },
          },
        },
        {
          $match: {
            totalAmount: { $gte: Number(meta.totalAmount) || 10_000 },
          },
        },
        {
          $lookup: {
            from: "customer",
            let: { walletId: "$_id.walletId" },
            pipeline: [
              { $match: { $expr: { $eq: ["$code", "$$walletId"] } } },
              { $project: { ...QUERY_CONFIG.cust_projection } },
            ],
            as: "trans_customer",
          },
        },
        { $unwind: "$trans_customer" },
        {
          $project: {
            ...PROJECT_FIELDS,
            type: "sender",
            riskCode: "R9_2",
          },
        },
      ];
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule9_2",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 2
  jobScanCustomerFraudRule10_1: async function (meta) {
    /**
     * "Retrieve customer information that has been transferred into the destination account.
     * or duplicate account name, number of customers >= 3 customer id
     * List micropay wallets who were transfered out >= X times to the same firstname and lastname destination account in a day, then reset count."
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let query = [
        {
          $match: {
            createdAt: {
              $gte: meta.startDate,
              $lte: meta.endDate,
            },
            "sender.client": constant.CLIENT.CUSTOMER,
          },
        },
        {
          $group: {
            _id: {
              code: "$sender.code",
              name: "$sender.name",
              ReceiverCustomerWalletId: "$receiver.code",
              ReceiverCustomerName: "$receiver.name",
              ReceiverCustomerPhone: "$receiver.phone",
              ReceiverCustomerId: "$receiver.id",
            },
            totalAmount: { $sum: "$amount" },
            totalTrans: { $sum: 1 },
            user: { $last: `$sender.id` },
            citizenId: { $last: `$sender.citizenId` },
            phone: { $last: `$sender.phone` },
            client: { $last: `$sender.client` },
          },
        },
        {
          $match: {
            totalTrans: { $gte: 3 },
          },
        },

        {
          $project: {
            _id: 0,
            code: "$_id.code",
            totalTrans: 1,
            totalAmount: 1,
            name: "$_id.name",
            user: 1,
            phone: 1,
            citizenId: 1,
            client: 1,
            "receiver.code": "$_id.ReceiverCustomerWalletId",
            "receiver.name": "$_id.ReceiverCustomerName",
            "receiver.phone": "$_id.ReceiverCustomerPhone",
            "receiver.id": "$_id.ReceiverCustomerId",
          },
        },
      ];

      let rs = await doAction(
        query,
        {
          ...meta,
          ruleMapping: "R10_1",
        },
        "transaction"
      );
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule10_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! Phase 2
  jobScanCustomerFraudRule11_1: async function (meta) {
    /**
     * Retrieve customer information with incoming and outgoing money transactions. within 5 minutes
  cumulative amount ≥ 10,000
    */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let query = null;
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule11_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! check portal admin
  jobScanCustomerFraudRule12_1: async function (meta) {
    /**
     * Retrieve data for each customer who received money, amount <=5 baht per transaction.
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let query = null;
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule12_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! check portal admin
  jobScanCustomerFraudRule13_1: async function (meta) {
    /**
     * Pull up top-up customers using credit accounts. or receive a transfer of credit disbursement and there is a withdrawal amount >=10,000 baht per transaction and there is a transaction to transfer money out to an account that is not the same name-surname as the wallet owner.
     *
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let query = null;
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule13_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  //! remove
  jobScanCustomerFraudRule14_1: async function (meta) {
    /**
     * Retrieve information about customers who use wallets outside of Thailand.
     */
    try {
      let result = await validateAndMappingData(meta);
      if (result.err !== respCode.OK.err) {
        return result;
      }
      let query = null;
      let rs = await doAction(query, meta, "transaction");
      return rs;
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "jobScanCustomerFraudRule14_1",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },

  jobSendEmailReportFraud: async function () {
    try {
      //! fake
      let startDay = moment().startOf("day").toDate();
      const collFraud = mongoConnector
        .getClient()
        .db(mongoConnector.getClient().s.options.dbName)
        .collection(FraudManagement.collectionName);
      const query = [
        {
          $match: {
            createdAt: {
              $gte: startDay,
              $lte: moment().toDate(),
            },
          },
        },
        {
          $group: {
            _id: "$riskCode",
            total: { $sum: 1 },
            startDate: { $last: "$startDate" },
            endDate: { $last: "$endDate" },
          },
        },
      ];
      let listRiskCode = await collFraud.aggregate(query).toArray();
      if (!listRiskCode?.length) return respCode.NOT_FOUND;
      for (let item of listRiskCode) {
        let riskCode = item._id;
        let result = await collFraud
          .find({
            riskCode: riskCode,
            createdAt: { $gte: startDay, $lte: moment().toDate() },
          })
          .toArray();

        let rs = await generateReport(result, {
          // ...meta,
          riskCode,
          template: "FraudManagement-report-dd",
          type: "dailyFraudReport",
          owner: "fraud",
          name: `Report fraud for-${riskCode}-`,
          startDate: item.startDate,
          endDate: item.endDate,
          createdBy: { name: "System" },
        });
      }
    } catch (error) {
      log.logFile("FraudManagement", "jobSendEmailReportFraud", error.message);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },

  getListFrauds: async function (options) {
    try {
      let {
        walletId,
        name,
        phone,
        startDate,
        endDate,
        riskCode,
        skip,
        limit,
        selectedItems = [],
        isExport = false,
      } = options;
      skip = skip || 0;
      limit = limit || constant.NUM_LIST_ITEM;
      let count = 0,
        query = {};
      if (walletId) query.walletId = walletId;
      if (phone) query.phone = phone;
      if (riskCode) query.riskCode = riskCode;
      if (name) query.name = { $regex: new RegExp(name, "i") };
      if (startDate) {
        query.createdAt = { $gte: moment(startDate).startOf("day").toDate() };
      }
      if (endDate) {
        query.createdAt = {
          $lte: moment(endDate).endOf("day").toDate(),
          ...query.createdAt,
        };
      }
      let collection = FraudManagement.getDatastore().manager.collection(
        FraudManagement.tableName
      );
      let data = [];
      if (isExport && selectedItems.length) {
        query = {
          _id: { $in: selectedItems.map((id) => ObjectId(id)) },
        };
        count = selectedItems.length;
      } else {
        count = await collection.countDocuments({ ...query });
        if (!count)
          return { ...respCode.OK, total: 0, data: [], hasMore: false };
      }
      data = await collection
        .find(query)
        .skip(skip)
        .limit(limit)
        .sort({ _id: -1 })
        .toArray();

      let listId = _.uniqBy(data, "walletId").map((x) => x.walletId);
      let listCus = await Customer.find({ code: listId }).select([
        "id",
        "phone",
        "name",
        "email",
      ]);
      let listDocument = await UserDocument.find({
        user: data.map((x) => x.user),
        client: constant.CLIENT.CUSTOMER,
        status: UserDocument.STATUS.APPROVED,
        //  state: UserDocument.STATE.APPROVAL tạm thời off do thiếu field state trong userdocument
        //  }).select(['id', 'user', 'walletId', 'phone', 'occupation']) off field occupation thiếu field occupation trong userdocument
      }).select(["id", "user", "walletId", "phone"]);

      for (let item of data) {
        item.id = item._id.toString();
        let obj = listCus.find((x) => x.id == item.user) || {};
        let usedoc = listDocument.find((x) => x.user == item.user) || {};
        item.name = obj.name || item.name;
        item.occupation = {
          name: usedoc.occupation,
        };
        item.email = obj.email;
        delete item._id;
      }
      return {
        ...respCode.OK,
        total: count,
        data,
        hasMore: data.length >= limit,
      };
    } catch (error) {
      log.logFile("FraudManagement", "getListFrauds", "Error" + error.message);
      return { ...respCode.INTERNAL_SERVER_ERROR };
    }
  },

  getTransactionWithFraudId: async function (options) {
    try {
      let { id, skip, limit } = options;
      skip = skip || 0;
      limit = limit || constant.NUM_LIST_ITEM;
      if (!id) return respCode.INVALID_PARAMS;

      let record = await FraudManagement.findOne({ id: id });
      if (!record || !(record.transRefIds || []).length)
        return respCode.NOT_FOUND;

      /**
       * @description tạm thời off 1 số field do chưa có field trong collection
       */
      // let selects = ['id', 'phone', 'code', 'name', 'firstName', 'lastName', 'email', 'currentContact', 'workingContact', 'merchantContact', 'status', 'type']
      let selects = ["id", "phone", "code", "name", "email", "status", "type"];
      let userInfo = await sails.models[record.client]
        .findOne({ code: record.walletId })
        .select(selects);
      if (!userInfo) return respCode.NOT_FOUND;
      if (record.client === "merchant" && userInfo.type === "individual") {
        let customer = await Customer.findOne({ code: record.walletId }).select(
          ["firstName_en", "lastName_en", "kycLevel"]
        );
        if (!customer) return respCode.NOT_FOUND;
        userInfo = { ...userInfo, ...customer };
      }

      let document = await UserDocument.find({
        user: userInfo.id,
        status: UserDocument.STATUS.APPROVED,
        // state: UserDocument.STATE.APPROVAL, tạm thời off do thiếu field state trong userdocument
      }).limit(1);
      document = (document?.length && document[0]) || {};
      userInfo.occupation = document.occupation;
      userInfo.lat = document.agent?.lat;
      userInfo.long = document.agent?.long;

      let presentAddress = "";
      let workAddress = "";
      let formula = [
        "unitNo",
        "soi",
        "township.name",
        "district.name",
        "province.name",
        "township.postcode",
      ];
      formula.forEach((key, index) => {
        presentAddress +=
          _.get(userInfo, `currentContact.${key}`, "") +
          `${index === formula.length - 1 ? "" : ", "}`;
        workAddress +=
          _.get(userInfo, `merchantContact.${key}`, "") +
          `${index === formula.length - 1 ? "" : ", "}`;
      });

      userInfo.presentAddress = presentAddress; //currentContact
      userInfo.workAddress = workAddress; // merchantContact ( unitNo + soi + township.name + district.name + province.name + township.postcode

      const collection = Transaction.getDatastore().manager.collection(
        Transaction.tableName
      );
      let listTrans = await collection
        .find({ transRefId: { $in: record.transRefIds } })
        .skip(skip)
        .limit(limit)
        .sort({ _id: -1 })
        .toArray();

      let data = [];
      let configReference = {
        sender: "origAmount",
        receiver: "amountDetail.receiverAmount",
      };
      let listDeviceID = _.uniqBy(
        listTrans.map((x) => x.refFields.DEVICEID).filter((x) => x),
        (y) => y
      );
      let listDevice = await Device.find({
        deviceId: listDeviceID,
        client: constant.CLIENT.CUSTOMER,
      }).select(["id", "deviceId", "deviceName"]);

      for (let item of listTrans) {
        item.id = item._id.toString();
        delete item._id;

        let condition =
          configReference[record.query?.type] ||
          (record.user == _.get(item, "sender.id", "null")
            ? configReference["sender"]
            : configReference["receiver"]);
        item.amountRealM = _.get(item, condition, 0);
        item.condition = condition;
        item.client = _.get(item, "sender.client", "--");
        item.deviceName =
          _.find(listDevice, (x) => x.deviceId == item.refFields.DEVICEID)
            ?.deviceName || "--";
        let obj = common.filterDataPublicFields(item, false, [
          ...Transaction.PUBLIC_FIELDS,
          "amountRealM",
          "updatedAt",
          "client",
          "deviceName",
        ]);
        data.push({ ...obj });
      }

      return {
        ...respCode.OK,
        data,
        record,
        total: (record.metadata || {}).totalTrans,
        userInfo,
        link: _.get(
          Config.data,
          "AMAZONE_S3.subConfigs.LINK_STATIC.value",
          null
        ),
        BUCKET_UPLOAD: _.get(
          Config.data,
          "AMAZONE_S3.subConfigs.BUCKET_UPLOAD_FRAUD.value",
          null
        ),
      };
    } catch (error) {
      log.logFile(
        "FraudManagement",
        "getTransactionWithFraudId",
        error.message
      );
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },

  //! not use
  jobUnFreezeCustomer: async () => {
    try {
      let customers = await Customer.find({
        status: constant.STATUS.FREEZE,
        timeLockExpires: { "<=": new Date() },
      });
      if (!customers?.length) {
        console.log("jobUnFreezeCustomer", "No customers to unfreeze");
        return respCode.NOT_FOUND;
      }
      let promiseAll = [];
      for (let customer of customers) {
        promiseAll.push(
          new Promise(async (resolve, reject) => {
            let rs = await Customer.updateOne({ _id: customer.id })
              .set({ status: constant.STATUS.ACTIVE })
              .catch((e) => {
                reject({ ...respCode.ERR_CUSTOM_ERROR, message: e?.message });
              });
            resolve({
              ...respCode.OK,
              data: { id: rs.id, phone: rs.id, status: rs.status },
            });
          })
        );
      }
      let result = await Promise.all(promiseAll);
      console.log("jobUnFreezeCustomer", result);
      // trigger log

      // notification to fraud team (if need)

      return { ...respCode.OK, data: result };
    } catch (error) {
      log.logFile("Customer", "jobUnFreezeCustomer", error.stack);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },

  jobAutoUnLockFraud: async () => {
    try {
      let listFraud = await FraudManagement.find({
        status: { "!=": constant.STATUS.ACTIVE },
        isScan: FraudManagement.SCAN_STATUS.IS_SCAN,
        client: constant.CLIENT.CUSTOMER,
        timeLockExpires: { "<=": new Date() },
      }).select(["id", "user", "status", "client"]);
      if (!listFraud.length) return respCode.NOT_FOUND;

      for (const item of listFraud) {
        await Customer.changeStatusCustomerACID(
          item.user,
          constant.STATUS.ACTIVE,
          {}
        );
        await FraudManagement.updateOne(
          { id: item.id },
          { isScan: FraudManagement.SCAN_STATUS.SCANNED }
        );
      }
      console.log("Done");
      return respCode.OK;
    } catch (error) {
      log.logFile("FraudManagement", "jobUnLockFraud", error.stack);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
};

function validateAndMappingData(meta) {
  try {
    if (!meta.riskCode || !meta.name) {
      log.logFile(
        "FraudManagement",
        "validateAndMappingData",
        "Missing params input",
        { meta }
      );
      return respCode.INVALID_PARAMS;
    }

    meta.totalAmount = Number(meta.totalAmount || 0);
    if (
      !meta.startDate ||
      (meta.startDate && !moment(meta.startDate).isValid())
    ) {
      meta.startDate = moment().subtract(1, "day").startOf("day").toDate();
    }
    if (!meta.endDate || (meta.endDate && !moment(meta.endDate).isValid())) {
      meta.endDate = moment().subtract(1, "day").endOf("day").toDate();
    }
    meta.startDate = moment(meta.startDate).startOf("day").toDate();
    meta.endDate = moment(meta.endDate).endOf("day").toDate();

    return respCode.OK;
  } catch (error) {
    log.logFile("FraudManagement", "validateAndMappingData", error.message);
    return respCode.INTERNAL_SERVER_ERROR;
  }
}

async function doAction(query, meta, collection = "transaction") {
  try {
    // run query
    if (!query) {
      console.log(
        "=======================================================================",
        meta
      );
      return respCode.INVALID_PARAMS;
    }
    // console.log('query===========>', JSON.(query));
    let result = await runQuery(query, { riskCode: meta.riskCode }, collection);
    if (result.err !== respCode.OK.err) {
      return result;
    }
    console.log("result:::data", meta.riskCode, (result.data || []).length);
    result = result.data; // assign result

    // Perform operations with the fraud list if need
    if (
      meta.nextAction &&
      ACTION_FUNC[meta.nextAction] &&
      "function" == typeof ACTION_FUNC[meta.nextAction]
    ) {
      await ACTION_FUNC[meta.nextAction](result, meta);
    }
    // create data to fraud managment
    await recordDataToFraudManagment(result, meta, query);
    return respCode.OK;
    /***
     *! đoạn này sẽ gửi email khi quét xong dữ liệu. (nếu chạy nhiều job 1 rule thì sẽ thành nhiều email gửi 1 rule)
     *! Sẽ chuyển sang V1. sẽ có 1 job chạy gửi email riêng sau khi quét xong toàn bộ. mỗi rule sẽ gửi 1 email.
     *
     *
     */
  } catch (error) {
    log.logFile("FraudManagement", "doAction", error.message);
    return respCode.INTERNAL_SERVER_ERROR;
  }
}

async function runQuery(query, { riskCode }, collection = "transaction") {
  try {
    const coll = mongoConnector
      .getClient()
      .db(mongoConnector.getClient().s.options.dbName)
      .collection(collection.toLowerCase());

    let span = apm.startSpan("Run query fraud", "query database");
    let result = await coll.aggregate(query, { allowDiskUse: true }).toArray();
    if (span !== null) span.end();

    return { ...respCode.OK, data: result };
  } catch (error) {
    console.log("FraudManagement_runQuery", riskCode);
    log.logFile("FraudManagement", "runQuery", error.message);
    return respCode.INTERNAL_SERVER_ERROR;
  }
}

async function recordDataToFraudManagment(data, meta, query) {
  try {
    if (!(data || []).length) return respCode.INVALID_PARAMS;
    let queryString = "";
    let dataIRecord = _.cloneDeep(data);
    while (dataIRecord.length) {
      let recordInBatch = dataIRecord.splice(0, 500);
      let valuesToCreate = [];
      for (let i = 0, len = recordInBatch.length; i < len; i++) {
        let item = recordInBatch[i];
        let obj = {
          user: item.user,
          phone: item.phone,
          name: item.name,
          email: item.email,
          kycLevel: item.kycLevel,
          client: item.client || meta.client || constant.CLIENT.CUSTOMER,
          walletId: item.walletId,
          citizenId: item.citizenId,
          occupation: item.occupation,
          metadata: {
            totalTrans: item.totalTrans,
            totalAmount: item.totalAmount,
            ...item.metadata,
            closeBalance: item.closeBalance,
          },
          query: {
            queryString,
            type: item.type,
          }, // lưu để sau này find các transaction theo điều kiện
          startDate: moment(meta.startDate).toDate(),
          endDate: moment(meta.endDate).toDate(),
          riskCode: item.riskCode || meta.riskCode,
          transRefIds: item.transRefIds, // lưu để sau này find các transaction theo transRefId
        };
        if (meta.ruleMapping && meta.ruleMapping == "R10_1") {
          obj.metadata.receiver = item.receiver || {};
        }
        valuesToCreate.push(obj);
      }
      await FraudManagement.createEach(valuesToCreate);
    }
    return respCode.OK;
  } catch (error) {
    log.logFile(
      "FraudManagement",
      "recordDataToFraudManagment",
      "ERROR",
      error.message
    );
    return respCode.INTERNAL_SERVER_ERROR;
  }
}

async function generateReport(data = [], options = {}) {
  let recordId;
  try {
    if (!data.length) return respCode.INVALID_PARAMS;
    let upload = await fillReportDataAndUpload(
      {
        startDate: moment(options.startDate).format("YYYY-MM-DD HH:mm:ss"),
        endDate: moment(options.endDate).format("YYYY-MM-DD HH:mm:ss"),
        riskCode: options.riskCode,
        name: options.name,
        list: data,
      },
      options.template || "FraudManagement-report-dd"
    );
    // console.log('Upload fraud:', upload);
    //! need config email receiver notification
    let valueConfig = {
      email: (
        Config.data.NOTIFICATION.subConfigs.FRAUD_TEAMS_EMAIL || { value: [] }
      ).value,
      name: `Report_fraud_from ${moment(options.startDate).format(
        "YYYY-MM-DD HH:mm:ss"
      )} to ${moment(options.endDate).format(
        "YYYY-MM-DD HH:mm:ss"
      )} riskCode: ${options.riskCode}`,
    };

    let ntfCode = "",
      dataSend = {};
    try {
      if (upload) {
        //! config: AMAZONE_S3 :  BUCKET_REPORT_FRAUD
        //! config: NOTIFICATION :  GEN_FRAUD_REPORT_DONE -- template ntf id success
        //! config: NOTIFICATION :  GEN_FRAUD_REPORT_FAILED  - template ntf id failed
        ntfCode = (
          Config.data.NOTIFICATION.subConfigs?.GEN_FRAUD_REPORT_DONE || {}
        ).value;
        dataSend = {
          name: valueConfig.name /* check name user receiver email */,
          linkDowload: upload.Location,
          dateTime: moment().format("YYYY-MM-DD"),
          reportName: options.name,
          riskCode: options.riskCode,
        };
      } else {
        ntfCode = (
          Config.data.NOTIFICATION.subConfigs.GEN_FRAUD_REPORT_FAILED || {}
        ).value;
        dataSend = {
          name: valueConfig.name /* check name user receiver email */,
          dateTime: moment().format("YYYY-MM-DD"),
          reportName: options.name,
          riskCode: options.riskCode,
        };
      }
    } catch (error) {}

    if (ntfCode) {
      let ntfTemplate = await Notification.findOne({ code: ntfCode });
      if (ntfTemplate) {
        for (const email of valueConfig.email) {
          Notification.pushTemplateToSingleUser({
            templateId: ntfTemplate.id,
            user: { email },
            data: dataSend,
          })
            .then((rs) => {})
            .catch((err) => {});
        }
      }
    }

    return { ...respCode.OK, data: upload };
  } catch (error) {
    log.logFile("FraudManagement", "generateReport", error.message);
    return respCode.INTERNAL_SERVER_ERROR;
  }
}

let ACTION_FUNC = {
  freezeCustomerFraud,
};
async function freezeCustomerFraud(data, meta) {
  try {
    return respCode.OK;
  } catch (error) {
    log.logFile("FraudManagement", "updateCustomerFraud", error.message);
    return respCode.INTERNAL_SERVER_ERROR;
  }
}

async function fillReportDataAndUpload(
  reportData,
  templateName,
  retryCount = 0
) {
  console.log("retry :", retryCount);
  return new Promise((resolve, reject) => {});
}
