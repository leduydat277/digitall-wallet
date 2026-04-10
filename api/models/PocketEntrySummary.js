/**
 * PocketEntrySummary.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const moment = require("moment");

module.exports = {

    attributes: {
        // new data model
        pocket: { type: "string", required: true }, // id of pocket
        openBalance: { type: "number", columnType: "integer", defaultsTo: 0 },
        closeBalance: { type: "number", columnType: "integer", defaultsTo: 0 },
        client: { type: 'string', required: true },
        user: { type: 'string', required: true }, // id of user
        personalIncome: { type: 'json', defaultsTo: {} },
        personalExpense: { type: 'json', defaultsTo: {} },
        businessIncome: { type: 'json', defaultsTo: {} },
        businessExpense: { type: 'json', defaultsTo: {} },
        date: { type: "string", required: true }
        // end new data model
    },

    cronJobSummaryPocketEntry: async (meta) => {
        return await cronJobSummaryPocketEntry(meta)
    },

    cronJobSummaryCustomerPocket: async (meta) => {
        return await cronJobSummaryPocketEntry({ ...meta, client: "customer" })
    },
    cronJobSummaryAgentPocket: async (meta) => {
        console.log("start cronJobSummaryAgentPocket")
        return await cronJobSummaryPocketEntry({ ...meta, client: "agent" })
    },
    cronJobSummaryMerchantPocket: async (meta) => {
        return await cronJobSummaryPocketEntry({ ...meta, client: "merchant" })
    },
    cronJobSummaryBookkeepingPocketEntry: async (meta) => {
        return await cronJobSummaryBookkeepingPocketEntry(meta)
    },

    summaryPocketEntryByTime: async (meta) => {
        try {
            let { startDate, endDate, listPockets = [], client } = meta
            for (
                let curDate = moment(startDate);
                curDate.diff(endDate, "days", "YYYY-MM-DD") <= 0;
                curDate.add(1, "days")
            ) {

                await summaryPocketEntryByDate(curDate, listPockets, client)
            }

            meta = {}
            startDate = '', endDate = '', listPockets = []
            return true
        } catch (error) {
            console.error("summaryPocketEntryByTime " + error.toString());
        }
    },

    createPocketEntrySummary: async (pocket) => {
        try {
            if (!pocket) { return false }
            let date = new Date(moment(moment().subtract(1, 'days').format("YYYY-MM-DD")).toDate());

            if (pocket && !Array.isArray(pocket)) {
                pocket = [pocket]
            }
            pocket = await Pocket.find({ where: { id: pocket }, select: ["user", "client"] })
            let pocketEntrySummary = []
            pocket.forEach(poc => pocketEntrySummary.push({
                createdAt: new Date(), pocket: poc.id, closeBalance: 0,
                openBalance: 0, client: poc.client, user: poc.user, date: moment(date).format("YYYY-MM-DD")
            }))
            pocketEntrySummary = await PocketEntrySummary.createEach(pocketEntrySummary);
            return pocketEntrySummary;

        } catch (error) {
            console.log("PocketEntrySummary createPocketEntrySummary error: ", error)
            return false

        }
    },
    summaryBookkeepingPocketEntryByTime: async (meta) => {
        try {
            let { startDate, endDate, pocket } = meta
            for (
                let curDate = moment(startDate);
                curDate.diff(endDate, "days", "YYYY-MM-DD") <= 0;
                curDate.add(1, "days")
            ) {
                let bookkeepingSummary = await calculateBookkeeping(curDate, pocket.user, pocket.id);
                if (bookkeepingSummary && Object.keys(bookkeepingSummary).length) {
                    await PocketEntrySummary.getDatastore().manager.collection(PocketEntrySummary.tableName).updateOne({
                        user: pocket.user, date: moment(new Date(moment(curDate).startOf('day'))).format("YYYY-MM-DD")
                    }, { $set: bookkeepingSummary });
                }
            }
            meta = {}
            startDate = '', endDate = '', pocket = {}
            return true
        } catch (error) {
            console.error("summaryBookkeepingPocketEntryByTime " + error.toString());
        }
    }
};


async function cronJobSummaryPocketEntry(meta) {
    try {
        const { extra } = meta;
        if (!extra || !Array.isArray(extra)) {
            console.log("Param extra invalid")
            return
        };

        let { client,
            startDate = moment().format("YYYY-MM-DD"), //"2021-08-13"
            endDate = moment().format("YYYY-MM-DD"),
        } = meta
        startDate = moment(startDate).subtract(1, 'days').format("YYYY-MM-DD");
        endDate = moment(endDate).subtract(1, 'days').format("YYYY-MM-DD");

        eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
            className: 'pocketentrysummary',
            funcName: 'summaryPocketEntryByTime',
            metadata: {
                startDate: moment(startDate).toISOString(),
                endDate: moment(endDate).toISOString(),
                listPockets: extra,
                client
            }
        });

        console.log('cronjob', 'end_cronJobSummaryPocketEntry', '- time:', new Date());
        return true;

    } catch (error) {
        console.error(error);
        console.log('cronjob', 'end_cronJobSummaryPocketEntry', 'ERROR', new Date());
        return false;

    }
}

async function summaryPocketEntryByDate(curDate, listPockets = [], client) {
    try {
        if (new Date(curDate) <= new Date("2024-03-16")) {
            console.log("Date in begin, init data")
            let summaries = []
            for (const pocket of listPockets) {
                let summary = { createdAt: new Date(), date: moment(curDate).format("YYYY-MM-DD"), user: pocket.user, client, pocket: pocket.id, closeBalance: 0, openBalance: 0 }
                summaries.push(summary)
            }
            await PocketEntrySummary.createEach(summaries);
            return summaries
        }
        const listPocketIds = listPockets.map(poc => poc.id)

        let prevDate = moment(curDate).subtract(1, "days") // get prevDate
        const SORT_DATE_ASC = "createdAt ASC";

        //query prevSummaries by prevdate vs listPocketIds
        let prevSummaries = (await PocketEntrySummary.find({
            where: {
                pocket: listPocketIds,
                date: {
                    ">=": moment(common.getDateTimeFormat(prevDate, 'start')).format("YYYY-MM-DD"),
                    "<=": moment(common.getDateTimeFormat(prevDate)).format("YYYY-MM-DD"),
                },
            },
        }).sort(SORT_DATE_ASC)) || [];


        if (prevSummaries && prevSummaries.length == 0) {
            prevSummaries = await summaryPocketEntryByDate(prevDate, listPockets, client)
        }

        let listPrevPocketIds = [], prevSummariesMapping = {}, summaries = []

        for (const prevSum of prevSummaries) {
            listPrevPocketIds.push(prevSum.pocket)
            prevSummariesMapping[prevSum.pocket] = prevSum
        }

        // calculate movement by query currentEntries by date vs pocketIds;
        const movement = await calculateMovement(listPocketIds, curDate, SORT_DATE_ASC)

        for (const pocket of listPockets) {
            let bookkeepingSummary = await calculateBookkeeping(curDate, pocket.user, pocket.id);
            let summary = { createdAt: new Date(), date: moment(curDate).format("YYYY-MM-DD"), user: pocket.user, client, pocket: pocket.id, ...bookkeepingSummary }
            if (!prevSummariesMapping[pocket.id]) {
                summary = {
                    ...summary,
                    openBalance: 0,
                    closeBalance: movement[pocket.id].credit - movement[pocket.id].debit
                }
            } else {
                summary = {
                    ...summary,
                    openBalance: prevSummariesMapping[pocket.id].closeBalance,
                    closeBalance: prevSummariesMapping[pocket.id].closeBalance + movement[pocket.id].credit - movement[pocket.id].debit
                }
            }
            summaries.push(summary)
        }

        await PocketEntrySummary.createEach(summaries);
        console.log("Create success: summaries.length: " + summaries.length + " Date: " + curDate.toISOString());
        // summaries = []
        prevSummaries = []

        return summaries;
    } catch (error) {
        console.error("summaryPocketEntryByDate error" + error);
        return false;
    }
}

async function calculateMovement(listPocketIds, curDate, SORT_DATE_ASC) {
    let movement = {}

    try {
        // Find PocketEntries  in PocketEntry with >=startDate && <endDate
        const currentEntries =
            (await PocketEntry.find({
                or: [{ debit: listPocketIds }, { credit: listPocketIds }],
                createdAt: {
                    ">=": common.getDateTimeFormat(curDate, "start"),
                    "<=": common.getDateTimeFormat(curDate),
                },
            }).sort(SORT_DATE_ASC)) || [];



        for (const pocketId of listPocketIds) {
            let debit = 0, credit = 0;
            const currentEntriesByPocketId = currentEntries && currentEntries.length && currentEntries.filter((etr) => etr.credit === pocketId || etr.debit === pocketId) || [];

            if (currentEntriesByPocketId.length)
                currentEntriesByPocketId.forEach((ent) => {
                    if (ent.credit || ent.debit) {
                        if (ent.credit === pocketId) {
                            credit += ent.amount
                        } else if (ent.debit === pocketId) {
                            debit += ent.amount;
                        } else {
                            console.log("calculateMovement: credit and debit not match, entry.id: " + listPocketIds);
                        }
                    } else {
                        console.log("calculateMovement: credit and debit not match, entry.id: " + listPocketIds);
                    }
                });

            movement[pocketId] = { debit, credit }
        }
    } catch (error) {
        console.log("calculateMovement:" + error);
    } finally {
        return movement
    }


}
async function cronJobSummaryBookkeepingPocketEntry(meta) {
    try {
        const { extra } = meta;
        if (!extra || !Array.isArray(extra)) {
            console.log("Param extra invalid")
            return
        };

        let { startDate = moment().format("YYYY-MM-DD"), //"2021-08-13"
            endDate = moment().format("YYYY-MM-DD"),
        } = meta
        startDate = moment(startDate).subtract(1, 'days').format("YYYY-MM-DD");
        endDate = moment(endDate).subtract(1, 'days').format("YYYY-MM-DD");
        for (pocket of extra) {
            eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
                className: 'pocketentrysummary',
                funcName: 'summaryBookkeepingPocketEntryByTime',
                metadata: {
                    startDate: moment(startDate).toISOString(),
                    endDate: moment(endDate).toISOString(),
                    pocket
                }
            });
        }

        console.log('cronjob', 'end_cronJobSummaryBookkeepingPocketEntry', '- time:', new Date());
        return true;

    } catch (error) {
        console.error(error);
        console.log('cronjob', 'end_cronJobSummaryBookkeepingPocketEntry', 'ERROR', new Date());
        return false;

    }
}
async function calculateBookkeeping(curDate, userId = "", pocketId = "") {
    if (!curDate || !userId || !pocketId) return {};
    try {
        let transDate = {
            $gte: new Date(moment(curDate).startOf('day').format()),
            $lt: new Date(moment(curDate).endOf('day').format())
        }

        let options = {
            pocket: pocketId,
            transDate: transDate
        }

        let db = sails.getDatastore(sails.config.models.datastore).manager;
        let trans = await db.collection('walletentry').find(options).toArray();
        let arrTransRefId = [];
        let senderTransRefIds = [];
        let receiverTransRefIds = [];
        let serviceIds = [];
        trans.map(t => {
            arrTransRefId.push(t.transRefId);
            if (t.entryType === 'out') senderTransRefIds.push(t.transRefId);
            if (t.entryType === 'in') receiverTransRefIds.push(t.transRefId);
            serviceIds.push(t.service);
        })
        let pocketEntries = await PocketEntry.getDatastore().manager.collection(PocketEntry.tableName).aggregate(
            [
                {
                    $match: {
                        transRefId: { $in: arrTransRefId },
                        $or: [
                            { credit: pocketId },
                            { debit: pocketId }
                        ]
                    }
                },
                {
                    $group: {
                        _id: {
                            transRefId: "$transRefId", debit: "$debit", date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, credit: "$credit", currency: '$currency', transType: '$transType'
                        },
                        amount: { $sum: "$amount" }
                    }
                }
            ]
        ).toArray();
        let detail = {
            personalIncome: {},
            businessIncome: {},
            personalExpense: {},
            businessExpense: {}
        };
        let configService = Config.data.SERVICE;
        if (!configService || configService && !configService.subConfigs.IMPROVE_BOOKEEPING) return {};
        let configMapping = configService.subConfigs.IMPROVE_BOOKEEPING.value;
        configMapping = typeof configMapping === 'string' ? JSON.parse(configMapping) : configMapping;
        let serviceCodes = {};
        (await Service.find({ id: serviceIds }).select(["code"]) || []).map(t => { serviceCodes[t.id] = t.code })
        pocketEntries.forEach(t => {
            let txn = trans.find(i => i.transRefId == t._id.transRefId);
            let amountIn = t?._id?.credit === pocketId ? t.amount : 0;
            let amountOut = t?._id?.debit === pocketId ? t.amount : 0;
            if (receiverTransRefIds.includes(t._id.transRefId)) {
                let cfgMapping = (configMapping.find(t => t.services.includes(serviceCodes[txn.service])) || {
                    income: { code: "other", title: { en: "Other", th: "Other" } }
                }).income;
                if (txn.category == 'personal') {
                    if (!detail['personalIncome']) detail['personalIncome'] = {};
                    if (!detail['personalIncome'][[cfgMapping.code]]) detail['personalIncome'][cfgMapping.code] = { title: cfgMapping.title, amount: 0, count: 0, txnIds: [] };
                    detail['personalIncome'][cfgMapping.code].amount += amountIn - amountOut;
                    if (!detail['personalIncome'][cfgMapping.code].txnIds.includes(txn.transRefId)) {
                        detail['personalIncome'][cfgMapping.code].count += 1;
                        detail['personalIncome'][cfgMapping.code].txnIds.push(txn.transRefId);
                    }
                }
                if (txn.category == 'business') {
                    if (!detail['businessIncome']) detail['businessIncome'] = {};
                    if (!detail['businessIncome'][cfgMapping.code]) detail['businessIncome'][cfgMapping.code] = { title: cfgMapping.title, amount: 0, count: 0, txnIds: [] };
                    detail['businessIncome'][cfgMapping.code].amount += amountIn - amountOut;
                    if (!detail['businessIncome'][cfgMapping.code].txnIds.includes(txn.transRefId)) {
                        detail['businessIncome'][cfgMapping.code].count += 1;
                        detail['businessIncome'][cfgMapping.code].txnIds.push(txn.transRefId);
                    }
                }
            }
            if (senderTransRefIds.includes(t._id.transRefId)) {
                let cfgMapping = (configMapping.find(t => t.services.includes(serviceCodes[txn.service])) || {
                    expense: { code: "other", title: { en: "Other", th: "Other" } }
                }).expense;
                if (txn.category == 'personal') {
                    if (!detail['personalExpense']) detail['personalExpense'] = {};
                    if (!detail['personalExpense'][[cfgMapping.code]]) detail['personalExpense'][cfgMapping.code] = { title: cfgMapping.title, amount: 0, count: 0, txnIds: [] };
                    detail['personalExpense'][cfgMapping.code].amount += amountOut - amountIn;
                    if (!detail['personalExpense'][cfgMapping.code].txnIds.includes(txn.transRefId)) {
                        detail['personalExpense'][cfgMapping.code].count += 1;
                        detail['personalExpense'][cfgMapping.code].txnIds.push(txn.transRefId);
                    }

                }
                if (txn.category == 'business') {
                    if (!detail['businessExpense']) detail['businessExpense'] = {};
                    if (!detail['businessExpense'][cfgMapping.code]) detail['businessExpense'][cfgMapping.code] = { title: cfgMapping.title, amount: 0, count: 0, txnIds: [] };
                    detail['businessExpense'][cfgMapping.code].amount += amountOut - amountIn;
                    if (!detail['businessExpense'][cfgMapping.code].txnIds.includes(txn.transRefId)) {
                        detail['businessExpense'][cfgMapping.code].count += 1;
                        detail['businessExpense'][cfgMapping.code].txnIds.push(txn.transRefId);
                    }
                }
            }
        })
        return detail;
    } catch (e) {
        console.log('calculateBookkeeping failed ====' + e.stack);
        return {}
    }
}