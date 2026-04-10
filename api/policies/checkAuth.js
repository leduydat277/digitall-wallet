module.exports = async function (req, res, next) {
  try {
    let { phone } = req.body;
    let { client } = req.info;
    if (!phone) {
      return res.invalidParams();
    }
    phone = await common.standardizedPhone(phone);
    let checkPhone = await auth.checkPhone(phone, client.code);
    if (!checkPhone) {
      return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
    }
    let auths = await Auth.findOne({ phone, client: client.code, status: { '!=': constant.STATUS.CLOSED } });
    if (auths) {
      return res.error(respCode.get(res, respCode.ERR_EXISTED_ACCOUNT))
    }
    else {
      next();
    }
  } catch (err) {
    log.logFile('Policy', 'checkAuth', err.message);
    return res.serverError();

  }

};