/**
 * Biometric.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  // triggerAction: ['history'],//history',

  TYPE: {
    FACEID: 'faceid',
    FINGER: 'fingerprint'
  },
  attributes: {
    /**
     * @description userid
     */
    user: { type: 'string', required: true },
    client: { type: 'string', required: true },
    deviceId: { type: 'string', required: true },
    type: { type: 'string', isIn: ['faceid', 'fingerprint'], defaultsTo: 'fingerprint' },
    /**
     * @description encrypted
     */
    secretKey: { type: 'string', required: true },
    status: { type: 'number', defaultsTo: 1 },//1 - active / 0 - inactive
  },

  bootstrap: () => {
    // pubsub.subscribe('USER_LOGIN', delBiometric);
    pubsub.subscribe('DELETE_OTHER_FINGER_PRINT', delOtherBiometric);
    pubsub.subscribe('DEL_FINGER_PRINT_ON_DEVICE', delBiometric);
    pubsub.subscribe('DELETE_OTHER_USER', delOtherUserOnDevice);



  },


  createSecretKey: async function (userId, clientCode, biometricType, deviceId) {
    try {
      let secretKey = common.randomString(32);
      secretKey = auth.hashPassword(secretKey);
      let biometric = await Biometric.create({
        user: userId,
        client: clientCode,
        deviceId: deviceId,
        type: biometricType,
        secretKey: crypto.encrypt(secretKey)
      });
      if (biometric) {
        biometric.secretKey = secretKey;
      }
      return biometric;
    } catch (err) {
      return false;
    }


  },

  disableBiometrics: async function (userId, clientCode, deviceId) {
    let result = await Biometric.update({ user: userId, client: clientCode, deviceId: deviceId }, { status: constant.STATUS_INT.INACTIVE });
    return result;
  },

  checkBiometric: async function (secretkey) {
    let biometric = await Biometric.findOne({ secretkey: secretkey, status: constant.STATUS_INT.ACTIVE });
    return biometric;
  }

};

let delBiometric = async (msg, data) => {
  let { user } = data;
  if (user) {
    try {
      let del = await Biometric.delete({
        deviceId: user.deviceId,
        user: user.id,
        client: user.client
      })
      return;
    } catch (err) {
      log.logFile('SystemError', 'Biometric', 'Biometric.delete', err.message);
      return;
    }

  }
  else {
    return;
  }
}

let delOtherBiometric = async (msg, data) => {
  let { user } = data;
  if (user) {
    try {
      let del = await Biometric.delete({
        deviceId: { '!=': user.deviceId },
        user: user.id,
        client: user.client
      })
      return;
    } catch (err) {
      log.logFile('SystemError', 'Biometric', 'Biometric.delOtherBiometric', err.message);
      return;
    }

  }
  else {
    return;
  }
}

let delOtherUserOnDevice = async (msg, data) => {
  let { user } = data;
  if (user) {
    try {
      let del = await Biometric.delete({
        deviceId: user.deviceId,
        user: { '!=': user.id },
        client: user.client
      })
      return;
    } catch (err) {
      log.logFile('SystemError', 'Biometric', 'Biometric.delOtherUserOnDevice', err.message);
      return;
    }

  }
  else {
    return;
  }
}
