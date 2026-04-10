module.exports = async function (job, doneJob) {
    try {
        //do processing event
        let metadata = job.data;//WFEvent

        await SMS.deliverSMSImpl(metadata);

        doneJob();
    } catch (e) {
        sails.log(e);
        doneJob(e);
    }
}
