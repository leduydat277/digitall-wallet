/**
 * LanguageController
 *
 * @description :: Server-side logic for managing languages
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {

    getListLanguage: async (req, res) => {
        let data = await Language.find().sort({id:1})
        return res.ok({ data })
    }

};

