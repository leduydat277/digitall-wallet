/**
 * PocketTypeController
 *
 * @description :: Server-side logic for managing Pockettypes
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {

    findPocketType: async (req, res) => {
        let types = [];
        let { search } = req.body
        try {


            Object.keys(PocketType.cache).forEach(code => {
                if (search) {
                    let id = PocketType.cache[code].name.toLowerCase();;
                    if (name.indexOf(search.toLowerCase()) > -1) {
                        types.push(PocketType.cache[id])
                    }
                }
                else {
                    types.push(PocketType.cache[code])

                }

            });

            let dataPocket = await PocketType.find()

            return res.ok({ data: dataPocket })
        } catch (err) {
            return res.serverError({ message: err.message });
        }

    },

};

