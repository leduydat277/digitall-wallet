const nodemailer = require("nodemailer");
// const HttpsProxyAgent = require('https-proxy-agent');
//set NODE_TLS_REJECT_UNAUTHORIZED=0 //need to run command for local window system
module.exports = {
    /**
    * @params Information about the mailParams.
    * @params params.toAddresses The name of the mailParams.
    */

    sendAwsPinPointMail: async (params) => {
        try {
            const proxyUrl = configEnv.PROXY_SERVER;
            let amazonePpSmtp = configEnv.MAIL_GATEWAY;
            // The port to use when connecting to the SMTP server.
            // const port = 587;

            // Replace recipient@example.com with a "To" address. If your account
            // is still in the sandbox, this address must be verified. To specify
            // multiple addresses, separate each address with a comma.
            let toAddresses = params.toAddresses;

            // (Optional) the name of a configuration set to use for this message.
            let configurationSet = "";//"ConfigSet";


            // The message tags that you want to apply to the email.
            let tag0 = "key0=value0";
            let tag1 = "key1=value1";

            // Create the SMTP transport.
            const transportConfig = {
                // host: amazonePpSmtp.SMTP_END_POINT,
                host: amazonePpSmtp.SMTP_END_POINT,
                port: amazonePpSmtp.SMTP_PORT || 587,
                secure: amazonePpSmtp.SMTP_SECURE == 1, // true for 465, false for other ports
                auth: {
                    user: amazonePpSmtp.SMTP_USERNAME,
                    pass: amazonePpSmtp.SMTP_PASSWORD
                },
                tls: {
                    rejectUnauthorized: amazonePpSmtp.SMTP_REJECT_UNAUTHORIZED == 1
                }
            };

            // Add proxy configuration if proxyUrl exists
            if (proxyUrl) {
                transportConfig.proxy = proxyUrl;
            }
            let transporter = nodemailer.createTransport(transportConfig);

            // Specify the fields in the email.
            let mailOptions = {
                from: amazonePpSmtp.SENDER_ADDRESS,
                to: toAddresses,
                subject: params.subject,
                cc: amazonePpSmtp.SMTP_CC_ADDRESSES ||'',
                bcc: amazonePpSmtp.SMTP_BCC_ADDRESSES || '',
                text: params.template,
                html: params.template,
                // Custom headers for configuration set and message tags.
                headers: {
                    'X-SES-CONFIGURATION-SET': configurationSet,
                    'X-SES-MESSAGE-TAGS': `${tag0},${tag1}`
                }
            };
            // return mailOptions;

            // Send the email.
            // log.logFile('awspinpoint', 'sendAwsPinPointMail-OPTION', mailOptions);

            let info = await transporter.sendMail(mailOptions);
            log.logFile('awspinpoint', 'sendAwsPinPointMail', info.messageId);
            console.log("Message sent! Message ID: ", info.messageId);
            return info;
            // transporter.sendMail(mailOptions).then(info => {
            //     log.logFile('awspinpoint', 'sendAwsPinPointMail', info.messageId);
            //     console.log("Message sent! Message ID: ", info.messageId);
            //     return info;
            // }, err => {
            //     log.logFile('awspinpoint', 'sendAwsPinPointMail', err.stack);
            //     console.log("Message Fail! Message ID: ", err.stack);

            //     return false;
            // })
        } catch (err) {
            log.logFile('awspinpoint', 'sendAwsPinPointMail', err.stack);
            console.log("Message Fail! Message ID: ", err.stack);

            return false;
        }
    },


}
