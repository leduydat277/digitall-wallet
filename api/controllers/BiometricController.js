/**
 * BiometricController
 *
 * @description :: Server-side logic for managing biometrics
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let self = (module.exports = {
  requestBiometric: async function (req, res) {
    let { biometricType, deviceId } = req.body;
    let { user, client } = req.info;

    if (
      !biometricType ||
      !deviceId ||
      (biometricType != Biometric.TYPE.FACEID &&
        biometricType != Biometric.TYPE.FINGER)
    )
      return res.invalidParams();
    try {
      await Biometric.delete({ deviceId: deviceId, client: client.code });
      await Biometric.delete({ user: user.id, client: client.code });
      let biometric = await Biometric.createSecretKey(
        user.id,
        client.code,
        biometricType,
        deviceId
      );
      if (!biometric) return res.serverError();

      log.logFile(req.info.client?.code, "requestBiometric", "SUCCESS", {
        reqId: req.id,
        type: req.info.client?.code,
        category: "operation",
        action: "Register/Request Biometric",
        date: new Date().toISOString(),
        user: common.getInfoUserLog({
          user: req.info.user,
          client: req.info.client,
          body: req.body,
          ipSource: req.ipSource,
        }),
        feature: "audit",
        message: `${req.info.client?.code}: Register/Request Biometric`,
        input: {
          headers: common.getHeadersLog(req),
          body: { ...req.body },
        },
        output: {
          statusCode: 200,
          data: {},
        },
      });

      return res.ok({
        BIOAUTHENID: biometric.secretKey,
      });
    } catch (err) {
      log.logFile("BiometricController", "requestBiometric", err.message);
      return res.serverError();
    }
  },
  anonymousRegisterBio: (req, res) => {
    return self.requestBiometric(req, res);
  },

  //Dev01 edit 11/11/2019

  loginWithBiometric: async function (req, res) {
    try {
      let { BIOAUTHENID, firebaseToken, deviceId } = req.body;
      let { client } = req.info;

      if (!deviceId || !BIOAUTHENID) return res.invalidParams();

      let secretKey = crypto.encrypt(BIOAUTHENID);
      let biometric = await Biometric.findOne({ secretKey });
      if (!biometric) {
        return res.error(respCode.get(res, respCode.ERR_BIOMETRIC_NOT_FOUND));
      }

      if (
        biometric.status !== constant.STATUS_INT.ACTIVE ||
        biometric.deviceId !== deviceId ||
        biometric.client !== client.code
      ) {
        return res.error(respCode.get(res, respCode.ERR_BIOMETRIC_NOT_FOUND));
      }

      let needToChangePassword = await checkChangePassword(
        biometric.user,
        client.code
      );

      //login success => find user
      // let user = await sails.models[biometric.client].findOne({ id: biometric.user });

      let updUser = await sails.models[biometric.client].update(
        { id: biometric.user },
        { deviceId, firebaseToken }
      );
      if (!updUser?.length)
        return res.error(respCode.get(res, respCode.ERR_BIOMETRIC_FAILED));

      let user = updUser[0];
      //destroy old token on the device
      // await User.destroyToken({ user: user.id, client: biometric.client, deviceId: deviceId });
      //create new tokens on the device
      let tokens = await User.createToken({
        user: user.id,
        client: biometric.client,
        deviceId: deviceId,
        ip: req.ip,
      });
      if (!tokens) return res.serverError();

      let query = { deviceId, client: client.code };
      if (client.code != "merchant") query.state = Device.STATE.AUTHORIZED;
      let updated = await Device.update(query, {
        user: {
          id: user.id,
          code: user.code,
          phone: user.phone,
          name: user.name,
          client: biometric.client,
          citizenId: user.citizenId,
        },
        firebaseToken,
        lastOnlineAt: new Date(),
      });
      if (!updated?.length)
        return res.error(respCode.get(res, respCode.ERR_INVALID_DEVICEID));
      // update checksum
      let checksum = crypto.GenerateSignature({
        input: Device.getChecksumData(updated[0]),
        key: configEnv.RSA_CHECKSUM_KEY,
      });
      await Device.updateOne({ id: updated[0].id }).set({ checksum });

      pubsub.publish("DELETE_OTHER_FINGER_PRINT", { user: user ?? "" });

      log.logFile(req.info.client?.code, "loginWithBiometric", "SUCCESS", {
        reqId: req.id,
        type: req.info.client?.code,
        category: "authentication",
        action: "Login With Biometric",
        date: new Date().toISOString(),
        user: common.getInfoUserLog({
          user: req.info.user,
          client: req.info.client,
          body: req.body,
          ipSource: req.ipSource,
        }),
        feature: "audit",
        message: `${req.info.client?.code}: Login With Biometric`,
        input: {
          headers: common.getHeadersLog(req),
          body: { ...req.body },
        },
        output: {
          statusCode: 200,
          data: {},
        },
      });
      let hasUpdatedSQ = await checkSecurityQuestion(user.id, client.code);
      if (!hasUpdatedSQ) {
        let data = await askUserUpdateSecurityQuestion(
          req,
          user,
          client,
          updated[0]
        );
        return res.ok({
          needToUpdateSQ: true,
          ...data,
          sqConfig: loadSecurityQuestionConfig(),
          needToChangePassword,
        });
      }
      return res.ok({
        profile: common.filterPublicFields(client.code, user),
        ...tokens,
        needToChangePassword,
      });
    } catch (err) {
      log.logFile("UserController", "loginWithBiometric", err.message);
      return res.serverError();
    }
  },

  // Edit by Dev03 08/11/2019
  changeStatus: async function (req, res) {
    let { BIOAUTHENID, firebaseToken, deviceId, status } = req.body;
    let { client } = req.info;

    if (
      !BIOAUTHENID ||
      !deviceId ||
      !firebaseToken ||
      (status != 0 && status != 1)
    )
      return res.invalidParams();
    try {
      let biometric = await Biometric.findOne({
        secretKey: crypto.encrypt(BIOAUTHENID),
      });
      if (!biometric) {
        return res.error(respCode.get(res, respCode.ERR_BIOMETRIC_NOT_FOUND));
      }
      if (biometric.deviceId !== deviceId || biometric.client !== client.code) {
        return res.error(respCode.get(res, respCode.ERR_BIOMETRIC_NOT_FOUND));
      }
      if (biometric) {
        await Biometric.update({ id: biometric.id }, { status: status });
      }
      log.logFile(req.info.client?.code, "Biometric changeStatus", "SUCCESS", {
        reqId: req.id,
        type: req.info.client?.code,
        category: "operation",
        action: "Turn On/Off Biometric",
        date: new Date().toISOString(),
        user: common.getInfoUserLog({
          user: req.info.user,
          client: req.info.client,
          body: req.body,
          ipSource: req.ipSource,
        }),
        feature: "audit",
        message: `${req.info.client?.code}: Turn On/Off Biometric`,
        input: {
          headers: common.getHeadersLog(req),
          body: { deviceId, status, url: req.body.url },
        },
        output: {
          statusCode: 200,
          data: {},
        },
      });

      return res.ok();
    } catch (err) {
      return res.serverError({ message: err.message });
    }
  },
});
let checkSecurityQuestion = async function (userId, client) {
  if (client == constant.CLIENT.MERCHANT) {
    return true;
  }
  let auth = await Auth.findOne({
    where: { user: userId, client: client },
    select: ["securityQuestion", "changedSecurityQuestionAt"],
  });
  return (
    !!auth?.changedSecurityQuestionAt &&
    Object.keys(auth.securityQuestion || {}).length > 0
  );
};
let askUserUpdateSecurityQuestion = async function (req, user, client, device) {
  let config = loadSecurityQuestionConfig();
  //find list sq
  let sqlist = await SecurityQuestion.find({
    where: { status: constant.STATUS.ACTIVE, isDeleted: false },
    select: ["question"],
    limit: config.questionCount,
  }).sort("id desc");
  //generate temp token
  let tokenInfo = await User.createToken({
    user: user.id,
    client: client.code,
    status: Token.STATUS.TEMP,
    deviceId: device.deviceId,
    ip: req.ipSource,
  });
  //return list sq + temp token

  return { securityQuestions: sqlist, ...tokenInfo };
};
let loadSecurityQuestionConfig = () => {
  let config = Config.data.SECURITY_QUESTION?.subConfigs || {};

  return {
    questionCount: config?.COUNT_QUESTION?.value,
    mustFill: config?.MUST_FILL?.value,
    mustCorrect: config?.MUST_CORRECT?.value,
  };
};

let checkChangePassword = async function (userId, client) {
  let auth = await Auth.findOne({
    where: { user: userId, client: client },
    select: ["askChangePwd"],
  });
  return auth?.askChangePwd ?? false;
};
