let firebaseAdmin = require("firebase-admin");
const { HttpsProxyAgent } = require('https-proxy-agent');
let configEnv = require('./configEnv');
if (process.env.NODE_ENV === 'local') {
  module.exports = {}
}else{
  let params = {
    credential: firebaseAdmin.credential.cert(configEnv.FIREBASE_ADMIN)
  };
  const proxy = configEnv.PROXY_SERVER;
  if (proxy) {
    console.log('firebaseAdmin-proxy: ', proxy);
    const agent = new HttpsProxyAgent(proxy);
    params = {
      credential: firebaseAdmin.credential.cert(configEnv.FIREBASE_ADMIN),
      httpAgent: agent
    };
  }
  firebaseAdmin.initializeApp(params);
  
  module.exports = firebaseAdmin
}

