/**
 * BruteForceController
 *
 * @description :: Server-side logic for managing bruteforces
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
  // Dev01 - Find BruteForce (16.10)
  findBruteForce: async function (req, res) {
    try {
      let { skip, limit, status, lockType, lockEvent, isLockedAll, client } =
        req.body;
      let { user, objClient } = req.info;
      let total = 0;
      skip = skip || 0;
      limit = limit || constant.NUM_LIST_ITEM;
      let db = BruteForce.getDatastore().manager;
      let collection = db.collection(BruteForce.tableName);

      let query = {};

      if (client) query.client = client;
      if (status) query.status = status;
      if (lockType) query.lockType = lockType;
      if (isLockedAll) query.isLockedAll = isLockedAll;
      if (lockEvent) query.lockEvent = { $regex: new RegExp(lockEvent, "i") };

      total = await collection.countDocuments(query);
      let data = await collection
        .find(query)
        .skip(skip)
        .limit(limit)
        .sort({ _id: -1 })
        .toArray();
      for (let item of data) {
        item.id = item._id.toString();
        delete item._id;
      }
      return res.ok({
        data: data,
        total: total,
      });
    } catch (e) {
      res.serverError();
    }
  },
  // Dev01 - create BruteForce (16.10)

  createBruteForce: async (req, res) => {
    try {
      let {
        lockType,
        lockEvent,
        limitBy,
        isLockedAll,
        client,
        blockInputs,
        failedNotification,
        successNotification,
        lockedNotification,
      } = req.body;
      let officer = req.info.user;

      if (!lockType || !lockEvent || !client || blockInputs.length == 0)
        return res.invalidParams();

      let checkExist = await BruteForce.findOne({
        where: {
          lockEvent: lockEvent,
          client,
        },
      });
      if (checkExist) {
        return res.json(respCode.ERR_EXISTED_SECURITY_EVENT);
      }

      let data = {
        lockEvent: lockEvent,
        lockType: lockType,
        limitBy: limitBy,
        isLockedAll: isLockedAll,
        client: client,
        successNotification: successNotification || "",
        failedNotification: failedNotification || "",
        lockedNotification: lockedNotification || "",
        blockInputs: blockInputs,
        createdBy: {
          id: officer.id,
          name: officer.name,
          roles: officer.roles,
        },
      };
      await BruteForce.create(data);
      return res.ok();
    } catch (err) {
      log.logFile("BruteForceController", "createBruteForce", err.stack);
      return res.serverError();
    }
  },

  updateBruteForce: async (req, res) => {
    try {
      let {
        id,
        lockType,
        lockEvent,
        limitBy,
        isLockedAll,
        client,
        blockInputs,
        failedNotification,
        successNotification,
        lockedNotification,
      } = req.body;
      let officer = req.info.user;

      if (!lockType || !lockEvent || !client || blockInputs.length == 0)
        return res.invalidParams();

      let checkExist = await BruteForce.findOne({
        id: { "!=": id },
        lockEvent: lockEvent,
        client,
      });
      if (checkExist) return res.json(respCode.ERR_EXISTED_SECURITY_EVENT);

      let data = {
        lockEvent: lockEvent,
        lockType: lockType,
        limitBy: limitBy,
        isLockedAll: isLockedAll,
        client: client,
        successNotification: successNotification || "",
        failedNotification: failedNotification || "",
        lockedNotification: lockedNotification || "",
        blockInputs: blockInputs,
        updatedBy: {
          id: officer.id,
          name: officer.name,
          roles: officer.roles,
        },
      };
      await BruteForce.update({ id: id }, data);
      return res.ok();
    } catch (err) {
      log.logFile("BruteForceController", "createBruteForce", err.stack);
      return res.serverError();
    }
  },

  deleteBruteForce: async (req, res) => {
    try {
      let { id } = req.body;
      let { user, client } = req.info;

      if (!id) return res.badRequest();

      await BruteForce.delete({ id: id }, {});
      return res.ok();
    } catch (err) {
      log.logFile("BruteForceController", "createBruteForce", err.stack);
      return res.serverError();
    }
  },
};
