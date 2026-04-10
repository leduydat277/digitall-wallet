/**
 * HTTP Server Settings
 * (sails.config.http)
 *
 * Configuration for the underlying HTTP server in Sails.
 * Only applies to HTTP requests (not WebSockets)
 *
 * For more information on configuration, check out:
 * http://sailsjs.org/#!/documentation/reference/sails.config/sails.config.http.html
 */
// let keycloakService = require('../api/services/keycloakService')
//
// function recurseCallFunction(arr, i, req, res, next) {
//   if (arr.length > i) {
//     arr[i](req, res, () => recurseCallFunction(arr, i+1, req, res, next));
//   } else {
//     next();
//   }
//
// }

const isInternalServer = require('private-ip');
const lusca = require('lusca');
module.exports.http = {

  /****************************************************************************
  *                                                                           *
  * Express middleware to use for every Sails request. To add custom          *
  * middleware to the mix, add a function to the middleware config object and *
  * add its key to the "order" array. The $custom key is reserved for         *
  * backwards-compatibility with Sails v0.9.x apps that use the               *
  * `customMiddleware` config option.                                         *
  *                                                                           *
  ****************************************************************************/

  middleware: {

    /***************************************************************************
    *                                                                          *
    * The order in which middleware should be run for HTTP request. (the Sails *
    * router is invoked by the "router" middleware below.)                     *
    *                                                                          *
    ***************************************************************************/

    order: [
      'setLocaleContext',
      //'startRequestTimer', //is added to your app automatically in Sails 1.0.
      'cookieParser',
      'session',
      // 'keycloakMiddleware',
      // 'keycloakProtect',
      'expressFileUpload',
      'xssProtection',
      'xframe',
      'nosniff',
      'bodyParser',
      //'handleBodyParserError', //has been removed in Sails 1.0.
      'requestLogger',
      'extendTimeout',
      'compress',
      //'methodOverride', //has been removed in Sails 1.0.
      'poweredBy',
      // '$custom',
      // 'router',
      'www',
      // 'favicon',
      //'404', //is added to your app automatically in Sails 1.0.
      //'500', //is added to your app automatically in Sails 1.0.
      'securityHeaders'


    ],
    setLocaleContext: function (req, res, next) {
      const locale = req.headers['accept-language'] || sails.config.i18n.defaultLocale;
      localeService.runWithLocale(locale, () => {
        next();
      });
    },
    /****************************************************************************
    *                                                                           *
    * Example custom middleware; logs each request to the console.              *
    *                                                                           *
    ****************************************************************************/

    extendTimeout: function (req, res, next) {
      req.setTimeout(30 * 1000); // Increase the request timeout to 30s

      return next();
    },
    xssProtection: lusca.xssProtection(true),
    nosniff: lusca.nosniff(),
    xframe: lusca.xframe('SAMEORIGIN'),
    requestLogger: async function (req, res, next) {
      req.id = common.uuid();
      req.ipSource = req.headers['x-forwarded-for'] || req.connection.remoteAddress || req.ip
      req.ipSource = (req.ipSource.split(","))[1] ? (req.ipSource.split(","))[1].trim() : (req.ipSource.split(","))[0].trim();
      if (req.ipSource && req.ipSource.startsWith('::ffff:')) {
        req.ipSource = req.ipSource.substring('::ffff:'.length);
      }

      // detect country
      if (!isInternalServer(req.ipSource)) {
        try {
          let geoFencingConfig = await Config.findOne({ code: 'GEO_FENCING' });
          if (geoFencingConfig) {
            let rejectUrls = (geoFencingConfig.subConfigs.REJECT_URL || {}).value || ["/testservice"]
            if (!rejectUrls.includes(req.path)) {
              let options = {
                method: 'GET',
                uri: geoFencingConfig.value + geoFencingConfig.subConfigs.PATH.value + req.ipSource
              }

              let result = await restApi.doRequest(options);
              console.log('response detech country code', JSON.stringify({ metadata: { options, result } }))
              if (result) req.headers['cloudfront-viewer-country'] = result.un_locode
            }
          }
        } catch (error) {
          log.logFile('http', 'detechCountry', 'error...', error);
        }
      }

      // if (req.headers['accept-language']) {
      //   // let b = sails.hooks.i18n.setLocale(req.headers['accept-language']);
      //   sails.hooks.i18n.setLocale(req.headers['accept-language']);
      // } else {
      //   sails.hooks.i18n.setLocale(sails.config.i18n.defaultLocale);

      // }

      log.logFile('http', 'requestLogger', 'request...', {
        "reqId": req.id,
        "type": "system",
        "category": "inbound",
        "action": req.url,
        "date": new Date().toISOString(),
        "user": {},
        "feature": "debug",
        "message": "HTTP Request",
        "input": {
          "headers": {
            'authorization': req.headers.authorization,
            'clientip': req.headers.clientip,
            'ipSource': req.ipSource,
            'accept-language': req.headers['accept-language'],
            'key': req.headers.key,
            'content-length': req.headers['content-length'],
            'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : undefined,
            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
          },
          "body": Object.assign({}, req.body)
        }
      });



      return next();
    },


    /***************************************************************************
    *                                                                          *
    * The body parser that will handle incoming multipart HTTP requests. By    *
    * default as of v0.10, Sails uses                                          *
    * [skipper](http://github.com/balderdashy/skipper). See                    *
    * http://www.senchalabs.org/connect/multipart.html for other options.      *
    *                                                                          *
    * Note that Sails uses an internal instance of Skipper by default; to      *
    * override it and specify more options, make sure to "npm install skipper" *
    * in your project first.  You can also specify a different body parser or  *
    * a custom function with req, res and next parameters (just like any other *
    * middleware function).                                                    *
    *                                                                          *
    ***************************************************************************/

    // bodyParser: require('skipper')({strict: true})
    expressFileUpload: require('express-fileupload')(),
    securityHeaders: function (req, res, next) {
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
      res.setHeader('X-XSS-Protection', '1; mode=block');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return next();
    },

    // keycloakMiddleware: function (req, res, next) {
    //   console.log('keycloakMiddleware===================', req.url);
    //   if(req.url.indexOf('favicon') >= 0){
    //     res.writeHead(200, {'Content-Type': 'image/x-icon'} );
    //     return res.end(/* icon content here */);
    //   }
    //   recurseCallFunction(keycloakService.middleware(), 0, req, res, next);
    //   // keycloakService.keycloak().protect()(req,res,next)
    // },
    // keycloakProtect: function (req, res, next){
    //   console.log('keycloakProtect===================')
    //   keycloakService.keycloak().protect()(req, res, next);
    // }
  },

  /***************************************************************************
  *                                                                          *
  * The number of seconds to cache flat files on disk being served by        *
  * Express static middleware (by default, these files are in `.tmp/public`) *
  *                                                                          *
  * The HTTP static cache is only active in a 'production' environment,      *
  * since that's the only time Express will cache flat-files.                *
  *                                                                          *
  ***************************************************************************/

  // cache: 31557600000,
};
