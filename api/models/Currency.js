/**
 * Currency.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const parseString = require('xml2js').parseString;

module.exports = {
  cache: {},

  attributes: {
    code: { type: "string", required: true },
    glCode: { type: "string", allowNull: true }, //code de tao ma tai khoan gl - https://en.wikipedia.org/wiki/ISO_4217
    name: { type: "string", required: true },
    status: {
      type: "number",
      isIn: [0, 1],
      defaultsTo: 0,
      columnType: "integer",
    }, //active, inactive
    lockedBy: { type: "json", defaultsTo: {} }, //{id, name, roles}
    activatedBy: { type: "json", defaultsTo: {} }, //{id, name, roles}
    statusChangedAt: { type: "ref", columnType: "datetime" },
    exRate: { type: "number", columnType: "float" },
    createdBy: { type: "json", defaultsTo: {} },
    isDefault: { type: "boolean", defaultsTo: false },
  },

  importCurrency: () => {
    return new Promise((resolve, reject) => {
      let data = [
        {
          code: "AFN",
          name: "Afghani",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "ALL",
          name: "Lek",
        },
        {
          code: "DZD",
          name: "Algerian Dinar",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "AOA",
          name: "Kwanza",
        },
        {
          code: "XCD",
          name: "East Caribbean Dollar",
        },

        {
          code: "XCD",
          name: "East Caribbean Dollar",
        },
        {
          code: "ARS",
          name: "Argentine Peso",
        },
        {
          code: "AMD",
          name: "Armenian Dram",
        },
        {
          code: "AWG",
          name: "Aruban Florin",
        },
        {
          code: "AUD",
          name: "Australian Dollar",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "AZN",
          name: "Azerbaijanian Manat",
        },
        {
          code: "BSD",
          name: "Bahamian Dollar",
        },
        {
          code: "BHD",
          name: "Bahraini Dinar",
        },
        {
          code: "BDT",
          name: "Taka",
        },
        {
          code: "BBD",
          name: "Barbados Dollar",
        },
        {
          code: "BYN",
          name: "Belarusian Ruble",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "BZD",
          name: "Belize Dollar",
        },
        {
          code: "XOF",
          name: "CFA Franc BCEAO",
        },
        {
          code: "BMD",
          name: "Bermudian Dollar",
        },
        {
          code: "INR",
          name: "Indian Rupee",
        },
        {
          code: "BTN",
          name: "Ngultrum",
        },
        {
          code: "BOB",
          name: "Boliviano",
        },
        {
          code: "BOV",
          name: "Mvdol",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "BAM",
          name: "Convertible Mark",
        },
        {
          code: "BWP",
          name: "Pula",
        },
        {
          code: "NOK",
          name: "Norwegian Krone",
        },
        {
          code: "BRL",
          name: "Brazilian Real",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "BND",
          name: "Brunei Dollar",
        },
        {
          code: "BGN",
          name: "Bulgarian Lev",
        },
        {
          code: "XOF",
          name: "CFA Franc BCEAO",
        },
        {
          code: "BIF",
          name: "Burundi Franc",
        },
        {
          code: "CVE",
          name: "Cabo Verde Escudo",
        },
        {
          code: "KHR",
          name: "Riel",
        },
        {
          code: "XAF",
          name: "CFA Franc BEAC",
        },
        {
          code: "CAD",
          name: "Canadian Dollar",
        },
        {
          code: "KYD",
          name: "Cayman Islands Dollar",
        },
        {
          code: "XAF",
          name: "CFA Franc BEAC",
        },
        {
          code: "XAF",
          name: "CFA Franc BEAC",
        },
        {
          code: "CLP",
          name: "Chilean Peso",
        },
        {
          code: "CLF",
          name: "Unidad de Fomento",
        },
        {
          code: "CNY",
          name: "Yuan Renminbi",
        },
        {
          code: "AUD",
          name: "Australian Dollar",
        },
        {
          code: "AUD",
          name: "Australian Dollar",
        },
        {
          code: "COP",
          name: "Colombian Peso",
        },
        {
          code: "COU",
          name: "Unidad de Valor Real",
        },
        {
          code: "KMF",
          name: "Comoro Franc",
        },
        {
          code: "CDF",
          name: "Congolese Franc",
        },
        {
          code: "XAF",
          name: "CFA Franc BEAC",
        },
        {
          code: "NZD",
          name: "New Zealand Dollar",
        },
        {
          code: "CRC",
          name: "Costa Rican Colon",
        },
        {
          code: "XOF",
          name: "CFA Franc BCEAO",
        },
        {
          code: "HRK",
          name: "Kuna",
        },
        {
          code: "CUP",
          name: "Cuban Peso",
        },
        {
          code: "CUC",
          name: "Peso Convertible",
        },
        {
          code: "ANG",
          name: "Netherlands Antillean Guilder",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "CZK",
          name: "Czech Koruna",
        },
        {
          code: "DKK",
          name: "Danish Krone",
        },
        {
          code: "DJF",
          name: "Djibouti Franc",
        },
        {
          code: "XCD",
          name: "East Caribbean Dollar",
        },
        {
          code: "DOP",
          name: "Dominican Peso",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "EGP",
          name: "Egyptian Pound",
        },
        {
          code: "SVC",
          name: "El Salvador Colon",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "XAF",
          name: "CFA Franc BEAC",
        },
        {
          code: "ERN",
          name: "Nakfa",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "ETB",
          name: "Ethiopian Birr",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "FKP",
          name: "Falkland Islands Pound",
        },
        {
          code: "DKK",
          name: "Danish Krone",
        },
        {
          code: "FJD",
          name: "Fiji Dollar",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "XPF",
          name: "CFP Franc",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "XAF",
          name: "CFA Franc BEAC",
        },
        {
          code: "GMD",
          name: "Dalasi",
        },
        {
          code: "GEL",
          name: "Lari",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "GHS",
          name: "Ghana Cedi",
        },
        {
          code: "GIP",
          name: "Gibraltar Pound",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "DKK",
          name: "Danish Krone",
        },
        {
          code: "XCD",
          name: "East Caribbean Dollar",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "GTQ",
          name: "Quetzal",
        },
        {
          code: "GBP",
          name: "Pound Sterling",
        },
        {
          code: "GNF",
          name: "Guinea Franc",
        },
        {
          code: "XOF",
          name: "CFA Franc BCEAO",
        },
        {
          code: "GYD",
          name: "Guyana Dollar",
        },
        {
          code: "HTG",
          name: "Gourde",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "AUD",
          name: "Australian Dollar",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "HNL",
          name: "Lempira",
        },
        {
          code: "HKD",
          name: "Hong Kong Dollar",
        },
        {
          code: "HUF",
          name: "Forint",
        },
        {
          code: "ISK",
          name: "Iceland Krona",
        },
        {
          code: "INR",
          name: "Indian Rupee",
        },
        {
          code: "IDR",
          name: "Rupiah",
        },
        {
          code: "XDR",
          name: "SDR (Special Drawing Right)",
        },
        {
          code: "IRR",
          name: "Iranian Rial",
        },
        {
          code: "IQD",
          name: "Iraqi Dinar",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "GBP",
          name: "Pound Sterling",
        },
        {
          code: "ILS",
          name: "New Israeli Sheqel",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "JMD",
          name: "Jamaican Dollar",
        },
        {
          code: "JPY",
          name: "Yen",
        },
        {
          code: "GBP",
          name: "Pound Sterling",
        },
        {
          code: "JOD",
          name: "Jordanian Dinar",
        },
        {
          code: "KZT",
          name: "Tenge",
        },
        {
          code: "KES",
          name: "Kenyan Shilling",
        },
        {
          code: "AUD",
          name: "Australian Dollar",
        },
        {
          code: "KPW",
          name: "North Korean Won",
        },
        {
          code: "KRW",
          name: "Won",
        },
        {
          code: "KWD",
          name: "Kuwaiti Dinar",
        },
        {
          code: "KGS",
          name: "Som",
        },
        {
          code: "LAK",
          name: "Kip",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "LBP",
          name: "Lebanese Pound",
        },
        {
          code: "LSL",
          name: "Loti",
        },
        {
          code: "ZAR",
          name: "Rand",
        },
        {
          code: "LRD",
          name: "Liberian Dollar",
        },
        {
          code: "LYD",
          name: "Libyan Dinar",
        },
        {
          code: "CHF",
          name: "Swiss Franc",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "MOP",
          name: "Pataca",
        },
        {
          code: "MKD",
          name: "Denar",
        },
        {
          code: "MGA",
          name: "Malagasy Ariary",
        },
        {
          code: "MWK",
          name: "Malawi Kwacha",
        },
        {
          code: "MYR",
          name: "Malaysian Ringgit",
        },
        {
          code: "MVR",
          name: "Rufiyaa",
        },
        {
          code: "XOF",
          name: "CFA Franc BCEAO",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "MRO",
          name: "Ouguiya",
        },
        {
          code: "MUR",
          name: "Mauritius Rupee",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "XUA",
          name: "ADB Unit of Account",
        },
        {
          code: "MXN",
          name: "Mexican Peso",
        },
        {
          code: "MXV",
          name: "Mexican Unidad de Inversion (UDI)",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "MDL",
          name: "Moldovan Leu",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "MNT",
          name: "Tugrik",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "XCD",
          name: "East Caribbean Dollar",
        },
        {
          code: "MAD",
          name: "Moroccan Dirham",
        },
        {
          code: "MZN",
          name: "Mozambique Metical",
        },
        {
          code: "THB",
          name: "Kyat",
        },
        {
          code: "NAD",
          name: "Namibia Dollar",
        },
        {
          code: "ZAR",
          name: "Rand",
        },
        {
          code: "AUD",
          name: "Australian Dollar",
        },
        {
          code: "NPR",
          name: "Nepalese Rupee",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "XPF",
          name: "CFP Franc",
        },
        {
          code: "NZD",
          name: "New Zealand Dollar",
        },
        {
          code: "NIO",
          name: "Cordoba Oro",
        },
        {
          code: "XOF",
          name: "CFA Franc BCEAO",
        },
        {
          code: "NGN",
          name: "Naira",
        },
        {
          code: "NZD",
          name: "New Zealand Dollar",
        },
        {
          code: "AUD",
          name: "Australian Dollar",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "NOK",
          name: "Norwegian Krone",
        },
        {
          code: "OMR",
          name: "Rial Omani",
        },
        {
          code: "PKR",
          name: "Pakistan Rupee",
        },
        {
          code: "USD",
          name: "US Dollar",
        },

        {
          code: "PAB",
          name: "Balboa",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "PGK",
          name: "Kina",
        },
        {
          code: "PYG",
          name: "Guarani",
        },
        {
          code: "PEN",
          name: "Sol",
        },
        {
          code: "PHP",
          name: "Philippine Peso",
        },
        {
          code: "NZD",
          name: "New Zealand Dollar",
        },
        {
          code: "PLN",
          name: "Zloty",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "QAR",
          name: "Qatari Rial",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "RON",
          name: "Romanian Leu",
        },
        {
          code: "RUB",
          name: "Russian Ruble",
        },
        {
          code: "RWF",
          name: "Rwanda Franc",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "SHP",
          name: "Saint Helena Pound",
        },
        {
          code: "XCD",
          name: "East Caribbean Dollar",
        },
        {
          code: "XCD",
          name: "East Caribbean Dollar",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "XCD",
          name: "East Caribbean Dollar",
        },
        {
          code: "WST",
          name: "Tala",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "STD",
          name: "Dobra",
        },
        {
          code: "SAR",
          name: "Saudi Riyal",
        },
        {
          code: "XOF",
          name: "CFA Franc BCEAO",
        },
        {
          code: "RSD",
          name: "Serbian Dinar",
        },
        {
          code: "SCR",
          name: "Seychelles Rupee",
        },
        {
          code: "SLL",
          name: "Leone",
        },
        {
          code: "SGD",
          name: "Singapore Dollar",
        },
        {
          code: "ANG",
          name: "Netherlands Antillean Guilder",
        },
        {
          code: "XSU",
          name: "Sucre",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "SBD",
          name: "Solomon Islands Dollar",
        },
        {
          code: "SOS",
          name: "Somali Shilling",
        },
        {
          code: "ZAR",
          name: "Rand",
        },

        {
          code: "SSP",
          name: "South Sudanese Pound",
        },
        {
          code: "EUR",
          name: "Euro",
        },
        {
          code: "LKR",
          name: "Sri Lanka Rupee",
        },
        {
          code: "SDG",
          name: "Sudanese Pound",
        },
        {
          code: "SRD",
          name: "Surinam Dollar",
        },
        {
          code: "NOK",
          name: "Norwegian Krone",
        },
        {
          code: "SZL",
          name: "Lilangeni",
        },
        {
          code: "SEK",
          name: "Swedish Krona",
        },
        {
          code: "CHF",
          name: "Swiss Franc",
        },
        {
          code: "CHE",
          name: "WIR Euro",
        },
        {
          code: "CHW",
          name: "WIR Franc",
        },
        {
          code: "SYP",
          name: "Syrian Pound",
        },
        {
          code: "TWD",
          name: "New Taiwan Dollar",
        },
        {
          code: "TJS",
          name: "Somoni",
        },
        {
          code: "TZS",
          name: "Tanzanian Shilling",
        },
        {
          code: "THB",
          name: "Baht",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "XOF",
          name: "CFA Franc BCEAO",
        },
        {
          code: "NZD",
          name: "New Zealand Dollar",
        },
        {
          code: "TOP",
          name: "Pa\u2019anga",
        },
        {
          code: "TTD",
          name: "Trinidad and Tobago Dollar",
        },
        {
          code: "TND",
          name: "Tunisian Dinar",
        },
        {
          code: "TRY",
          name: "Turkish Lira",
        },
        {
          code: "TMT",
          name: "Turkmenistan New Manat",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "AUD",
          name: "Australian Dollar",
        },
        {
          code: "UGX",
          name: "Uganda Shilling",
        },
        {
          code: "UAH",
          name: "Hryvnia",
        },
        {
          code: "AED",
          name: "UAE Dirham",
        },
        {
          code: "GBP",
          name: "Pound Sterling",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "USN",
          name: "US Dollar (Next day)",
        },
        {
          code: "UYU",
          name: "Peso Uruguayo",
        },
        {
          code: "UYI",
          name: "Uruguay Peso en Unidades Indexadas (URUIURUI)",
        },
        {
          code: "UZS",
          name: "Uzbekistan Sum",
        },
        {
          code: "VUV",
          name: "Vatu",
        },
        {
          code: "VEF",
          name: "Bol\u00edvar",
        },

        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "USD",
          name: "US Dollar",
        },
        {
          code: "XPF",
          name: "CFP Franc",
        },
        {
          code: "MAD",
          name: "Moroccan Dirham",
        },
        {
          code: "YER",
          name: "Yemeni Rial",
        },
        {
          code: "ZMW",
          name: "Zambian Kwacha",
        },
        {
          code: "ZWL",
          name: "Zimbabwe Dollar",
        },
        {
          code: "XBA",
          name: "Bond Markets Unit European Composite Unit (EURCO)",
        },
        {
          code: "XBB",
          name: "Bond Markets Unit European Monetary Unit (E.M.U.-6)",
        },
        {
          code: "XBC",
          name: "Bond Markets Unit European Unit of Account 9 (E.U.A.-9)",
        },
        {
          code: "XBD",
          name: "Bond Markets Unit European Unit of Account 17 (E.U.A.-17)",
        },
        {
          code: "XTS",
          name: "Codes specifically reserved for testing purposes",
        },
        {
          code: "XXX",
          name: "The codes assigned for transactions where no currency is involved",
        },
        {
          code: "XAU",
          name: "Gold",
        },
        {
          code: "XPD",
          name: "Palladium",
        },
        {
          code: "XPT",
          name: "Platinum",
        },
        {
          code: "XAG",
          name: "Silver",
        },
      ];
      Currency.create(data).then((rs) => {
        resolve({
          err: 0,
        });
      });
    });
  },

  bootstrap: () => {
    pubsub.subscribe("CURRENCY_CREATED", refreshCurrencies);
    pubsub.subscribe("CURRENCY_UPDATED", refreshCurrencies);
    pubsub.subscribe("CURRENCY_DELETED", refreshCurrencies);

    refreshCurrencies();
  },
};

let refreshCurrencies = (msg, data) => {
  Currency.cache = {};
  Currency.find({ where: {}, select: ['code', 'name', 'exRate', 'glCode', 'status'] }).then(currencies => {
    currencies.forEach(c => {
      Currency.cache[c.code] = c;
    })
  })
}



