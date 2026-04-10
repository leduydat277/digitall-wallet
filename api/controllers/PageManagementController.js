/**
 * PageManagementController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */



module.exports = {

   getAllPages: async (req, res) => {
      try {
         const { id } = req.body
         let pages = await PageManagement.find(id ? { code: id } : {}).sort("id DESC");
         if (pages) res.ok({ data: pages })
         else return res.invalidParams()
      } catch (error) {
         console.log(error);
         return
      }
   },

   create: async (req, res) => {
      try {
         const { name, desc } = req.body
         if (!name) {
            return res.invalidParams()
         }
         let body = {
            ...req.body,
            apiInitiated: 'list',
            desc: desc,
            name: name,
            code: common.createCode(20),
            createdAt: new Date()
         }
         let create = await PageManagement.create(body)
         if (!create) {
            res.invalidParams()
         } else res.ok({ data: create })

      } catch (error) {
         console.log(error);
         res.serverError();
      }
   },

   update: async (req, res) => {
      try {
         const { sid } = req.body
         if (!sid) {
            return res.badRequest();
         }
         let body = { ...req.body, updatedAt: new Date() }
         let update = await PageManagement.update({ code: sid }, { ...body })
         if (update) res.ok({ data: update })
         else return res.invalidParams()

      } catch (error) {
         console.log(error);
         res.serverError()
      }
   },

   delete: async (req, res) => {
      try {
         const { id } = req.body
         if (!id) { res.invalidParams(); return false }
         let del = await PageManagement.destroy({ id })
         if (del) res.ok({ data: 'delete success' })
         else res.invalidParams()
      } catch (error) {
         console.log(error);
         res.serverError()
      }
   }
}
