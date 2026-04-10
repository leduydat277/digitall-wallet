/**
 * GameCardController
 *
 * @description :: Server-side logic for managing Gamecards
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

module.exports = {
    customerFindGameCards: (req, res) => {
        let { skip, limit, date } = req.body;
        let { user } = req.info;

        skip = skip || 0;
        limit = limit || constant.NUM_GET_ITEM;

        if (date) {
            if (date['>=']) date['>='] = moment(date['>=']).startOf('date').toDate();
            if (date['<=']) date['<='] = moment(date['<=']).endOf('date').toDate();
        }

        let query = {
            user: user.id,
            skip, limit, sort: 'id DESC',
            createdAt: date
        }

        Object.keys(query).forEach(key => { !query[key] && delete query[key] });

        GameCard.find(query).then(rs => {
            GameCard.count(query).then(count => {
                res.ok({ data: rs, count })
            })
        }, err => {
            res.serverError({ message: err.message });
        })
    }
};

