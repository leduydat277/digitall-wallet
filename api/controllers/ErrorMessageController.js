/**
 * ErrorMessageController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

let self = (module.exports = {
  refreshCache: (req, res) => {
    pubsub.publish("REFRESH_ERROR_MESSAGE", {});
    res.ok({ timestamp: new Date().toString() });
  },

  getListErrorMessage: async (req, res) => {
    try {
      let { message, skip, limit, languageEn, languagePt, languageTet } =
        req.body;
      skip = skip || 0;
      limit = limit || constant.NUM_LIST_ITEM;
      let count = 0,
        query = {};
      if (message) query.message = { contains: message };
      if (languageEn) query["language.en"] = { contains: languageEn };
      if (languagePt) query["language.pt"] = { contains: languagePt };
      if (languageTet) query["language.tet"] = { contains: languageTet };
      count = await ErrorMessage.count(query).meta({
        enableExperimentalDeepTargets: true,
      });
      if (!count) return res.ok({ data: [], total: 0 });
      let listMessage = await ErrorMessage.find(query)
        .skip(skip)
        .limit(limit)
        .sort({ id: -1 })
        .meta({ enableExperimentalDeepTargets: true });
      return res.ok({
        data: listMessage,
        total: count,
        hasMore: listMessage.length >= limit,
      });
    } catch (error) {
      return res.serverError();
    }
  },

  createErrorMessage: async (req, res) => {
    try {
      let { message, language } = req.body;
      let { user, client } = req.info;
      if (!message || !language?.en || !language.pt || !language.tet)
        return res.invalidParams();
      let oldMessage = await ErrorMessage.find({
        message: message.trim(),
      }).limit(1);
      if (oldMessage && oldMessage.length > 0)
        return res.error(respCode.ERROR_MESSAGE_HAS_EXISTED);
      let errorMessage = await ErrorMessage.create({
        message,
        language,
        createdBy: {
          name: user.name,
          email: user.email,
          client: client.code,
          code: user.code,
          phone: user.phone,
        },
      });
      if (!errorMessage) return res.error(respCode.CREATE_ERROR_MESSAGE_ERROR);
      pubsub.publish("REFRESH_ERROR_MESSAGE", {});
      return res.ok(errorMessage);
    } catch (error) {
      res.serverError();
    }
  },

  updateErrorMessage: async (req, res) => {
    try {
      let { id, language, message } = req.body;
      let { user, client } = req.info;
      if (
        !language ||
        !id ||
        !language.en ||
        !language.pt ||
        !language.tet ||
        !message
      )
        return res.invalidParams();
      let oldMessage = await ErrorMessage.find({
        id: { "!=": id },
        message: message.trim(),
      }).limit(1);
      if (oldMessage?.length)
        return res.error(respCode.ERROR_MESSAGE_HAS_EXISTED);

      let errorMessage = await ErrorMessage.updateOne(
        { id },
        {
          message,
          language,
          updatedBy: {
            name: user.name,
            email: user.email,
            client: client.code,
            code: user.code,
            phone: user.phone,
          },
        }
      );
      if (!errorMessage) return res.error(respCode.CAN_NOT_UPDATE_MESSAGE);
      pubsub.publish("REFRESH_ERROR_MESSAGE", {});
      return res.ok();
    } catch (error) {
      return res.serverError();
    }
  },
  
  deleteErrorMessage: async (req, res) => {
    try {
      let { id } = req.body;
      if (!id) return res.invalidParams();
      let oldMessage = await ErrorMessage.findOne({ id });
      if (!oldMessage) return res.notFound();
      await ErrorMessage.destroy({ id });
      pubsub.publish("REFRESH_ERROR_MESSAGE", {});
      return res.ok();
    } catch (error) {
      return res.serverError();
    }
  },
});
