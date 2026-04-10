module.exports = async (req, res, next) => {
   try {
      const { code, phone } = req.body;
      const { client } = req.info;

      if (!code || !phone || client.code !== 'officer') {
         return res.badRequest();
      }

      const auth = await Auth.findOne({ code, phone, client: client.code, status: { '!=': constant.STATUS.CLOSED } });
      if (!auth || auth.status !== constant.STATUS.ACTIVE) {
         return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
      }
      const officer = await Officer.findOne({ id: auth.user });
      if (!officer || officer.status !== constant.STATUS.ACTIVE) {
         return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
      }

      if (!req.info) req.info = {}
      req.info.user = officer;

      next();
   } catch (error) {
      log.logFile('authWithUsernameNPhone', 'authenticate', 'error', error.stack);
      res.badRequest();
   }
}