/**
 * Core/MailController
 *
 * @description :: Server-side logic for managing core/mails
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */


module.exports = {


	/**** 
		 * @author  Dev04
		 * @function: resetPasswordMail
		 * @creator  : Dev04: init function
	  */

	resetPasswordMail: (params) => {
		return new Promise((resolve, reject) => {
			let { newpassowrd, name, email, client } = params;
			client = client || "officer";
			//Notification code will be change during development. depend on Database.
			Notification.findOne({ "code": Config.data.NOTIFICATION.subConfigs.RESET_PASSWORD.value }).then(objTemplate => {
				let template = "";
				if (!objTemplate) {
					//default template;
					template = `<html>\n\n<head></head>\n\n<body>\n    Dear {{name}},\n <h4>Reset Passowrd for DIGITAL WALLET {{client}} account.</h4>\n    <p>Your password have been changed. Your new password is <b>{{newpassowrd}}</b> .</p>\n</body>\n\n</html>`;
					template = template.replace("{{name}}", name);
					template = template.replace("{{client}}", client);
					template = template.replace("{{newpassowrd}}", newpassowrd);
				} else {
					template = objTemplate.body;
					template = template.replace("{{name}}", name);
					template = template.replace("{{client}}", client);
					template = template.replace("{{newpassowrd}}", newpassowrd);
				}
				let data = {
					subject: "DIGITAL WALLET - Reset Password for " + client + " account",
					toAddresses: email,
					template: template
				};

				awspinpoint.sendAwsPinPointMail(data).then(result => {
					resolve({ data: result });
				}, err => {
					reject(err);

				});

			});

		}, err => {
			reject(err);
		});
	},


	/**** 
		 * @author  Dev02
		 * @function: sendPassword
		 * @creator  : Dev02: init function
	  */

	sendPassword: async (params) => {
		try {
			let { newpassword, user, client, expiredAt } = params;
			client = client || "officer";
			user.client = client;
			//Notification code will be change during development. depend on Database.
			let code = Config.data.NOTIFICATION.subConfigs[`RESET_PASSWORD_${client.toUpperCase()}`].value
			if (code) {
				let notification = await Notification.findOne({ code });
				if (!notification) {
					return ({})
				}
				let data = {
					client, newpassword, name: user.name, surname: user.surname, expiredAt
				};
				Notification.pushTemplateToSingleUser({ templateId: notification.id, user, data });
			}
		} catch (err) {
			log.logFile('MailController', 'sendPassword', err.message)
			return ({})
		}
	},

	/**** 
		 * @author  Dev04
		 * @function: sendOTP for Officer Login Verify step
		 * @creator  : Dev04: init function
	  */

	sendOTP: async (params) => {
		try {
			let { client, user } = params;
			client = client || "officer";
			//Notification code will be change during development. depend on Database.
			Notification.findOne({ "code": Config.data.NOTIFICATION.subConfigs.OFFICER_LOGIN_OTP.value }).then(async objTemplate => {
				Notification.pushTemplateToSingleUser({ templateId: objTemplate.id, user, data: params });
			});

		} catch (err) {
			log.logFile('MailController', 'sendOTP_forOfficer', err.message)
			return ({})
		}
	},

};

