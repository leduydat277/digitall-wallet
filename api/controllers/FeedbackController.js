/**
 * FeedbackController
 *
 * @description :: Server-side logic for managing Feedbacks
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
	postFeedBack: async (req, res) => {
		try {
			let { type, issueType, feedback, file, email } = req.body;
			let { user, client } = req.info;
			
			if (!type || (type != 'suggestion' && type != 'issue') || !issueType || !feedback) {
				return res.invalidParams();
			}

			let valueToSet = {
				type: type,
				issueType: issueType,
				feedback: feedback,
				images: [],
				email: email || "",
				user: { id: user.id, phone: user.phone, code: user.code, name: user.name, client: client.code }
			};

			//handle file is more than 1 file. for multi files upload
			if (req.files && req.files.file && req.files.file.length > 0) {
				let arr = [];

				for (let i = 0; i < req.files.file.length; i++) {
					let check = common.validateFileImage(req.files.file[i]);
					if (!check) {
						return res.error(respCode.get(res, respCode.ERR_FORMAT_IMAGE))
					}
					let p = new Promise((resolve, reject) => {
						common.uploadImage(req.files.file[i]).then(dt => {
							valueToSet.images.push(dt.data);
							resolve(dt)
						}, err => {
							resolve({ message: err.message })
						})

					})
					arr.push(p);
				}
				Promise.all(arr).then(doneAll => {
					Feedback.create(valueToSet).then(objResult => {
						return res.ok({ data: objResult, message: 'Create Success' });
					}, err => {
						log.logFile('FeedbackController', 'postFeedBack')
						return res.serverError();
					})
				}, err => {
					log.logFile('FeedbackController', 'postFeedBack')
					return res.serverError();
				})


			} else {
				let objResult = await Feedback.create(valueToSet);
				return res.ok({ data: objResult });

			}
		} catch (err) {
			return res.serverError();

		}
	}
}



