/**
 * SecurityQuestionController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

   findSecurityQuestion: async (req, res) => {
      try {
         let { skip = 0, limit = 10, question, createdBy, updatedBy, startDate, endDate } = req.body;
         let query = { where: { isDeleted: false } }

         if (question)
            query.where['question.en'] = { 'contains': question }
         if (createdBy)
            query.where['createdBy.name'] = { 'contains': createdBy }
         if (updatedBy)
            query.where['updatedBy.name'] = { 'contains': updatedBy }
         if (startDate) {
            endDate = endDate || new Date();
            query.where.createdAt = {
               '>=': common.getDateTimeFormat(startDate, 'start'),
               '<=': common.getDateTimeFormat(endDate, 'end')
            }
         }

         let total = await SecurityQuestion.count(query).meta({ enableExperimentalDeepTargets: true });
         query.skip = skip;
         query.limit = limit;
         let data = await SecurityQuestion.find(query).sort('id desc').meta({ enableExperimentalDeepTargets: true });

         res.ok({ total, data });
      } catch (err) {
         res.serverError();
      }
   },

   createSecurityQuestion: async (req, res) => {
      try {
         let { question } = req.body;
         let { user, client } = req.info;

         let totalQuestionLimit = Config.data.SECURITY_QUESTION.subConfigs.COUNT_QUESTION.value;
         let totalQuestion = await SecurityQuestion.count({ isDeleted: false });
         if (totalQuestion >= totalQuestionLimit)
            return res.error(respCode.get(res, respCode.SECURITY_QUESTION_EXCEEDED_LIMIT))


         if (!question || typeof question != 'object' || !Object.keys(question).length || !question.en) return res.invalidParams();

         let existed = await SecurityQuestion.find({ ['question.en']: question.en.trim(), isDeleted: false }).meta({ enableExperimentalDeepTargets: true }).limit(1);
         if (existed.length)
            return res.error(respCode.get(res, respCode.SECURITY_QUESTION_EXISTED_DATA));

         for (const key in question) {
            question[key] = question[key].trim();
         }

         await SecurityQuestion.create({ question: question, createdBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });
         return res.ok();
      } catch (err) {
         log.logFile('SecurityQuestionController', 'createSecurityQuestion', 'error', err.stack);
         return res.serverError();
      }
   },

   updateSecurityQuestion: async (req, res) => {
      try {
         let { question, id } = req.body;
         let { user, client } = req.info;

         if (!id || !question || typeof question != 'object' || !Object.keys(question).length || !question.en)
            return res.invalidParams();

         let current = await SecurityQuestion.findOne({ id, isDeleted: false });
         if (!current)
            return res.notFound();

         let exists = await SecurityQuestion.find({ id: { '!=': id }, ['question.en']: question.en.trim(), isDeleted: false }).meta({ enableExperimentalDeepTargets: true }).limit(1);
         if (exists.length)
            return res.error(respCode.get(res, respCode.SECURITY_QUESTION_EXISTED_DATA));

         for (const key in question) {
            question[key] = question[key].trim();
         }

         await SecurityQuestion.updateOne({ id }).set({ question: question, updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });

         return res.ok();
      } catch (err) {
         log.logFile('SecurityQuestionController', 'updateSecurityQuestion', 'error', err.stack);
         return res.serverError();
      }
   },

   activateSecurityQuestion: async (req, res) => {
      try {
         let { id } = req.body;
         let { user, client } = req.info;

         if (!id)
            return res.invalidParams();

         let current = await SecurityQuestion.findOne({ id, isDeleted: false });
         if (!current)
            return res.notFound();

         await SecurityQuestion.updateOne({ id }).set({ status: 'active', updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });

         res.ok();
      } catch (err) {
         log.logFile('SecurityQuestionController', 'activateSecurityQuestion', 'error', err.stack);
         res.serverError();
      }
   },

   inactivateSecurityQuestion: async (req, res) => {
      try {
         let { id } = req.body;
         let { user, client } = req.info;

         if (!id)
            return res.invalidParams();

         let current = await SecurityQuestion.findOne({ id, isDeleted: false });
         if (!current)
            return res.notFound();

         await SecurityQuestion.updateOne({ id }).set({ status: 'inactive', updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });

         res.ok();
      } catch (err) {
         log.logFile('SecurityQuestionController', 'inactivateSecurityQuestion', 'error', err.stack);
         res.serverError();
      }
   },

   deleteSecurityQuestion: async (req, res) => {
      try {
         let { id, note } = req.body;
         let { user, client } = req.info;

         if (!id || !note)
            return res.invalidParams();

         let current = await SecurityQuestion.findOne({ id, isDeleted: false });
         if (!current)
            return res.notFound();

         let collection = await Auth.getDatastore().manager.collection(Auth.tableName);
         let usedData = await collection.find({ [`securityQuestion.${id}`]: { $exists: true } }).limit(1).toArray();
         if (usedData.length)
            return res.error({ message: 'Can not delete this security question because it is being used.' })

         await SecurityQuestion.updateOne({ id }).set({ isDeleted: true, note, updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code } });

         res.ok();
      } catch (err) {
         log.logFile('SecurityQuestionController', 'deleteSecurityQuestion', 'error', err.stack);
         res.serverError();
      }
   },
   saveAdvanceSecurityQuestion: async (req, res) => {
      try {
         let { subConfigs, id, code } = req.body
         let officer = req.info.user;
         if (!subConfigs?.length || !id || !code) return res.invalidParams()

         let cfg = await Config.findOne({ id })
         if (!cfg) return res.notFound()

         if (cfg.code != code || cfg.code !== 'SECURITY_QUESTION') { return res.dataInvalid() }

         let valueToSet = {
            subConfigs: _.cloneDeep(cfg.subConfigs),
            updatedBy: {
               id: officer.id, name: officer.name, roles: officer.roles
            }
         }

         for (let item of subConfigs) {
            if (valueToSet.subConfigs[item.key] && ['COUNT_QUESTION', 'MUST_CORRECT', 'MUST_FILL'].some(x => x == item.key)) valueToSet.subConfigs[item.key].value = item.value
         }

         let rs = await Config.update({ id }, valueToSet)
         redis.publish('CONFIG_UPDATED', 'CONFIG_UPDATED');
         return res.ok();
      } catch (error) {
         log.logFile('SecurityQuestionController', 'saveAdvanceSecurityQuestion', 'error', error.stack);
         res.serverError();
      }
   }
};

