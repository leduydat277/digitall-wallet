module.exports = async function (job, doneJob) {
    try {
        //do processing event
        let metadata = job.data;//WFEvent
        log.logFile('pushHandler', 'push', JSON.stringify(metadata));
        await Firebase.deliverPushImpl(metadata);

        doneJob();
    } catch (e) {
        sails.log(e);
        doneJob(e);
    }
}
