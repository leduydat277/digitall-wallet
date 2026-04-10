/**
 * BillerFormController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
  createBillerForm: (req, res) => {
    BillerForm.createBillerForm(req, res);
  },
  updateBillerForm: (req, res) => {
    BillerForm.updateBillerForm(req, res);
  },
  detailsBillerForm: (req, res) => {
    BillerForm.detailsBillerForm(req, res);
  },

  deleteBillerForm: (req, res) => {
    BillerForm.deleteBillerForm(req, res);
  },
  setStatusBillerForm: (req, res) => {
    BillerForm.setStatusBillerForm(req, res);
  },
  getParams: (req, res) => {
    BillerForm.getParams(req, res);
  },
  getParamsBillerFormSimulator: (req, res) => {
    BillerForm.getParamsBillerFormSimulator(req, res);
  },

  searchBillerForm: (req, res) => {
    BillerForm.searchBillerForm(req, res);
  },
  listAllBillerForm: (req, res) => {
    BillerForm.listAllBillerForm(req, res);
  },

  getListPackages: async function (req, res) {
    try {
      let requestInput = req.body;
      if (!requestInput.serviceId || !requestInput.billerFormId)
        return res.invalidParams();
      let service = await Object.keys(Service.cache)
        .map((g) => Service.cache[g])
        .find((s) => s.id == requestInput.serviceId);
      if (!service)
        return res.error({ status: 404, message: "Service not found" });
      if (service.status === TransactionTrail.STATUS.FAILED) {
        return res.error({
          errorCode: service.errorCode,
          errorMsg: service.errorMsg,
        });
      }

      let billerForm = await BillerForm.findOne({
        id: requestInput.billerFormId,
      });
      if (!billerForm) {
        return res.notFound({ status: 404, message: "BillerForm not found" });
      }
      if (
        requestInput.isNotCallPartner &&
        (requestInput.isNotCallPartner == true ||
          requestInput.isNotCallPartner == "true")
      ) {
        try {
          billerForm.responsePartner =
            billerForm.responsePartner &&
            typeof billerForm.responsePartner == "string"
              ? JSON.parse(billerForm.responsePartner)
              : billerForm.responsePartner || {};
        } catch (error) {
          console.log("error parse json", error);
        }
        return res.ok({
          data: Object.assign({ err: 0 }, billerForm.responsePartner || {}),
        });
      }
      let { user, client } = req.info;
      requestInput.USERID = user.id;
      requestInput.CLIENT = client.code;
      requestInput.OFFERID = user.offer;
      let result = await processRequestStep(billerForm, requestInput);
      if (result && result.err)
        return res.error({ err: result.err, message: result.errorMsg });
      res.ok({ data: result });
    } catch (err) {
      log.logFile("TransactionController", "requestTransaction", err);
      return res.serverError();
    }
  },
  getListPackagesSimulator: async function (req, res) {
    try {
      let requestInput = req.body;
      if (!requestInput.serviceId || !requestInput.billerFormId)
        return res.invalidParams();
      let service = await Object.keys(Service.cache)
        .map((g) => Service.cache[g])
        .find((s) => s.id == requestInput.serviceId);
      if (!service)
        return res.error({ status: 404, message: "Service not found" });
      if (service.status === TransactionTrail.STATUS.FAILED) {
        return res.error({
          errorCode: service.errorCode,
          errorMsg: service.errorMsg,
        });
      }

      let billerForm = await BillerForm.findOne({
        id: requestInput.billerFormId,
      });
      if (!billerForm) {
        return res.notFound({ status: 404, message: "BillerForm not found" });
      }
      if (
        requestInput.isNotCallPartner &&
        (requestInput.isNotCallPartner == true ||
          requestInput.isNotCallPartner == "true")
      ) {
        try {
          billerForm.responsePartner =
            billerForm.responsePartner &&
            typeof billerForm.responsePartner == "string"
              ? JSON.parse(billerForm.responsePartner)
              : billerForm.responsePartner || {};
        } catch (error) {
          console.log("error parse json", error);
        }
        return res.ok({
          data: Object.assign({ err: 0 }, billerForm.responsePartner || {}),
        });
      }
      let user = req.info?.user || {};
      let client = req.info?.client || {};
      requestInput.USERID = user.id || "";
      requestInput.CLIENT = client.code || "";
      requestInput.OFFERID = user.offer || "";
      let result = await processRequestStep(billerForm, requestInput);
      console.log("Kết quả trả về từ bên thứ 3:", result);
      if (result && result.err)
        return res.error({ err: result.err, message: result.errorMsg });
      res.ok({ data: result });
    } catch (err) {
      log.logFile("TransactionController", "requestTransaction", err);
      return res.serverError();
    }
  },

  adminGetBFCorp: async (req, res) => {
    try {
      let { corpId, productId } = req.body;
      if (!corpId || !productId) return res.invalidParams();

      let billerForm = await BillerForm.findOne({
        userId: corpId,
        productId,
      }).select(["id"]);
      if (!billerForm) {
        res.ok({ isExisted: false });
      } else {
        res.ok({ isExisted: true, billerFormId: billerForm.id });
      }
    } catch (error) {
      sails.log(error);
      res.serverError();
    }
  },
};

let processRequestStep = async function (billerForm, requestInput) {
  let url = billerForm.endPointUrl;
  let fullTransBody = Object.assign({}, requestInput);
  try {
    let requestParams = billerForm.requestParams;
    let keys = Object.keys(requestParams);
    for (let i = 0; i < keys.length; i++) {
      let key = keys[i];
      let valueParsed = expression
        .parse(requestParams[key].toString())
        .evaluate(fullTransBody);
      requestParams[key] =
        !!valueParsed && valueParsed.constructor.name == "Promise"
          ? await valueParsed
          : valueParsed;
    }
    let result = await restApi.request(url, "null", requestParams);

    console.log("let result = awai", result);
    result.status = Number(result.err) === 0 ? 0 : 1;
    return result;
  } catch (e) {
    sails.log(e);
    return { status: 1, err: 500, message: e.message };
  }
};
