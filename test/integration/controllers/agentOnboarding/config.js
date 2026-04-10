const { generateRandomPhoneNumber, generateRandomNric } = require("../../../func");

let agentAccount = {
  deviceId: "2d05f122e8c068fe",
  firebaseToken:
    "djuDZAchTCywgm2cUpGwq4:APA91bFuF0QLeSrvfaLGui3vNxKlKKGFew5XWoFqI3OI5zLh9zhFGYUh2bYJNmAnoHW97wFE6PGpNQTWKfhIbvSiH3GpRljajwZwtYHn7ne8ziti-bAVc9kSfDbEKNEHIl01msZ2Nz8x",
  password: "009475",
  phone: "0972345678",
  userId: "70000001",
};

let defaultArg = {
  address: "abcd",
  deviceId: "2d05f122e8c068fe",
  gender: "Male",
  isCapture: false,
  kycType: "newNric",
  nricImages: {
    back: "Upload/customer/img47a868e0-2d44-11ef-9521-7914f68a7e24.png",
    front: "Upload/customer/img44ee2ae0-2d44-11ef-9521-7914f68a7e24.png",
  },
  passportInfo: {
    countryCode: "",
    expireDate: "",
    image: {},
    passportNo: "",
  },
  phone: generateRandomPhoneNumber(),
  portrait: "Upload/customer/img5118caa0-2d44-11ef-9521-7914f68a7e24.png",
  portraitLeft: "Upload/customer/img4e717860-2d44-11ef-9521-7914f68a7e24.png",
  portraitRight: "Upload/customer/img4bbe3f40-2d44-11ef-9521-7914f68a7e24.png",
  referralCode: "123123",
  birth: "2006-05-18",
  name: "AHIHK",
  regType: "quickReg",
};

let basicToken = "Basic bcf8e8e9-b0f0-48ac-9a02-c463f1f74d34";

let path = {
  login: "api/user/agentLogin",
  customerOnboarding: "api/agent/customerOnboarding",
};

module.exports = {
  basicToken,
  path,
  agentAccount,
  defaultArg,
};
