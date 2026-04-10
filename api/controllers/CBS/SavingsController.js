const moment = require('moment');
module.exports = self = {
  getInterestRate: async (req, res) => {
    try {
      let {limit = 0, skip = 0} = req.body;
      let option = {
        method: 'POST',
        url: Config.data.BRIDGE.subConfigs.BILLER_LIST_INTEREST_RATE.value,
        form: {page_size: limit, page_index: skip},
      };
      let result = await restApi.postBridge(option);

      if (!result || result.err !== 0) return res.error({message: result.message});

      result.data.data['early_withdraw_rate'] =
        result?.data?.data?.items?.[0]?.early_withdraw_rate || 0;

      return res.ok({data: result.data.data});
    } catch (err) {
      console.log('getInterestRate', err.message);
      return res.serverError({message: err.message});
    }
  },

  getAccountOfCustomer: async (req, res) => {
    try {
      let {user} = req.info;
      const {customer_type} = req.body;

      let option = {
        method: 'POST',
        url: Config.data.BRIDGE.subConfigs.BILLER_GET_LIST_FIXED_DEPOSIT.value,
        form: {phone: user.phone, customer_type: customer_type || 'C'},
      };

      let result = await restApi.postBridge(option);
      if (!result || result.err !== 0) return res.error({message: result.message, error: result});

      let deposits = await CBS_SavingAccount.find({
        where: {walletCustomerId: user.id, status: 'active'},
        select: ['cbsAccountNumber', 'estimateInterestRate'],
      });

      let totalAmount = 0;

      let depositAccount = [];
      result.data.data.items.forEach(ele => {
        let depositExist = deposits.find(item => item.cbsAccountNumber === ele.account_number);
        if (depositExist) {
          totalAmount += Number(ele.balance);
          depositAccount.push({...ele, ...depositExist});
        }
      });

      return res.ok({
        data: {
          totalAmount,
          items: depositAccount,
        },
      });
    } catch (err) {
      console.log('getAccountOfCustomer', err.message);
      return res.serverError({message: err.message});
    }
  },

  detailDepositAccount: async (req, res) => {
    try {
      const {accountNumber} = req.body;
      const checkValidAccount = await CBS_SavingAccount.validateFXAccount(
        accountNumber,
        req.info.user
      );
      if (!checkValidAccount) return res.error({message: 'Invalid Account Number'});

      let option = {
        method: 'POST',
        url: Config.data.BRIDGE.subConfigs.BILLER_DETAIL_DEPOSIT_ACCOUNT.value,
        form: {
          account_number: accountNumber,
        },
      };

      let result = await restApi.postBridge(option);

      if (!result || result.err !== 0) return res.error({message: result.message});
      return res.ok({data: result.data.data});
    } catch (err) {
      console.log('getAccountOfCustomer', err.message);
      return res.serverError({message: err.message});
    }
  },

  estimateInterestRate: async (req, res) => {
    try {
      const {catalog_code, current_balance} = req.body;

      if (!catalog_code || !current_balance) return res.error({message: 'Invalid Parameters'});
      let option = {
        method: 'POST',
        url: Config.data.BRIDGE.subConfigs.BILLER_ESTIMATE_INTEREST_RATE.value,
        form: {
          catalog_code,
          current_balance,
        },
      };

      let result = await restApi.postBridge(option);

      if (!result || result.err !== 0) return res.error({message: result.message});
      return res.ok({data: result.data.data});
    } catch (err) {
      console.log('getAccountOfCustomer', err.message);
      return res.serverError({message: err.message});
    }
  },
  getListSavingAccounts: async (req, res) => {
    try {
      let data = req.body;
      let fieldSearch = [
        'walletCustomerId',
        'cbsCustomerCode',
        'status',
        'cbsAccountNumber',
        'phone',
        'phoneCode',
        'catalogCode',
      ];
      data.skip = data.skip || 0;
      data.limit = Math.min(data.limit || constant.NUM_LIST_ITEM, constant.NUM_LIST_ITEM);
      if (data.type == 'export') {
        data.limit = Number.MAX_SAFE_INTEGER;
      }

      let options = {where: {}};
      fieldSearch.forEach(key => {
        if (data[key]) options.where[key] = data[key];
      });

      if (data.maturityDateStart && data.maturityDateEnd) {
        options.where['maturityDate'] = {
          '>=': moment(moment(data.maturityDateStart).format('YYYY-MM-DD 00:00:00')).toDate(),
          '<=': moment(moment(data.maturityDateEnd).format('YYYY-MM-DD 23:59:59')).toDate(),
        };
      }

      let count = await CBS_SavingAccount.count({...options});
      if (!count) return res.notFound();
      options.skip = data.skip;
      options.limit = data.limit;
      let result = await CBS_SavingAccount.find({...options}).sort('id DESC');
      if (data.type !== 'export') {
        return res.ok({data: result, count, hasMore: result >= data.limit});
      }
      for (let item of result) {
        item.maturityDate = moment(item.maturityDate).format('YYYY-MM-DD HH:mm');
      }
      let dt = await exportFile.genFile(
        {data: result},
        constant.EXPORT_TEMP.REPORT_SAVING_ACCOUNT,
        constant.EXPORT_NAME.REPORT_SAVING_ACCOUNT
      );
      return res.ok(dt);
    } catch (error) {
      return res.serverError();
    }
  },
  exportListSavingAccounts: async (req, res) => {
    try {
      req.body.type = 'export';
      return self.getListSavingAccounts(req, res);
    } catch (error) {
      return res.serverError();
    }
  },
};