let bcrypt = require("bcrypt");
let uuid = require("uuid");
const crypto = require("crypto");

const _ = require("lodash");
let auth = {};

const randomString = (length, charsSet) => {
  let chars = charsSet;
  if (length <= 0 || !charsSet) return "";

  let rnd = crypto.randomBytes(length),
    value = new Array(length),
    len = chars.length;

  for (let i = 0; i < length; i++) {
    value[i] = chars[rnd[i] % len];
  }

  return value.join("");
};

auth.checkPhoneTest = (phone) => {
  if (
    constant.PHONE_TEST == true &&
    Config.data.PHONE_SETTING &&
    Config.data.PHONE_SETTING.subConfigs["PHONE_TEST"] &&
    Config.data.PHONE_SETTING.subConfigs["PHONE_TEST"].value
  ) {
    let list =
      Config.data.PHONE_SETTING.subConfigs["PHONE_TEST"].value.split(",");
    for (let i = 0; i < list.length; i++) {
      if (list[i] == phone) {
        return true;
      }
    }
  }
  return false;
};
auth.checkPasswordStrength = (txt, reg) => {
  if (reg) {
    let mediumRegex = new RegExp(reg);
  } else {
    let mediumRegex = new RegExp(
      "^(((?=.*[a-z])(?=.*[A-Z]))|((?=.*[a-z])(?=.*[0-9]))|((?=.*[A-Z])(?=.*[0-9])))(?=.{6,})"
    );
  }
  return mediumRegex.test(txt);
};

auth.checkPasswordStrength_v1 = (txt, client) => {
  try {
    let pwdRegex = new RegExp(
      Config.data.PASSWORD_SETTING.subConfigs[
        `PASSWORD_${client.code.toUpperCase()}_RULE`
      ].value
    );
    return pwdRegex.test(txt);
  } catch (err) {
    let mediumRegex = new RegExp(
      "^(((?=.*[a-z])(?=.*[A-Z]))|((?=.*[a-z])(?=.*[0-9]))|((?=.*[A-Z])(?=.*[0-9])))(?=.{6,})"
    );
    return mediumRegex.test(txt);
  }
};
auth.commonPassword = (txt, client) => {
  try {
    if (
      Config.data.PASSWORD_SETTING &&
      Config.data.PASSWORD_SETTING.subConfigs[
        `COMMON_PASSWORD_${client.code.toUpperCase()}`
      ].value
    ) {
      return Config.data.PASSWORD_SETTING.subConfigs[
        `COMMON_PASSWORD_${client.code.toUpperCase()}`
      ].value.includes(txt);
    } else return true;
  } catch (err) {
    return true;
  }
};

auth.checkPhone = (txt, client) => {
  try {
    let pwdRegex = new RegExp(
      Config.data.PHONE_SETTING.subConfigs[
        `PHONE_${client.toUpperCase()}_RULE`
      ].value
    );
    return pwdRegex.test(txt);
  } catch (err) {
    let mediumRegex = new RegExp("^(09)([0-9]{7,9})$");
    return mediumRegex.test(txt);
  }
};

auth.checkUsernameFormat = (txt) => {
  let usernameRegex = new RegExp("^[0-9a-z_]+$", "i");
  return usernameRegex.test(txt);
};
auth.getControllers = () => {
  let raw = sails.controllers;
  let rs = [];
  for (let ctrl in raw) {
    let controller = raw[ctrl];
    let item = {
      model: ctrl,
      actions: [],
    };
    for (let action in raw[ctrl]) {
      if (typeof raw[ctrl][action] == "function") {
        item.actions.push(action);
      }
    }
    if (item.actions.length > 0) rs.push(item);
  }
  return rs;
};

auth.checkRoleOfficer = (userRoles, ctrl, action) => {
  //console.log('roles', ctrl + ', ' + action + ', ' + JSON.stringify(userRoles));
  return new Promise((resolve, reject) => {
    UserRole.find({ code: userRoles }).then(
      (roles) => {
        //console.log('roles', roles.length);
        Permission.findOne({ ctrl, action }).then(
          (p) => {
            //console.log('permission', ctrl + '.' + action + ' - ' + JSON.stringify(p));
            if (!p) return reject();
            roles.forEach((r) => {
              if (_.includes(r.permissions, p.id) || p.isCommon)
                return resolve();
            });

            reject();
          },
          (err) => {
            reject();
          }
        );
      },
      (err) => {
        reject();
      }
    );
  });
};

