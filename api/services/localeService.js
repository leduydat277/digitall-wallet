const { AsyncLocalStorage } = require('node:async_hooks');
const asyncLocalStorage = new AsyncLocalStorage();

const localeService = {
   runWithLocale(locale, fn) {
      asyncLocalStorage.run({ locale }, fn);
   },

   getLocale() {
      const store = asyncLocalStorage.getStore();
      if (!store) {
         return sails.config.i18n.defaultLocale || 'en';
      }
      return store.locale;
   },
};
module.exports = localeService;