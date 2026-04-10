/**
 * ReportSummary.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {

    name: { type: 'string', required: true },
    link: { type: 'string', defaultsTo: '' },// 'Upload/abceass.xlsx'
    user: { type: 'json', required: true }, //{id:'2343545', name:'AAA', client:'officer', role:[]}
    status: { type: 'string', defaultsTo: 'pending' },// pending, cancelled, done, processing
    processedAt: { type: 'ref', columnType: 'datetime' },
    updatedAt: { type: 'ref', columnType: 'datetime' },
    desc: { type: 'string', defaultsTo: '' }//error for export
  },

  bootstrap: () => {
    pubsub.subscribe('EXPORT_FILE', handleExportFile);


  }

};
let handleExportFile = async function (msg, data) {
  try {
    let { user, link, linkFile, template, status, report, desc } = data
    if (!template || !user) {
      console.log("handleExportFile - err - missing template or user")
      return;
    }
    let valueSet = {
      status: status,
      link: link || "",
      processedAt: new Date(),
      desc: desc
    }
    let dt = await ReportSummary.updateOne({ id: report.id }).set(valueSet);
    let templateNotification = (Config.data.NOTIFICATION.subConfigs[template] || {}).value || "";
    if (!templateNotification) {
      return;
    }
    let body = {
      name: user.name,
      phone: user.phone,
      remark: user.remark,
      filename: dt.name,
      processedAt: dt.processedAt,
      createdAt: dt.createdAt,
      link: linkFile
    }
    let notif = await Notification.findOne({
      where: {
        code: templateNotification
      }
    });
    if (notif) {
      Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: body })
    }
    return;
  } catch (err) {
    log.logFile('ReportSummary', 'handleExportFile', err.stack);
    return;

  }

}