auth.checkRoleClient = (userRoles, ctrl, action, client) => {
  //console.log('roles', ctrl + ', ' + action + ', ' + JSON.stringify(userRoles));
  return new Promise((resolve, reject) => {
    ClientRole.find({ code: userRoles, client }).then(
      (roles) => {
        //console.log('roles', roles.length);
        if (roles.length == 0 && client != "merchant") {
          return resolve();
        }
        ClientPermission.findOne({ ctrl, action }).then(
          (p) => {
            //console.log('permission', ctrl + '.' + action + ' - ' + JSON.stringify(p));
            if (!p) return reject();
            roles.forEach((r) => {
              if (_.includes(r.permissions, p.id) || p.isCommon)
                return resolve();
            });

            reject();
          },
          (err) => {
            reject();
          }
        );
      },
      (err) => {
        reject();
      }
    );
  });
};

auth.checkRoleByListPermissions = (permissions, ctrl, action, client) => {
  return new Promise((resolve, reject) => {
    ClientPermission.findOne({ ctrl, action }).then(
      (p) => {
        if (!p) return reject();
        if (_.includes(permissions, p.id) || p.isCommon) {
          return resolve();
        } else {
          reject();
        }
      },
      (err) => {
        reject(err);
      }
    );
  });
};

auth.restrictIp = (list, ip) => {
  return new Promise((resolve, reject) => {
    try {
      if (list.includes(ip)) {
        resolve(true);
      } else {
        reject();
      }
    } catch (err) {
      reject(err);
    }
  });
};

auth.checkRoleSubAgent = (agentRoles, ctrl, action) => {
  // console.log('auth.checkRoleSubAgent: ' + JSON.stringify(agentRoles) + ', ' + ctrl + ', ' + action);
  return new Promise((resolve, reject) => {
    AgentRole.find({ code: agentRoles }).then(
      (roles) => {
        // console.log('auth.checkRoleSubAgent - roles: ' + JSON.stringify(roles));
        AgentPermission.findOne({ ctrl, actions: { contains: action } }).then(
          (p) => {
            // console.log('auth.checkRoleSubAgent - permission', p);
            if (!p) return reject();
            roles.forEach((r) => {
              if (_.includes(r.permissions, p.id)) return resolve();
            });

            reject(new Error("Permission denied"));
          },
          (err) => {
            reject(err);
          }
        );
      },
      (err) => {
        reject(err);
      }
    );
  });
};

auth.generateOtp = () => {
  // return C
  if (
    (sails.config.environment === constant.ENV.DEV ||
      sails.config.environment === constant.ENV.LOCAL ||
      sails.config.environment === constant.ENV.DEV ||
      sails.config.environment === constant.ENV.SIT ||
      sails.config.environment === constant.ENV.MOCHA ||
      sails.config.environment === constant.ENV.UAT ||
      sails.config.environment === constant.ENV.DEVELOPMENT) &&
    Config.data.OTP_SETTING.subConfigs.OTP_default
  ) {
    return Config.data.OTP_SETTING.subConfigs.OTP_default.value;
  } else {
    //let code = 1000 + parseInt(Math.random() * 9000) + '';
    const length =
      Config.data.OTP_SETTING.subConfigs?.OTP_USER_LENGTH?.value || 6;
    return randomString(length, "0123456789");
  }
};
auth.generateOTPatATM = (length) => {
  if (
    (sails.config.environment === constant.ENV.LOCAL ||
      sails.config.environment === constant.ENV.SIT ||
      sails.config.environment === constant.ENV.DEV ||
      sails.config.environment === constant.ENV.MOCHA) &&
    Config.data.OTP_SETTING.subConfigs.OTP_default
  ) {
    return Config.data.OTP_SETTING.subConfigs.OTP_default.value;
  } else {
    // let code = String(Math.floor(Math.pow(10, length - 1) + Math.random() * 9 * Math.pow(10, length - 1)));
    let code = randomString(length, "0123456789");
    console.log("otp ATM", code);
    return code;
  }
};
auth.generateCashCode = () => {
  let millis = Number(new Date());

  return Math.floor(millis / 1000);
  // return 1000 + parseInt(Math.random() * 9000) + '';
};

auth.comparePassword = (password, hash) => {
  return bcrypt.compareSync(password, hash);
};
auth.hashPassword = (password) => {
  return bcrypt.hashSync(password, 10);
};

auth.createTokenString = () => {
  return uuid.v4();
};

auth.randomCode = (length) => {
  let chars = "ABCDEFGHIJKLMNOPQRSTUWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return randomString(length, chars);
};

auth.checkRoleSub = (roles, ctrl, action) => {
  return new Promise((resolve, reject) => {
    AgentRole.find({ code: roles }).then(
      (roles) => {
        AgentPermission.findOne({ ctrl, actions: { contains: action } }).then(
          (p) => {
            if (!p) return reject();
            roles.forEach((r) => {
              if (_.includes(r.permissions, p.id)) return resolve();
            });

            reject();
          },
          (err) => {
            reject();
          }
        );
      },
      (err) => {
        reject();
      }
    );
  });
};

