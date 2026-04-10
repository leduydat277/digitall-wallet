/**
 * Core/CardController
 *
 * @description :: Server-side logic for managing core/cards
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
	decodeIPN: (req, res) => {
        let { data } = req.body;
        res.ok({data: JSON.parse(payment.decodeIPN(data))});
    },

    linkBankCard: (req, res) => {
        let { type } = req.query;
        let user = req.info.user;
        let client = req.info.client;

        if (!type) return res.send(res.i18n('error_ask_try_again'));
        payment.getCardForm(client.code + ':' + user.id, type === Card.TYPE.INTER? 'CreditCard':'AtmCard', req.ip).then(html => {
            res.send(html);
        }, err => {
            res.send(res.i18n('error') + err.message)
        })
    },

    unlinkBankCard: (req, res) => {
        let { cid } = req.body;
        let user = req.info.user;
        let client = req.info.client;

        if (!cid) return res.badRequest();

        Card.delete({id: cid}, {deletedBy: {id: user.id, name: user.name, client: client.code}}).then(rs => {
            if(rs.length){
                payment.deleteToken(rs[0]).then(pgResult => {
                    pubsub.publish('CARD_DELETED', {card: rs[0]})
                    res.ok();
                }, err => {
                    res.serverError({message:  err.message});
                })
            }else
                res.ok();
        })
    },

    findCards: (req, res) => {
        let {user, client} = req.info;
        Card.find({where: { user: user.id, client: client.code}, select: Card.PUBLIC_FIELDS}).then(cards => {
            res.ok({ data: cards })
        }, err => {
            sails.log(err);
            res.serverError({message: err.message});
        })
    },
};

