const crypto = require('crypto');

module.exports = {
    request: {
        checkRequest: (func, body) => {
            let raw = func;
            Object.keys(body).forEach(key => {
                raw += `-${body[key]}`;
            })
            let criteria = crypto.createHash('md5').update(raw).digest("hex");

            if (cache.request[criteria])
                return null;
            cache.request[criteria] = body;
            return criteria;
        },

        removeRequest: (criteria) => {
            delete cache.request[criteria];
        }
    },

    data: {
        /**
         *
         * @param model
         * @param cacheFunc: row => {//dosomething}
         */
        loadData: (model, cacheFunc) => {
            if (!model || !sails.models[model]) return;
            sails.models[model].cache = {};
            sails.models[model].find().then(documents => {
                documents.forEach(d => {
                    if (!!cacheFunc)
                        cacheFunc(d);
                    else
                        sails.models[model].cache[d.id] = d;
                })
            })
        }
    },


}
