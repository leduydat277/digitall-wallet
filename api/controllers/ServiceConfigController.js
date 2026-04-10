/**
 * ServiceConfigController
 *
 * @description :: Server-side logic for managing Serviceconfigs
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {

    revertFormatConfig: async (req, res) => {
        let offers = await OfferFactory.find()
        let serviceConfig = await ServiceConfig.find()
        let notifications = ''
        for (let item of serviceConfig) {
            let offer = offers.find(i => i.id === item.offer)
            if (offer && (offer.role == 'agent' || offer.role == 'merchant')) {
                notifications = {
                    sender: {
                        status: (item.notifications.sender && item.notifications.sender.status == true) ? true : false,
                        isBusiness: true,
                        template: {
                            owner: (item.notifications.sender) ? item.notifications.sender.template : null, //empty means not set - not send
                            user: null //empty means not set - not send
                        }
                    },
                    receiver: {
                        status: (item.notifications.receiver && item.notifications.receiver.status == true) ? true : false,
                        isBusiness: true,
                        template: {
                            owner: (item.notifications.receiver) ? item.notifications.receiver.template : null, //empty means not set - not send
                            user: null //empty means not set - not send
                        }
                    },
                    beneficiary: {
                        status: (item.notifications.beneficiary && item.notifications.beneficiary.status == true) ? true : false,
                        isBusiness: false,
                        template: {
                            user: (item.notifications.beneficiary) ? item.notifications.beneficiary.template : null //empty means not set - not send
                        }

                    },
                    depositor: {
                        status: (item.notifications.depositor && item.notifications.depositor.status == true) ? true : false,
                        isBusiness: false,
                        template: {
                            user: (item.notifications.depositor) ? item.notifications.depositor.template : null
                        }
                    }
                }
            } else if (offer && offer.role == 'customer') {
                notifications = {
                    sender: {
                        status: (item.notifications.sender && item.notifications.sender.status == true) ? true : false,
                        isBusiness: false,
                        template: {
                            owner: null, //empty means not set - not send
                            user: (item.notifications.sender) ? item.notifications.sender.template : null //empty means not set - not send
                        }
                    },
                    receiver: {
                        status: (item.notifications.receiver && item.notifications.receiver.status == true) ? true : false,
                        isBusiness: false,
                        template: {
                            owner: null, //empty means not set - not send
                            user: (item.notifications.receiver) ? item.notifications.receiver.template : null //empty means not set - not send
                        }
                    },
                    beneficiary: {
                        status: (item.notifications.beneficiary && item.notifications.beneficiary.status == true) ? true : false,
                        isBusiness: false,
                        template: {
                            user: (item.notifications.beneficiary) ? item.notifications.beneficiary.template : null //empty means not set - not send
                        }

                    },
                    depositor: {
                        status: (item.notifications.depositor && item.notifications.depositor.status == true) ? true : false,
                        isBusiness: false,
                        template: {
                            user: (item.notifications.depositor) ? item.notifications.depositor.template : null
                        }
                    }
                }
            }

            if (notifications) {
                await ServiceConfig.update({ where: { id: item.id } }, { notifications: notifications })
            }
        }
        let data = await ServiceConfig.find()
        return res.ok({ data: data })


    }



};



