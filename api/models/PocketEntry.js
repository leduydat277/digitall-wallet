/**
 * PocketJournal.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

module.exports = {

    attributes: {
        // new data model
        transRefId: { type: 'string', required: true },
        service: { type: 'string', required: true },
        serviceName: { type: 'string', defaultsTo: '', allowNull: true },

        amount: { type: 'number', columnType: 'float', defaultsTo: 0 },
        currency: { type: 'string', required: true },
        desc: { type: 'string', defaultsTo: '', allowNull: true },

        debit: { type: 'string', defaultsTo: '', allowNull: true },
        debitSettlement: { type: 'string', defaultsTo: '', allowNull: true }, //T + n
        debitN: { type: 'number', columnType: 'integer' },
        credit: { type: 'string', defaultsTo: '', allowNull: true },
        creditSettlement: { type: 'string', defaultsTo: '', allowNull: true }, //T + n
        creditN: { type: 'number', columnType: 'integer' },

        statusDebit: { type: 'string', isIn: ["pending", "settled"], defaultsTo: 'settled' }, //isIn: ['scheduled', 'settled', 'inProgress-instanceId'],
        statusCredit: { type: 'string', isIn: ["pending", "settled"], defaultsTo: 'settled' }, //isIn: ['scheduled', 'settled', 'inProgress-instanceId'],
        transType: { type: 'string', isIn: ['normal', 'reversal'], defaultsTo: 'normal' },
        originTransRefId: { type: 'string', allowNull: true },
        stepOrder: { type: 'number', columnType: "integer", defaultsTo: 0 }
        // end new data model
    },


    createPocketEntries: async (journalEntry, dbSession) => {
        let entries = [], transDate = new Date();
        journalEntry.glSteps.forEach(step => {
            //console.log('check type: ', step.debit.type, step.credit.type)
            if (step.debit.type == 'productLevel' || step.credit.type == 'productLevel') {
                entries.push({
                    transRefId: journalEntry.transaction.id,
                    service: journalEntry.transaction.service,
                    serviceName: journalEntry.transaction.name,
                    amount: step.amount,
                    currency: journalEntry.transaction.currency,

                    debit: step.debit.pocketId,
                    debitSettlement: step.debit.settlement,
                    debitN: 1 || step.debit.n,

                    credit: step.credit.pocketId,
                    creditSettlement: step.credit.settlement,
                    creditN: 1 || step.credit.n,

                    statusDebit: step.debit.type == 'productLevel' && step.debit.settlement == 'T+n' ? 'pending' : 'settled',
                    statusCredit: step.credit.type == 'productLevel' && step.credit.settlement == 'T+n' ? 'pending' : 'settled',
                    desc: step.desc,
                    transType: journalEntry.transaction.transType,
                    originTransRefId: journalEntry.transaction.originTransRefId,
                    stepOrder: step.stepOrder,
                    createdAt: transDate, updatedAt: transDate
                });
            }
        });

        if (entries.length == 0)
            return null;

        const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(PocketEntry.tableName);
        return collection.insertMany(entries, { session: dbSession });
    },

    cronjobSettlePockets: async (meta) => {
        let startDate = new Date();

        let settlement = meta.settlement, n = meta.n;
        console.log('cronjobSettlePockets 000: ', startDate.toLocaleString(), new Date().toLocaleString(), settlement, n);


        let pocketEntryCollection = PocketEntry.getDatastore().manager.collection(PocketEntry.tableName);
        let numDocumentInProcess = 10000, processId = 'inProcess-' + constant.INSTANCE_ID;

        //find scheduled entries
        let scheduledEntries = await pocketEntryCollection.find({
            status: 'pending',
            $or: [
                { debit: { $ne: null }, debitSettlement: settlement, debitN: n },
                { credit: { $ne: null }, creditSettlement: settlement, creditN: n }
            ],
            createdAt: {
                $gte: moment().subtract(0, 'days').startOf('date').toDate(),
                $lte: moment().subtract(0, 'days').endOf('date').toDate()
            }
        }, { '_id': 1 }).limit(numDocumentInProcess).toArray();

        console.log('cronjobSettlePockets 111: ', startDate.toLocaleString(), new Date().toLocaleString(), scheduledEntries.length);

        if (!scheduledEntries || scheduledEntries.length == 0) {
            console.log('cronjobSettlePockets 101010: ', startDate.toLocaleString(), new Date().toLocaleString());
            return true;// have no scheduled entry left
        }

        // get ids of scheduled entries then save to an array
        let objectIds = scheduledEntries.map(el => el._id)


        //lock scheduled entries with specific processId
        let lockedEntries = await pocketEntryCollection.updateMany({
            _id: { $in: objectIds }, status: 'scheduled'
        }, {
            $set: {
                status: processId
            },
        });

        console.log('cronjobSettlePockets 222: ', startDate.toLocaleString(), new Date().toLocaleString(), lockedEntries.result);

        //get scheduled entries associate with process id
        let pocketEntriesInProcess = await pocketEntryCollection.find({
            _id: { $in: objectIds }, status: processId
        }, {
            '_id': 1, 'debit': 1, 'credit': 1, 'amount': 1
        }).limit(numDocumentInProcess).toArray();

        console.log('cronjobSettlePockets 333: ', startDate.toLocaleString(), new Date().toLocaleString(), pocketEntriesInProcess.length);

        if (!pocketEntriesInProcess || pocketEntriesInProcess.length == 0)
            return false; //the entries processed by other node

        // calculate balance fluctuations
        let pocketIds = {}, entryObjectIds = []; //<pocketId: amount>
        pocketEntriesInProcess.forEach(el => {
            entryObjectIds.push(el._id);
            let amount = el.amount;
            if (el.debit)
                pocketIds[el.debit] = (pocketIds[el.debit] || 0) - amount;
            if (el.credit)
                pocketIds[el.credit] = (pocketIds[el.credit] || 0) + amount;
        })

        //transactions settle pocket
        const dbSession = mongoConnector.getSession();
        try {
            await dbSession.withTransaction(async function () {
                let pocketCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('pocket');
                let pocketArray = Object.keys(pocketIds);
                console.log('cronjobSettlePockets 333: ', startDate.toLocaleString(), new Date().toLocaleString(), pocketArray.length);

                for (let i = 0; i < pocketArray.length; i++) {
                    let pocketId = pocketArray[i];
                    // console.log('aaa: ', pocketId, pocketIds[pocketId])
                    await pocketCollection.updateOne({ _id: ObjectId(pocketId) }, {
                        $inc: {
                            balance: pocketIds[pocketId]
                        }
                    }, { session: dbSession });
                }

                console.log('cronjobSettlePockets 444: ', startDate.toLocaleString(), new Date().toLocaleString());


                //if everything is success, update entries to settled status
                let pocketEntryCollectionTxt = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(PocketEntry.tableName);
                let unlockedEntries = await pocketEntryCollectionTxt.updateMany({
                    _id: { $in: entryObjectIds }
                }, {
                    $set: {
                        status: 'settled'
                    },
                }, { session: dbSession });

                meta.count = (meta.count || 0) + numDocumentInProcess;
                console.log('cronjobSettlePockets 555: ', startDate.toLocaleString(), new Date().toLocaleString(), meta.count);

            })
        } catch (e) {
            //if error occurs, everything will be reversed auto by mongo transaction
            let unlockedEntries = await pocketEntryCollection.updateMany({
                _id: { $in: entryObjectIds }
            }, {
                $set: {
                    status: 'pending'
                },
            });
            console.log('cronjobSettlePockets -1-1-1: ', startDate.toLocaleString(), new Date().toLocaleString());

            sails.log(e);
        }
        //check next fragment of entries
        PocketEntry.cronjobSettlePockets(meta).then(rs => {
        });
        return false; //
    },

    cronjobPocketSettlementImpl: async (meta) => {
        let settlementDates = 4;
        do {
            let endOneTPlus = false;
            do {
                const dbSession = mongoConnector.getSession();
                try {
                    await dbSession.withTransaction(async function () {
                        console.log('pocket finding: ', new Date().toLocaleString(), settlementDates, moment().subtract(settlementDates, 'days').endOf('date').toDate());
                        let entryColl = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(PocketEntry.tableName);
                        let entries = await entryColl.find({
                            createdAt: { $lte: moment().subtract(0, 'days').endOf('date').toDate() },
                            $or: [{ statusDebit: 'pending', debitN: settlementDates },
                            { statusCredit: 'pending', creditN: settlementDates }]
                        }, { _id: 1 }).limit(10000).toArray();

                        console.log('pocket found: ', entries.length)

                        if (entries.length == 0)
                            return endOneTPlus = true;

                        console.log('entry: ', entries.length, entries[0])
                        let entryIds = [];
                        entries.forEach(e => { entryIds.push(e._id) });
                        let balanceSummary = await entryColl.aggregate(
                            [
                                { $match: { _id: { $in: entryIds } } },
                                {
                                    $group: {
                                        _id: { debit: "$debit", debitN: "$debitN", statusDebit: "$statusDebit", date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, credit: "$credit", creditN: "$creditN", statusCredit: "$statusCredit" },
                                        amount: { $sum: "$amount" },
                                        count: { $sum: 1 }
                                    }
                                }
                            ], { session: dbSession }
                        ).toArray();

                        // console.log('check rs: ', balanceSummary);
                        console.log('found: ', new Date().toLocaleString());

                        let pockets = {};
                        balanceSummary.forEach(group => {
                            if (group._id.debit && group._id.debitN == settlementDates && group._id.statusDebit == 'pending') {
                                pockets[group._id.debit] = pockets[group._id.debit] || 0;
                                pockets[group._id.debit] -= group.amount;
                            }

                            if (group._id.credit && group._id.creditN == settlementDates && group._id.statusCredit == 'pending') {
                                pockets[group._id.credit] = pockets[group._id.credit] || 0;
                                pockets[group._id.credit] += group.amount;
                            }
                        })

                        console.log('len: ', Object.keys(pockets).length, new Date().toLocaleString());
                        let pocketIds = Object.keys(pockets);
                        for (let pocketId of pocketIds) {
                            console.log('pcoket: ', pocketId)
                            await Pocket.credit(pocketId, pockets[pocketId], dbSession);
                        }

                        console.log('update done: ', new Date().toLocaleString());

                        let rsDebit = await entryColl.updateMany({
                            _id: { $in: entryIds }, debitN: settlementDates, statusDebit: 'pending'
                        }, { $set: { statusDebit: "settled", updatedAt: new Date() } }
                            , { session: dbSession }
                        );

                        let rsCredit = await entryColl.updateMany({
                            _id: { $in: entryIds }, creditN: settlementDates, statusCredit: 'pending'
                        }, { $set: { statusCredit: "settled", updatedAt: new Date() } }
                            , { session: dbSession }
                        );

                        console.log('done: ', new Date().toLocaleString(), rsDebit.result.nModified, rsCredit.result.nModified);

                    })
                } catch (e) {
                    console.log('Exception come here: ', e.message);
                }
            } while (!endOneTPlus)

            settlementDates -= 1;
        } while (settlementDates > 0)
    },

    cronjobInternalPocketSettlement: async (meta) => {
        try {
            let currentDate = (meta || {}).currentDate || moment().format('YYYY-MM-DD');
            let existedEvent = await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).findOne({ className: 'pocketentry', 'metadata.currentDate': currentDate });
            if (existedEvent) {
                console.log('cronjobInternalPocketSettlement DUPPLICATED');
                return;
            }

            //create event for cronjob
            let event = {
                name: 'Cronjob Internal Pocket Settlement',
                type: 'sequence', // single/batch
                status: 'pending',
                className: 'pocketentry',
                funcName: 'cronjobInternalPocketSettlementFunc',
                metadata: meta || { currentDate: moment().format('YYYY-MM-DD') },
                createdAt: new Date(), updatedAt: new Date()
            }
            let rs = await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).insertOne(event);
            let parentEvent = rs.ops[0];
            event.metadata.eventId = parentEvent._id.toString();
            eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, event);
        } catch (e) {
            console.log('cronjobInternalPocketSettlement FAILED: ', e);
        }
    },

    cronjobInternalPocketSettlementFunc: async (meta) => {
        let { eventId, currentDate } = meta;
        try {
            let settlementDate = (meta || {}).currentDate || moment().format('YYYY-MM-DD');
            let settlementStartTime = moment(settlementDate).subtract(1, "days").startOf("date");
            let settlementEndTime = moment(settlementDate).subtract(1, "days").endOf("date");

            //console.log('check date: ', settlementStartTime.toDate().toLocaleString(), settlementEndTime.toDate().toLocaleString());

            let summary = await PocketEntry.getDatastore().manager.collection(PocketEntry.tableName).aggregate(
                [
                    {
                        $match: {
                            createdAt: { $gte: settlementStartTime.toDate(), $lt: settlementEndTime.toDate() },
                            $or: [{ debitSettlement: 'T+n' }, { creditSettlement: 'T+n' }]
                        }
                    },
                    {
                        $group: {
                            _id: {
                                debit: "$debit",
                                debitSettlement: "$debitSettlement",
                                date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                                credit: "$credit",
                                creditSettlement: "$creditSettlement",
                                currency: '$currency'
                            },
                            amount: { $sum: "$amount" },
                            count: { $sum: 1 }
                        }
                    }
                ]).toArray();

            let balances = {}
            summary.forEach(el => {
                if (el._id.debitSettlement == 'T+n') {
                    balances[el._id.debit] = balances[el._id.debit] || 0;
                    balances[el._id.debit] -= el.amount;
                }

                if (el._id.creditSettlement == 'T+n') {
                    balances[el._id.credit] = balances[el._id.credit] || 0;
                    balances[el._id.credit] += el.amount;
                }
            })

            let events = [], cronjobDate = new Date();
            Object.keys(balances).forEach(pocketId => {
                events.push({
                    name: 'Cronjob Internal Pocket Settlement ' + pocketId,
                    type: 'parallel', // single/batch
                    status: 'pending',
                    className: 'pocket',
                    funcName: 'cronjobInternalPocketSettlementImpl',
                    metadata: {
                        pocketId: pocketId,
                        amount: balances[pocketId],
                        settlementDate: moment().format('YYYY-MM-DD'), //real date do settlement
                        transactionDate: settlementStartTime.format('YYYY-MM-DD'), // transaction date
                    },
                    createdAt: cronjobDate, updatedAt: cronjobDate
                })
            })

            if (events.length == 0) {
                await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, {
                    $set: {
                        status: 'done',
                        errorMsg: 'No pocket updated',
                        finishedAt: new Date()
                    }
                });
                return;
            }

            //insert event
            let dbSession = mongoConnector.getSession();
            try {
                await dbSession.withTransaction(async function () {
                    const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(MessageEvent.tableName);
                    //console.log('check insert: ', MessageEvent.tableName, events.length, events[0])

                    let insertRs = await collection.insertMany(events, { session: dbSession });
                    events = insertRs.ops;
                    await collection.updateOne({ _id: ObjectId(eventId) }, {
                        $set: {
                            status: 'done',
                            finishedAt: new Date()
                        }
                    }, { session: dbSession });

                })
            } catch (e) {
                console.log('cronjobInternalPocketSettlement INSERT CHILD EVENT FAILED: ', e);
                await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, {
                    $set: {
                        status: 'failed',
                        errorMsg: e.message,
                        finishedAt: new Date()
                    }
                });
                return;
            }
            //public event
            events.forEach(el => {
                el.metadata.eventId = el._id.toString();
                eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, el);
            });
            //await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({_id: ObjectId(eventId)}, {$set: {status: 'done', finishedAt: new Date()}});
        } catch (e) {
            console.log('cronjobInternalPocketSettlement FAILED: ', e);
            await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, {
                $set: {
                    status: 'failed',
                    errorMsg: e.message,
                    finishedAt: new Date()
                }
            });

        }
    },

    cronjobInternalPocketSettlementImpl: async (meta) => {
        let { pocketId, amount, settlementDate, transactionDate, eventId } = meta;

        let dbSession = mongoConnector.getSession();
        try {
            await dbSession.withTransaction(async function () {
                const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(MessageEvent.tableName);
                await collection.updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', finishedAt: new Date() } }, { session: dbSession });

                await Pocket.credit(pocketId, amount, dbSession);
            })
        } catch (e) {
            console.log('cronjobInternalPocketSettlementImpl SETTLE POCKET FAILED: ', e);
            await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
        }
    }
};