auth.generatePass = (client, rule) => {
  if (
    sails.config.environment === constant.ENV.DEV ||
    sails.config.environment === constant.ENV.LOCAL ||
    sails.config.environment === constant.ENV.SIT ||
    sails.config.environment === constant.ENV.MOCHA
  ) {
    if (client == constant.CLIENT.AGENT) {
      return Config.data.PASSWORD_SETTING.subConfigs.COMMON_PASSWORD_AGENT
        .value;
    }
    if (client == constant.CLIENT.CUSTOMER) {
      return Config.data.PASSWORD_SETTING.subConfigs.COMMON_PASSWORD_CUSTOMER
        .value;
    }
    if (client == constant.CLIENT.MERCHANT) {
      return Config.data.PASSWORD_SETTING.subConfigs.COMMON_PASSWORD_MERCHANT
        .value;
    }
    if (client == constant.CLIENT.OFFICER) {
      return Config.data.PASSWORD_SETTING.subConfigs.COMMON_PASSWORD_OFFICER
        .value;
    }
    if (Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_DEFAULT) {
      return Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_DEFAULT.value;
    }
    if (Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_DEFAULT) {
      return Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_DEFAULT.value;
    }
  } else {
    // let code = Math.floor(100000 + Math.random() * 900000)
    // return code;
    if (rule) {
      return new RandExp(rule).gen();
    }
    return randomString(6, "0123456789");
  }
};
/* delete in 11/12/2019
 function auth.generateOTPatAdmin  not use

*/

auth.generateOTPatAdmin = () => {
  if (
    (sails.config.environment === constant.ENV.DEVELOPMENT ||
      sails.config.environment === constant.ENV.LOCAL ||
      sails.config.environment === constant.ENV.SIT ||
      sails.config.environment === constant.ENV.MOCHA) &&
    Config.data.OTP_SETTING.subConfigs.USE_DEFAULT.value
  ) {
    return Config.data.OTP_SETTING.subConfigs.OTP_default.value;
  } else {
    let length =
      Config.data.OTP_SETTING &&
      Config.data.OTP_SETTING.subConfigs.OFFICER_LENGTH
        ? Config.data.OTP_SETTING.subConfigs.OFFICER_LENGTH.value
        : 6;
    let stringRange =
      Config.data.OTP_SETTING &&
      Config.data.OTP_SETTING.subConfigs.OFFICER_STRING_RANGE
        ? Config.data.OTP_SETTING.subConfigs.OFFICER_STRING_RANGE.value
        : "0123456789";
    let code = randomString(length, stringRange);
    return code;
  }
};
auth.validateAccessShop = async (user, shopId) => {
  if (!user || !shopId) {
    return false;
  }
  if (user && shopId && user.limitShop && user.listShop.indexOf(shopId) == -1) {
    return false;
  }
  let owner = user.owner && user.owner.id ? user.owner.id : user.id;
  let shops = await Shop.findOne({
    id: shopId,
    "owner.id": owner,
  })
    .select(["id", "code", "name", "shopImages"])
    .meta({ enableExperimentalDeepTargets: true });
  if (!shops) {
    return false;
  }
  return shops;
};

auth.generateOtpMerchantPortal = () => {
  if (
    (sails.config.environment === constant.ENV.SIT ||
      sails.config.environment === constant.ENV.LOCAL ||
      sails.config.environment === constant.ENV.DEV ||
      sails.config.environment === constant.ENV.MOCHA ||
      sails.config.environment === constant.ENV.MOCHA_SAILS1 ||
      sails.config.environment === constant.ENV.UAT) &&
    Config.data.OTP_SETTING.subConfigs.OTP_default
  ) {
    return Config.data.OTP_SETTING.subConfigs.OTP_default.value;
  } else {
    let length = Config.data.OTP_SETTING.subConfigs.MC_PORTAL_LENGTH.value;
    let stringRange =
      Config.data.OTP_SETTING.subConfigs.MC_PORTAL_STRING_RANGE.value;
    return randomString(length, stringRange);
  }
};

auth.isValidConsecutiveRepeat = (value, digitRepeat = 0) => {
  if (digitRepeat <= 1 || value.length < digitRepeat) return true;

  const regex = new RegExp(`(.)\\1{${digitRepeat - 1}}`);
  return !regex.test(value);
};
auth.isValidSequenceConsecutive = (value, sequenceNumber = 0) => {
  if (value.length < 6 || !sequenceNumber) return true;

  let isSequenceConsecutiveAscending = true;
  let isSequenceConsecutiveDecrease = true;

  for (let i = 1; i < value.length; i++) {
    if (parseInt(value.charAt(i)) - parseInt(value.charAt(i - 1)) != 1) {
      isSequenceConsecutiveAscending = false;
    }
    if (parseInt(value.charAt(i)) - parseInt(value.charAt(i - 1)) != -1) {
      isSequenceConsecutiveDecrease = false;
    }
  }
  return !isSequenceConsecutiveAscending && !isSequenceConsecutiveDecrease;
};
module.exports = auth;
