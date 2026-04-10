module.exports = {
  getLoanProducts: async (req, res) => {
    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.GET_LOAN_PRODUCTS_PATH.value
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.mesage});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },
  getLoanProductDetail: async (req, res) => {
    try {
      let {catalog_code} = req.body;
      if (!catalog_code) return res.invalidParams();

      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.GET_LOAN_PRODUCT_DETAIL_PATH.value,
        null,
        {catalog_code}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.message});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },
  loanCalculator: async (req, res) => {
    let {catalog = {} , amount, loanTerm} = req.body;
    if ( !catalog.catalog_code || !amount || !loanTerm) return res.invalidParams();

    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.LOAN_CALCULATOR_PATH.value,
        null,
        {catalog, amount, loanTerm}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.message});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },
  getApplicationStatus: async (req, res) => {
    const {user} = req.info;
    let {catalogCode} = req.body
    if(!catalogCode) return res.invalidParams()
    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.APPLICATION_STATUS_PATH.value,
        null,
        {...req.body, phone: user.phone}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.message});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },
  getLoanHistory: async (req, res) => {
    const {user} = req.info;
    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.LOAN_HISTORY_PATH.value,
        null,
        {...req.body, phone: user.phone}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.errorMsg});
      }

      res.ok({data: result.metadata, total: result.total});
    } catch (e) {
      res.serverError();
    }
  },
  getLoanRepaymentSchedule: async (req, res) => {
    const {user} = req.info;
    const {account_number,due_date} = req.body;
    if (!account_number) return res.invalidParams();

    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.LOAN_REPAYMENT_SCHEDULE_PATH.value,
        null,
        {account_number,due_date}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.message});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },
  getLoanActiveByProduct: async (req, res) => {
    const {user} = req.info;
    const {catalogCode} = req.body;
    if (!catalogCode) return res.invalidParams();

    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.ACTIVATED_LOAN_PATH.value,
        null,
        {phone: user.phone, catalogCode}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.errorMsg});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },
  userCheckApplication: async (req, res) => {
    const {user} = req.info;
    let {catalogCode} = req.body;
    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.CHECK_APPLICATION_PATH.value,
        null,
        {phone: user.phone, catalogCode}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.errorMsg});
      }

      res.ok({data: result.metadata});
    } catch (e) {
      res.serverError();
    }
  },
  userGetDivision: async (req, res) => {
    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.GET_DIVISION_PATH.value,
        null,
        {}
      );
      if (!result || result.errorCode !== 0) {
        return res.error({message: result.errorMsg});
      }

      res.ok({data: result.metadata});
    } catch (e) {
      res.serverError();
    }
  },
  userGetLoanPurpose: async (req, res) => {
    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.GET_LOANPURPOSE_PATH.value,
        null,
        {}
      );
      if (!result || result.errorCode !== 0) {
        return res.error({message: result.errorMsg});
      }

      res.ok({data: result.metadata});
    } catch (e) {
      res.serverError();
    }
  },
  userGetProvince: async (req, res) => {
    try {
      let {country} = req.body;
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.GET_PROVINCE_PATH.value,
        null,
        {country}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.mesage});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },
  userGetDistrict: async (req, res) => {
    try {
      let {province} = req.body;
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.GET_DISTRICT_PATH.value,
        null,
        {province}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.mesage});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },

  userGetWorkingDay: async (req, res) => {
    try {
      let result = await restApi.request(
        Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value +
          Config.data.BRIDGE.subConfigs.GET_WORKING_DAY.value,
        null,
        {}
      );
      if (!result || result.err !== 0) {
        return res.error({message: result.mesage});
      }

      res.ok({data: result.data});
    } catch (e) {
      res.serverError();
    }
  },
};
