// Auto-generated from verified 30-scheme compendium & Farmer_Schemes_Categorized_Guide_3.docx



export interface RuleSpec {

  ruleCode: string;

  ruleName: string;

  descriptionEn: string;

  fieldPath: string;

  operator: string;

  expectedValue: unknown;

  isMandatory: boolean;

  verificationStatus: "verified" | "pending_verification";

}



export interface RuleGroupSpec {

  logicalOperator: "AND" | "OR" | "NOT";

  groupName: string;

  rules: RuleSpec[];

  children: RuleGroupSpec[];

}



export interface SchemeSeedItem {

  schemeCode: string;

  slug: string;

  nameEn: string;

  nameHi: string | null;

  nameMr: string | null;

  jurisdiction: "central" | "state";

  stateName: string | null;

  departmentName: string | null;

  primaryPortalUrl: string | null;

  categories: string[];

  summaryEn: string;

  summaryHi: string | null;

  summaryMr: string | null;

  howToApply: string | null;

  eligibilitySummary: string | null;

  helpLine: string;

  helpLineNote: string | null;

  accent: string;

  tag: string;

  benefitType: string;

  amountMinInr: number | null;

  amountMaxInr: number | null;

  subsidyPercentage: number | null;

  installmentsPerYear: number | null;

  benefitDescriptionEn: string;

  verificationStatus: "verified" | "pending_verification";

  versionNumber: number;

  isActive: boolean;

  applicationWindowStatus: "open" | "closed" | "upcoming";

  isPerpetualWindow: boolean;

  requiredDocs: Array<{ code: string; isMandatory: boolean; requiresVerification: boolean }>;

  ruleTree: RuleGroupSpec;

  formInfo: {

    formType: string;

    formName: string;

    portalUrl: string;

    offlinePdfPath: string;

  };

}



export const SCHEME_CATEGORIES_SEED = [

  {

    "code": "income",

    "nameEn": "Income Schemes",

    "nameHi": "आय योजनाएं",

    "nameMr": "उत्पन्न योजना"

  },

  {

    "code": "insurance",

    "nameEn": "Insurance Schemes",

    "nameHi": "बीमा योजनाएं",

    "nameMr": "विमा योजना"

  },

  {

    "code": "irrigation",

    "nameEn": "Irrigation Schemes",

    "nameHi": "सिंचाई योजनाएं",

    "nameMr": "सिंचन योजना"

  },

  {

    "code": "equipment",

    "nameEn": "Equipment Schemes",

    "nameHi": "कृषि उपकरण योजनाएं",

    "nameMr": "कृषी अवजारे योजना"

  },

  {

    "code": "productivity_soil",

    "nameEn": "Fertilizers, Soil & Crop Productivity",

    "nameHi": "उर्वरक, मृदा एवं उत्पादकता",

    "nameMr": "खते, मृदा आणि पीक उत्पादकता"

  },

  {

    "code": "organic",

    "nameEn": "Organic Farming Schemes",

    "nameHi": "जैविक खेती योजनाएं",

    "nameMr": "सेंद्रिय शेती योजना"

  },

  {

    "code": "market_support",

    "nameEn": "Market Support Schemes",

    "nameHi": "बाजार सहायता योजनाएं",

    "nameMr": "बाजारपेठ सहाय्य योजना"

  },

  {

    "code": "accident",

    "nameEn": "Farmer Accident Schemes",

    "nameHi": "किसान दुर्घटना सुरक्षा",

    "nameMr": "शेतकरी अपघात सुरक्षा योजना"

  }

];



export const DOCUMENT_TYPES_SEED = [

  {

    "code": "AADHAAR",

    "nameEn": "Aadhaar Card",

    "nameHi": "आधार कार्ड",

    "nameMr": "आधार कार्ड",

    "hasExpiry": false,

    "issuingAuthority": "UIDAI",

    "howToObtainEn": "Enrol or update at nearest Aadhaar Seva Kendra / CSC.",

    "howToObtainHi": "नजदीकी आधार सेवा केंद्र / CSC पर बनवाएं या अपडेट करें।",

    "howToObtainMr": "जवळच्या आधार सेवा केंद्र / CSC मध्ये नोंदणी किंवा अद्ययावत करा."

  },

  {

    "code": "LAND_7_12",

    "nameEn": "7/12 Land Extract (Satbara)",

    "nameHi": "7/12 भूमि अभिलेख",

    "nameMr": "७/१२ उतारा (सातबारा)",

    "hasExpiry": false,

    "issuingAuthority": "Maharashtra Revenue Dept (Mahabhulekh)",

    "howToObtainEn": "Download digitally signed 7/12 from bhulekh.mahabhumi.gov.in or obtain from Talathi / Maha e-Seva Kendra.",

    "howToObtainHi": "mahabhumi.gov.in से डाउनलोड करें या तलाठी / महा ई-सेवा केंद्र से प्राप्त करें।",

    "howToObtainMr": "mahabhumi.gov.in वरून डिजिटल स्वाक्षरीकृत ७/१२ डाउनलोड करा किंवा तलाठी / महा ई-सेवा केंद्रातून घ्या."

  },

  {

    "code": "LAND_8_A",

    "nameEn": "8-A Khata Extract",

    "nameHi": "8-A खाता उतारा",

    "nameMr": "८-अ उतारा",

    "hasExpiry": false,

    "issuingAuthority": "Maharashtra Revenue Dept (Mahabhulekh)",

    "howToObtainEn": "Obtain from Talathi / Maha e-Seva Kendra or bhulekh.mahabhumi.gov.in.",

    "howToObtainHi": "तलाठी / महा ई-सेवा केंद्र या mahabhumi.gov.in से प्राप्त करें।",

    "howToObtainMr": "तलाठी / महा ई-सेवा केंद्र किंवा mahabhumi.gov.in वरून मिळवा."

  },

  {

    "code": "FERAFAR_6C",

    "nameEn": "Village Form 6-C (Ferafar / Mutation)",

    "nameHi": "फेरफार 6-C उतारा",

    "nameMr": "गाव नमुना ६-क (फेरफार)",

    "hasExpiry": false,

    "issuingAuthority": "Revenue / Talathi Office",

    "howToObtainEn": "Obtain certified mutation entry from Talathi office.",

    "howToObtainHi": "तलाठी कार्यालय से प्राप्त करें।",

    "howToObtainMr": "तलाठी कार्यालयातून प्रमाणित प्रत घ्या."

  },

  {

    "code": "BANK_PASSBOOK",

    "nameEn": "Aadhaar-Seeded Bank Passbook",

    "nameHi": "आधार लिंक्ड बैंक पासबुक",

    "nameMr": "आधार संलग्न बँक पासबुक",

    "hasExpiry": false,

    "issuingAuthority": "Farmer's Bank Branch",

    "howToObtainEn": "Request NPCI Aadhaar DBT seeding at your bank branch.",

    "howToObtainHi": "बैंक शाखा में आधार NPCI DBT सीडिंग कराएं।",

    "howToObtainMr": "तुमच्या बँक शाखेत आधार NPCI DBT सीडिंग करून घ्या."

  },

  {

    "code": "CASTE_CERTIFICATE",

    "nameEn": "Caste Certificate (SC/ST/OBC)",

    "nameHi": "जाति प्रमाण पत्र",

    "nameMr": "जात प्रमाणपत्र",

    "hasExpiry": false,

    "issuingAuthority": "Sub-Divisional Officer (SDO) / Aaple Sarkar",

    "howToObtainEn": "Apply via aaplesarkar.mahaonline.gov.in or Setu / Maha e-Seva Kendra.",

    "howToObtainHi": "आपले सरकार पोर्टल या सेतु केंद्र से आवेदन करें।",

    "howToObtainMr": "आपले सरकार पोर्टल किंवा सेतू / महा ई-सेवा केंद्राद्वारे अर्ज करा."

  },

  {

    "code": "INCOME_CERTIFICATE",

    "nameEn": "Annual Income Certificate",

    "nameHi": "वार्षिक आय प्रमाण पत्र",

    "nameMr": "वार्षिक उत्पन्न प्रमाणपत्र",

    "hasExpiry": true,

    "issuingAuthority": "Tahsildar / Aaple Sarkar",

    "howToObtainEn": "Apply at Tahsildar office or aaplesarkar.mahaonline.gov.in (usually valid 1–3 years).",

    "howToObtainHi": "तहसीलदार कार्यालय या आपले सरकार पोर्टल से प्राप्त करें।",

    "howToObtainMr": "तहसीलदार कार्यालय किंवा आपले सरकार पोर्टलवरून घ्या."

  },

  {

    "code": "RESIDENCE_CERTIFICATE",

    "nameEn": "Residence / Domicile Proof",

    "nameHi": "निवास प्रमाण पत्र",

    "nameMr": "रहिवासी दाखला",

    "hasExpiry": false,

    "issuingAuthority": "Gram Panchayat / Tahsildar",

    "howToObtainEn": "Obtain from Gram Panchayat or Aaple Sarkar.",

    "howToObtainHi": "ग्राम पंचायत या आपले सरकार से लें।",

    "howToObtainMr": "ग्रामपंचायत किंवा आपले सरकारवरून घ्या."

  },

  {

    "code": "GRAM_SABHA_RECOMMENDATION",

    "nameEn": "Gram Sabha Resolution / Recommendation",

    "nameHi": "ग्राम सभा सिफारिश पत्र",

    "nameMr": "ग्रामसभा ठराव / शिफारस पत्र",

    "hasExpiry": false,

    "issuingAuthority": "Gram Panchayat",

    "howToObtainEn": "Obtain signed Gram Sabha recommendation from Gram Sevak / Sarpanch.",

    "howToObtainHi": "ग्राम सेवक / सरपंच से लें।",

    "howToObtainMr": "ग्रामसेवक / सरपंच यांच्याकडून स्वाक्षरीकृत ग्रामसभा ठराव घ्या."

  },

  {

    "code": "AFFIDAVIT_HAMI_PATRA",

    "nameEn": "Self-Declaration / Stamp Paper Hami-Patra",

    "nameHi": "हमी-पत्र / शपथ पत्र",

    "nameMr": "हमीपत्र / स्वयंघोषणापत्र",

    "hasExpiry": false,

    "issuingAuthority": "Notary / Self-Signed",

    "howToObtainEn": "Print and sign the prescribed Hami-Patra format (stamp paper if required by scheme).",

    "howToObtainHi": "निर्धारित हमी-पत्र प्रिंट कर हस्ताक्षर करें।",

    "howToObtainMr": "विहित नमुन्यातील हमीपत्र प्रिंट करून स्वाक्षरी करा."

  },

  {

    "code": "CROP_SOWING_DECLARATION",

    "nameEn": "Crop Sowing Declaration (Pik Pahani)",

    "nameHi": "बुवाई घोषणा पत्र",

    "nameMr": "पीक पेरणी घोषणापत्र / ई-पीक पाहणी",

    "hasExpiry": false,

    "issuingAuthority": "Talathi / E-Pik Pahani App",

    "howToObtainEn": "Record crop via E-Pik Pahani mobile app or Talathi certificate.",

    "howToObtainHi": "ई-पीक पाहणी ऐप या तलाठी से लें।",

    "howToObtainMr": "ई-पीक पाहणी अ‍ॅपद्वारे नोंदवा किंवा तलाठी दाखला घ्या."

  },

  {

    "code": "WATER_SOURCE_PROOF",

    "nameEn": "Water Source / Well Availability Proof",

    "nameHi": "जल स्रोत प्रमाण",

    "nameMr": "पाणी स्त्रोत उपलब्धता प्रमाणपत्र",

    "hasExpiry": false,

    "issuingAuthority": "Talathi / Gram Panchayat",

    "howToObtainEn": "Ensure well/borewell entry on 7/12 or get Gram Panchayat certificate.",

    "howToObtainHi": "7/12 पर कुएं की प्रविष्टि या प्रमाणपत्र लें।",

    "howToObtainMr": "७/१२ वर विहीर/बोअरवेल नोंद किंवा ग्रामपंचायत दाखला घ्या."

  },

  {

    "code": "ELECTRICITY_BILL",

    "nameEn": "Agricultural Electricity Bill (MSEDCL)",

    "nameHi": "कृषि बिजली बिल",

    "nameMr": "कृषी वीज बिल (महावितरण)",

    "hasExpiry": false,

    "issuingAuthority": "MSEDCL (Mahavitaran)",

    "howToObtainEn": "Download latest agricultural pump bill from mahadiscom.in.",

    "howToObtainHi": "mahadiscom.in से डाउनलोड करें।",

    "howToObtainMr": "mahadiscom.in वरून ताजे वीज बिल डाउनलोड करा."

  },

  {

    "code": "VENDOR_QUOTATION",

    "nameEn": "Empanelled Vendor Quotation / Design Map",

    "nameHi": "विक्रेता कोटेशन",

    "nameMr": "अधिकृत विक्रेता कोटेशन व आराखडा",

    "hasExpiry": false,

    "issuingAuthority": "Empanelled Agri Vendor",

    "howToObtainEn": "Obtain quotation & layout map from MahaDBT-empanelled company.",

    "howToObtainHi": "अधिकृत विक्रेता से कोटेशन लें।",

    "howToObtainMr": "महाडीबीटी नोंदणीकृत कंपनीकडून कोटेशन व आराखडा घ्या."

  },

  {

    "code": "SHG_REGISTRATION",

    "nameEn": "Women SHG DAY-NRLM Registration",

    "nameHi": "महिला स्वयं सहायता समूह पंजीकरण",

    "nameMr": "महिला बचत गट नोंदणी प्रमाणपत्र",

    "hasExpiry": false,

    "issuingAuthority": "MSRLM / Umed",

    "howToObtainEn": "Obtain SHG registration ID & resolution via MSRLM (Umed) block office.",

    "howToObtainHi": "MSRLM (उमेद) कार्यालय से लें।",

    "howToObtainMr": "MSRLM (उमेद) तालुका कार्यालयातून घ्या."

  },

  {

    "code": "FPO_REGISTRATION",

    "nameEn": "FPO / FPC Incorporation & Audit Docs",

    "nameHi": "एफपीओ / एफपीसी पंजीकरण",

    "nameMr": "शेतकरी उत्पादक कंपनी नोंदणी",

    "hasExpiry": false,

    "issuingAuthority": "ROC / Cooperative Registrar",

    "howToObtainEn": "Provide Certificate of Incorporation / Society Registration & audited statements.",

    "howToObtainHi": "पंजीकरण व ऑडिट दस्तावेज दें।",

    "howToObtainMr": "नोंदणी प्रमाणपत्र व लेखापरीक्षण अहवाल द्या."

  },

  {

    "code": "ACCIDENT_CLAIM_DAWA_ARJ",

    "nameEn": "Accident Claim Form (Dawa Arj) & Panchnama",

    "nameHi": "दुर्घटना दावा प्रपत्र",

    "nameMr": "अपघात विमा दावा अर्ज व पंचनामा",

    "hasExpiry": false,

    "issuingAuthority": "Taluka Agri Office / Police",

    "howToObtainEn": "Obtain Dawa Arj & Ghoshana Patr A/B from Taluka Agriculture Office with Police Panchnama.",

    "howToObtainHi": "तालुका कृषि कार्यालय से प्राप्त करें।",

    "howToObtainMr": "तालुका कृषी कार्यालयातून दावा अर्ज व पोलीस पंचनामा घ्या."

  }

];



export const SCHEMES_CATALOG_SEED: SchemeSeedItem[] = [

  {

    "schemeCode": "PM-KISAN",

    "slug": "pm-kisan",

    "nameEn": "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",

    "nameHi": "प्रधानमंत्री किसान सम्मान निधि (पीएम-किसान)",

    "nameMr": "प्रधानमंत्री किसान सन्मान निधी (पीएम-किसान)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Ministry of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://pmkisan.gov.in/",

    "categories": [

      "income"

    ],

    "summaryEn": "Direct income support of Rs. 6,000 per year in three Rs. 2,000 installments to landholding farmer families via DBT.",

    "summaryHi": "प्रधानमंत्री किसान सम्मान निधि (पीएम-किसान)",

    "summaryMr": "प्रधानमंत्री किसान सन्मान निधी (पीएम-किसान)",

    "howToApply": "Online via pmkisan.gov.in (Farmers Corner -> New Farmer Registration), PM-KISAN App, or nearest CSC / Talathi.",

    "eligibilitySummary": "Direct income support of Rs. 6,000 per year in three Rs. 2,000 installments to landholding farmer families via DBT.",

    "helpLine": "155261",

    "helpLineNote": "PM-KISAN helpdesk · 011-24300606 is an alternate number.",

    "accent": "#F2B84B",

    "tag": "₹6,000 / year",

    "benefitType": "cash_dbt",

    "amountMinInr": 6000,

    "amountMaxInr": 6000,

    "subsidyPercentage": null,

    "installmentsPerYear": 3,

    "benefitDescriptionEn": "Rs. 6,000/year in 3 equal installments of Rs. 2,000 via DBT.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": true

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PM-KISAN Core Eligibility",

      "rules": [

        {

          "ruleCode": "PMK_LAND",

          "ruleName": "Cultivable Land Record",

          "descriptionEn": "Must own cultivable agricultural land",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMK_NOT_INST",

          "ruleName": "Non-Institutional Landholder",

          "descriptionEn": "Institutional landholders are excluded",

          "fieldPath": "personal.is_institutional_landholder",

          "operator": "NOT_EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMK_NOT_GOVT",

          "ruleName": "Not Government Employee",

          "descriptionEn": "Serving/retired govt officers are excluded",

          "fieldPath": "personal.is_govt_employee",

          "operator": "NOT_EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMK_NOT_TAX",

          "ruleName": "Not Income Tax Payer",

          "descriptionEn": "Income tax payers in last assessment year are excluded",

          "fieldPath": "personal.is_income_tax_payer",

          "operator": "NOT_EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMK_AADHAAR",

          "ruleName": "Aadhaar Available",

          "descriptionEn": "Aadhaar is mandatory for e-KYC and DBT",

          "fieldPath": "personal.has_aadhaar",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMK_DBT_BANK",

          "ruleName": "Aadhaar-Seeded Bank Account",

          "descriptionEn": "Bank account must be seeded with Aadhaar/NPCI",

          "fieldPath": "financial.is_aadhaar_seeded",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "PM-KISAN New Farmer Registration",

      "portalUrl": "https://pmkisan.gov.in/",

      "offlinePdfPath": "offline_forms/01_PM_KISAN_Offline_Registration_Form.pdf"

    }

  },

  {

    "schemeCode": "PM-KMY",

    "slug": "pm-kmy",

    "nameEn": "Pradhan Mantri Kisan Maan-Dhan Yojana (PM-KMY)",

    "nameHi": "प्रधानमंत्री किसान मानधन योजना",

    "nameMr": "प्रधानमंत्री किसान मानधन योजना",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Ministry of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://maandhan.in/",

    "categories": [

      "income",

      "insurance"

    ],

    "summaryEn": "Voluntary contributory old-age pension scheme providing Rs. 3,000/month after age 60 for Small & Marginal Farmers aged 18–40.",

    "summaryHi": "प्रधानमंत्री किसान मानधन योजना",

    "summaryMr": "प्रधानमंत्री किसान मानधन योजना",

    "howToApply": "Enrolment via CSCs or self-registration on maandhan.in / pmkisan.gov.in.",

    "eligibilitySummary": "Voluntary contributory old-age pension scheme providing Rs. 3,000/month after age 60 for Small & Marginal Farmers aged 18–40.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#DF7A55",

    "tag": "₹3,000 / mo pension",

    "benefitType": "pension",

    "amountMinInr": 36000,

    "amountMaxInr": 36000,

    "subsidyPercentage": null,

    "installmentsPerYear": 12,

    "benefitDescriptionEn": "Assured Rs. 3,000 monthly pension after age 60 with equal central matching contribution.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PM-KMY Eligibility",

      "rules": [

        {

          "ruleCode": "KMY_AREA",

          "ruleName": "Small & Marginal Land Limit",

          "descriptionEn": "Cultivable landholding up to 2.0 hectares",

          "fieldPath": "land.total_area_ha",

          "operator": "LESS_THAN_OR_EQUAL",

          "expectedValue": 2.0,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "KMY_AGE",

          "ruleName": "Entry Age 18–40 Years",

          "descriptionEn": "Applicant age must be between 18 and 40 years",

          "fieldPath": "personal.age",

          "operator": "BETWEEN",

          "expectedValue": [

            18,

            40

          ],

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "KMY_AADHAAR",

          "ruleName": "Aadhaar Required",

          "descriptionEn": "Aadhaar card is required",

          "fieldPath": "personal.has_aadhaar",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "PM-KMY Enrolment & CSC Mandate",

      "portalUrl": "https://maandhan.in/",

      "offlinePdfPath": "offline_forms/02_PM_KMY_CSC_Intake_Consent_Form.pdf"

    }

  },

  {

    "schemeCode": "PMFBY",

    "slug": "pmfby",

    "nameEn": "Pradhan Mantri Fasal Bima Yojana (PMFBY)",

    "nameHi": "प्रधानमंत्री फसल बीमा योजना",

    "nameMr": "प्रधानमंत्री पीक विमा योजना",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Department of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://pmfby.gov.in/",

    "categories": [

      "insurance"

    ],

    "summaryEn": "Yield-based crop insurance with uniform farmer premium ceiling: 2% Kharif, 1.5% Rabi, 5% commercial/horticultural crops.",

    "summaryHi": "प्रधानमंत्री फसल बीमा योजना",

    "summaryMr": "प्रधानमंत्री पीक विमा योजना",

    "howToApply": "Online via pmfby.gov.in, Crop Insurance App, Banks (loanee), or CSCs.",

    "eligibilitySummary": "Yield-based crop insurance with uniform farmer premium ceiling: 2% Kharif, 1.5% Rabi, 5% commercial/horticultural crops.",

    "helpLine": "14447",

    "helpLineNote": "Krishi Rakshak crop-insurance helpline for PMFBY and RWBCIS.",

    "accent": "#5FAF78",

    "tag": "Crop protection",

    "benefitType": "insurance_cover",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Comprehensive crop yield insurance at subsidized 1.5%-5% farmer premium ceiling.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "CROP_SOWING_DECLARATION",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": true

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PMFBY Eligibility",

      "rules": [

        {

          "ruleCode": "PMFBY_LAND",

          "ruleName": "Insurable Interest in Land",

          "descriptionEn": "Owner, tenant, or sharecropper cultivating land",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMFBY_CROP",

          "ruleName": "Notified Crop Sown",

          "descriptionEn": "Farmer must have active sown crop details",

          "fieldPath": "agriculture.crops",

          "operator": "EXISTS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMFBY_AADHAAR",

          "ruleName": "Aadhaar Available",

          "descriptionEn": "Aadhaar is mandatory",

          "fieldPath": "personal.has_aadhaar",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "PMFBY Crop Insurance Proposal",

      "portalUrl": "https://pmfby.gov.in/",

      "offlinePdfPath": "offline_forms/03_PMFBY_Non_Loanee_Proposal_Form.pdf"

    }

  },

  {

    "schemeCode": "RWBCIS",

    "slug": "rwbcis",

    "nameEn": "Restructured Weather Based Crop Insurance Scheme (RWBCIS)",

    "nameHi": "पुनर्गठित मौसम आधारित फसल बीमा योजना",

    "nameMr": "पुनर्रचित हवामान आधारित पीक विमा योजना",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Department of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://pmfby.gov.in/",

    "categories": [

      "insurance"

    ],

    "summaryEn": "Index-based weather-triggered crop insurance widely used for horticultural and perennial crops.",

    "summaryHi": "पुनर्गठित मौसम आधारित फसल बीमा योजना",

    "summaryMr": "पुनर्रचित हवामान आधारित पीक विमा योजना",

    "howToApply": "National Crop Insurance Portal (pmfby.gov.in -> select RWBCIS), Banks, or CSCs.",

    "eligibilitySummary": "Index-based weather-triggered crop insurance widely used for horticultural and perennial crops.",

    "helpLine": "14447",

    "helpLineNote": "Krishi Rakshak crop-insurance helpline for PMFBY and RWBCIS.",

    "accent": "#4C8CBE",

    "tag": "Weather risk cover",

    "benefitType": "insurance_cover",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Parametric weather-index crop insurance payout using AWS data.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "CROP_SOWING_DECLARATION",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "RWBCIS Eligibility",

      "rules": [

        {

          "ruleCode": "RWBCIS_LAND",

          "ruleName": "Insurable Interest in Land",

          "descriptionEn": "Cultivating farmer with land/lease record",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "RWBCIS_CROP",

          "ruleName": "Crop Information Present",

          "descriptionEn": "Crop details must be recorded",

          "fieldPath": "agriculture.crops",

          "operator": "EXISTS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "RWBCIS Weather Crop Insurance Proposal",

      "portalUrl": "https://pmfby.gov.in/",

      "offlinePdfPath": "offline_forms/04_RWBCIS_Weather_Crop_Insurance_Proposal_Form.pdf"

    }

  },

  {

    "schemeCode": "PMKSY",

    "slug": "pmksy",

    "nameEn": "Pradhan Mantri Krishi Sinchayee Yojana (PMKSY)",

    "nameHi": "प्रधानमंत्री कृषि सिंचाई योजना",

    "nameMr": "प्रधानमंत्री कृषी सिंचन योजना",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Ministry of Agriculture & Jal Shakti",

    "primaryPortalUrl": "https://pmksy.gov.in/",

    "categories": [

      "irrigation",

      "productivity_soil"

    ],

    "summaryEn": "Umbrella irrigation mission ('Har Khet Ko Pani' & 'More Crop Per Drop') for assured irrigation and watershed development.",

    "summaryHi": "प्रधानमंत्री कृषि सिंचाई योजना",

    "summaryMr": "प्रधानमंत्री कृषी सिंचन योजना",

    "howToApply": "State Agriculture / DBT Portals (MahaDBT in Maharashtra) or Gram Panchayat watershed proposals.",

    "eligibilitySummary": "Umbrella irrigation mission ('Har Khet Ko Pani' & 'More Crop Per Drop') for assured irrigation and watershed development.",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#8A72C8",

    "tag": "Irrigation support",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Financial assistance for farm-level irrigation and watershed infrastructure.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "WATER_SOURCE_PROOF",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PMKSY Farm Component Eligibility",

      "rules": [

        {

          "ruleCode": "PMKSY_LAND",

          "ruleName": "Cultivable Landholding",

          "descriptionEn": "Farmer must hold cultivable land",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMKSY_WATER",

          "ruleName": "Assured Water Source",

          "descriptionEn": "Assured water source required for farm irrigation components",

          "fieldPath": "land.has_permanent_water_source",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "PMKSY State DBT / Watershed Proposal",

      "portalUrl": "https://pmksy.gov.in/",

      "offlinePdfPath": "offline_forms/05_PMKSY_Watershed_Irrigation_Proposal_Form.pdf"

    }

  },

  {

    "schemeCode": "PDMC",

    "slug": "pdmc",

    "nameEn": "Per Drop More Crop (PDMC)",

    "nameHi": "प्रति बूंद अधिक फसल (पीडीएमसी)",

    "nameMr": "प्रति थेंब अधिक पीक (PDMC)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Department of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://pdmc.da.gov.in/",

    "categories": [

      "irrigation",

      "equipment",

      "productivity_soil"

    ],

    "summaryEn": "Micro-irrigation subsidy for drip & sprinkler systems: 55% central base for Small/Marginal farmers and 45% for others (up to 5 ha).",

    "summaryHi": "प्रति बूंद अधिक फसल (पीडीएमसी)",

    "summaryMr": "प्रति थेंब अधिक पीक (PDMC)",

    "howToApply": "Apply via State DBT portals (MahaDBT in Maharashtra) through empanelled vendors.",

    "eligibilitySummary": "Micro-irrigation subsidy for drip & sprinkler systems: 55% central base for Small/Marginal farmers and 45% for others (up to 5 ha).",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#D49A4A",

    "tag": "55% drip + sprinkler",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": 55,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "55% central base subsidy for Small/Marginal farmers, 45% for other farmers (up to 5 ha).",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "WATER_SOURCE_PROOF",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "VENDOR_QUOTATION",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PDMC Eligibility",

      "rules": [

        {

          "ruleCode": "PDMC_LAND",

          "ruleName": "Landholding Required",

          "descriptionEn": "Must hold cultivable agricultural land",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PDMC_WATER",

          "ruleName": "Permanent Water Source",

          "descriptionEn": "Permanent water source (well/borewell/pond/canal) required",

          "fieldPath": "land.has_permanent_water_source",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PDMC_CAP",

          "ruleName": "Max 5 Hectares Cap",

          "descriptionEn": "Total eligible area capped at 5 hectares per beneficiary",

          "fieldPath": "land.total_area_ha",

          "operator": "LESS_THAN_OR_EQUAL",

          "expectedValue": 5.0,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "PDMC Micro-Irrigation Application",

      "portalUrl": "https://pdmc.da.gov.in/",

      "offlinePdfPath": "offline_forms/06_PDMC_Micro_Irrigation_Vendor_Undertaking_Form.pdf"

    }

  },

  {

    "schemeCode": "RAD",

    "slug": "rad",

    "nameEn": "Rainfed Area Development (RAD)",

    "nameHi": "वर्षा सिंचित क्षेत्र विकास (आरएडी)",

    "nameMr": "पर्जन्याधारित क्षेत्र विकास योजना (RAD)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "NMSA / Department of Agriculture",

    "primaryPortalUrl": "https://nmsa.dac.gov.in/frmComponents.aspx",

    "categories": [

      "productivity_soil",

      "organic"

    ],

    "summaryEn": "NMSA component promoting Integrated Farming Systems (IFS), vermicompost & water harvesting in ~100-ha rainfed clusters.",

    "summaryHi": "वर्षा सिंचित क्षेत्र विकास (आरएडी)",

    "summaryMr": "पर्जन्याधारित क्षेत्र विकास योजना (RAD)",

    "howToApply": "Cluster-based (~100 ha) proposal via FPOs/SHGs/Cooperatives to Block/Taluka Agriculture Office.",

    "eligibilitySummary": "NMSA component promoting Integrated Farming Systems (IFS), vermicompost & water harvesting in ~100-ha rainfed clusters.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#F2B84B",

    "tag": "Integrated farm support",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Cluster-based IFS, vermicompost and soil restoration support.",

    "verificationStatus": "pending_verification",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "FPO_REGISTRATION",

        "isMandatory": false,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "RAD Cluster Eligibility",

      "rules": [

        {

          "ruleCode": "RAD_LAND",

          "ruleName": "Land / Cultivation Proof",

          "descriptionEn": "Farmer cultivating in rainfed area",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "RAD_CLUSTER",

          "ruleName": "Rainfed Cluster Designation",

          "descriptionEn": "Cluster inclusion requires Taluka Agri Office verification",

          "fieldPath": "address.district",

          "operator": "EXISTS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "pending_verification"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "RAD Rainfed Cluster IFS Proposal",

      "portalUrl": "https://nmsa.dac.gov.in/frmComponents.aspx",

      "offlinePdfPath": "offline_forms/07_RAD_Rainfed_Cluster_IFS_Proposal_Form.pdf"

    }

  },

  {

    "schemeCode": "NAMO-DRONE-DIDI",

    "slug": "namo-drone-didi",

    "nameEn": "Namo Drone Didi",

    "nameHi": "नमो ड्रोन दीदी",

    "nameMr": "नमो ड्रोन दीदी",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Ministry of Agriculture / DAY-NRLM",

    "primaryPortalUrl": "https://web.umang.gov.in/landing/scheme/detail/ndd.html",

    "categories": [

      "equipment",

      "productivity_soil",

      "income"

    ],

    "summaryEn": "80% financial assistance (up to Rs. 8 lakh) to Women SHGs under DAY-NRLM for agricultural drone packages & pilot training.",

    "summaryHi": "नमो ड्रोन दीदी",

    "summaryMr": "नमो ड्रोन दीदी",

    "howToApply": "Institutional nomination via Women SHG / DAY-NRLM / MSRLM (Umed in Maharashtra).",

    "eligibilitySummary": "80% financial assistance (up to Rs. 8 lakh) to Women SHGs under DAY-NRLM for agricultural drone packages & pilot training.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#DF7A55",

    "tag": "80% SHG drone grant",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": 800000,

    "subsidyPercentage": 80,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "80% assistance up to Rs. 8,00,000 for Women SHG drone package.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "SHG_REGISTRATION",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Namo Drone Didi SHG Eligibility",

      "rules": [

        {

          "ruleCode": "NDD_GENDER",

          "ruleName": "Women SHG Member",

          "descriptionEn": "Pilot/nominee from Women Self-Help Group",

          "fieldPath": "personal.gender",

          "operator": "EQUALS",

          "expectedValue": "female",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "NDD_SHG",

          "ruleName": "Active SHG Member",

          "descriptionEn": "Must belong to an active DAY-NRLM Women SHG",

          "fieldPath": "personal.is_shg_member",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "NDD_AGE",

          "ruleName": "Pilot Age 18–45",

          "descriptionEn": "DGCA/NRLM pilot age norm 18–45 years",

          "fieldPath": "personal.age",

          "operator": "BETWEEN",

          "expectedValue": [

            18,

            45

          ],

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "Namo Drone Didi SHG Nomination",

      "portalUrl": "https://web.umang.gov.in/landing/scheme/detail/ndd.html",

      "offlinePdfPath": "offline_forms/08_Namo_Drone_Didi_SHG_Nomination_Form.pdf"

    }

  },

  {

    "schemeCode": "SMAM",

    "slug": "smam",

    "nameEn": "Sub-Mission on Agricultural Mechanization (SMAM)",

    "nameHi": "कृषि मशीनीकरण पर उप-मिशन (एसएमएएम)",

    "nameMr": "कृषी यांत्रिकीकरण उप-अभियान (SMAM)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Department of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://agrimachinery.nic.in/",

    "categories": [

      "equipment",

      "productivity_soil"

    ],

    "summaryEn": "40%-50% capital subsidy (higher for SC/ST/women) on tractors, power tillers, harvesters, rotavators & Custom Hiring Centres.",

    "summaryHi": "कृषि मशीनीकरण पर उप-मिशन (एसएमएएम)",

    "summaryMr": "कृषी यांत्रिकीकरण उप-अभियान (SMAM)",

    "howToApply": "Online via agrimachinery.nic.in or MahaDBT in Maharashtra.",

    "eligibilitySummary": "40%-50% capital subsidy (higher for SC/ST/women) on tractors, power tillers, harvesters, rotavators & Custom Hiring Centres.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#5FAF78",

    "tag": "40–50% machinery",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": 50,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "40%-50% individual machinery subsidy; up to 80% for CHCs.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "VENDOR_QUOTATION",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "SMAM Eligibility",

      "rules": [

        {

          "ruleCode": "SMAM_LAND",

          "ruleName": "Land Record Required",

          "descriptionEn": "Practicing farmer with land records",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "SMAM_AADHAAR",

          "ruleName": "Aadhaar Required",

          "descriptionEn": "Aadhaar required for DBT",

          "fieldPath": "personal.has_aadhaar",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "SMAM Machinery Subsidy Form",

      "portalUrl": "https://agrimachinery.nic.in/",

      "offlinePdfPath": "offline_forms/09_SMAM_Farm_Machinery_Subsidy_Form.pdf"

    }

  },

  {

    "schemeCode": "AGRISTACK",

    "slug": "agristack",

    "nameEn": "Digital Agriculture Mission (AgriStack)",

    "nameHi": "डिजिटल कृषि मिशन (एग्रीस्टैक)",

    "nameMr": "डिजिटल कृषी मिशन (अॅग्रीस्टॅक / शेतकरी ओळखपत्र)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Ministry of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://agristack.gov.in/",

    "categories": [

      "income",

      "insurance",

      "productivity_soil",

      "market_support"

    ],

    "summaryEn": "Unified digital Farmer ID linked to State Land Records (7/12) and Digital Crop Surveys for seamless PM-KISAN, KCC & PMFBY access.",

    "summaryHi": "डिजिटल कृषि मिशन (एग्रीस्टैक)",

    "summaryMr": "डिजिटल कृषी मिशन (अॅग्रीस्टॅक / शेतकरी ओळखपत्र)",

    "howToApply": "Maharashtra Farmer Registry (mhfr.agristack.gov.in), CSCs, or village AgriStack camps.",

    "eligibilitySummary": "Unified digital Farmer ID linked to State Land Records (7/12) and Digital Crop Surveys for seamless PM-KISAN, KCC & PMFBY access.",

    "helpLine": "02025712712",

    "helpLineNote": "Maharashtra Farmer Registry helpdesk.",

    "accent": "#4C8CBE",

    "tag": "Farmer ID",

    "benefitType": "digital_id",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Verified digital Farmer ID eliminating repeated physical paperwork.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "AgriStack Eligibility",

      "rules": [

        {

          "ruleCode": "AGRI_AADHAAR",

          "ruleName": "Aadhaar Required",

          "descriptionEn": "Aadhaar e-KYC required for Farmer ID",

          "fieldPath": "personal.has_aadhaar",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "AGRI_LAND",

          "ruleName": "Land / Cultivator Record",

          "descriptionEn": "State land record survey number required",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "AgriStack Farmer Registry",

      "portalUrl": "https://mhfr.agristack.gov.in/",

      "offlinePdfPath": "offline_forms/10_AgriStack_Farmer_Registry_Camp_Intake_Sheet.pdf"

    }

  },

  {

    "schemeCode": "NSMNY",

    "slug": "nsmny",

    "nameEn": "Namo Shetkari Mahasanman Nidhi Yojana (NSMNY)",

    "nameHi": "नमो शेतकरी महासन्मान निधि योजना",

    "nameMr": "नमो शेतकरी महासन्मान निधी योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Agriculture, Maharashtra",

    "primaryPortalUrl": "https://nsmny.mahait.org/",

    "categories": [

      "income"

    ],

    "summaryEn": "Maharashtra state top-up of Rs. 6,000/year (3 installments of Rs. 2,000) over and above PM-KISAN (total Rs. 12,000/year).",

    "summaryHi": "नमो शेतकरी महासन्मान निधि योजना",

    "summaryMr": "नमो शेतकरी महासन्मान निधी योजना",

    "howToApply": "Auto-synced from PM-KISAN database via nsmny.mahait.org; Talathi/CSC used only for land/e-KYC corrections.",

    "eligibilitySummary": "Maharashtra state top-up of Rs. 6,000/year (3 installments of Rs. 2,000) over and above PM-KISAN (total Rs. 12,000/year).",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#8A72C8",

    "tag": "+₹6,000 / year",

    "benefitType": "cash_dbt",

    "amountMinInr": 6000,

    "amountMaxInr": 6000,

    "subsidyPercentage": null,

    "installmentsPerYear": 3,

    "benefitDescriptionEn": "Rs. 6,000/year Maharashtra top-up in 3 installments of Rs. 2,000.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": true

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "NSMNY Eligibility",

      "rules": [

        {

          "ruleCode": "NSMNY_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Must be a permanent farmer resident of Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "NSMNY_PMKISAN",

          "ruleName": "Active PM-KISAN Beneficiary",

          "descriptionEn": "Must be an approved PM-KISAN beneficiary",

          "fieldPath": "personal.is_pm_kisan_beneficiary",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "NSMNY_EKYC",

          "ruleName": "PM-KISAN e-KYC Completed",

          "descriptionEn": "Mandatory e-KYC & NPCI mapping completed",

          "fieldPath": "personal.pm_kisan_ekyc_done",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "NSMNY Beneficiary Sync / Status",

      "portalUrl": "https://nsmny.mahait.org/",

      "offlinePdfPath": "offline_forms/11_Namo_Shetkari_Sync_Correction_Request_Form.pdf"

    }

  },

  {

    "schemeCode": "BHAUSAHEB-FUNDKAR",

    "slug": "bhausaheb-fundkar-phalbaag",

    "nameEn": "Bhausaheb Fundkar Phalbaag Lagvad Yojana",

    "nameHi": "भाऊसाहेब फुंडकर फलबाग लागवड योजना",

    "nameMr": "भाऊसाहेब फुंडकर फळबाग लागवड योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Agriculture, Maharashtra",

    "primaryPortalUrl": "https://mahadbt.maharashtra.gov.in/",

    "categories": [

      "income",

      "productivity_soil"

    ],

    "summaryEn": "Maharashtra multi-year horticulture orchard plantation subsidy covering 16 perennial fruit crops (50%/30%/20% over 3 years).",

    "summaryHi": "भाऊसाहेब फुंडकर फलबाग लागवड योजना",

    "summaryMr": "भाऊसाहेब फुंडकर फळबाग लागवड योजना",

    "howToApply": "Online via MahaDBT Farmer Portal (Horticulture) with signed Hami-Patra & orchard sketch.",

    "eligibilitySummary": "Maharashtra multi-year horticulture orchard plantation subsidy covering 16 perennial fruit crops (50%/30%/20% over 3 years).",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#D49A4A",

    "tag": "Orchard subsidy",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": 100,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Multi-year phased orchard plantation subsidy (50% Yr1, 30% Yr2, 20% Yr3).",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "AFFIDAVIT_HAMI_PATRA",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Bhausaheb Fundkar Core Eligibility",

      "rules": [

        {

          "ruleCode": "BF_STATE",

          "ruleName": "Maharashtra Farmer",

          "descriptionEn": "Permanent resident farmer of Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BF_OWNER",

          "ruleName": "Land Ownership",

          "descriptionEn": "Must own cultivable land in own name",

          "fieldPath": "land.ownership_status",

          "operator": "IN",

          "expectedValue": [

            "owner",

            "joint_owner"

          ],

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": [

        {

          "logicalOperator": "OR",

          "groupName": "Regional Landholding Limits (Konkan vs Rest of MH)",

          "rules": [],

          "children": [

            {

              "logicalOperator": "AND",

              "groupName": "Konkan Division (0.10 to 10.00 ha)",

              "rules": [

                {

                  "ruleCode": "BF_KONKAN",

                  "ruleName": "Konkan Division",

                  "descriptionEn": "Land is in Konkan division",

                  "fieldPath": "land.is_konkan_division",

                  "operator": "EQUALS",

                  "expectedValue": true,

                  "isMandatory": true,

                  "verificationStatus": "verified"

                },

                {

                  "ruleCode": "BF_KONKAN_HA",

                  "ruleName": "Konkan Land Range",

                  "descriptionEn": "Landholding 0.10 to 10.00 hectares",

                  "fieldPath": "land.total_area_ha",

                  "operator": "BETWEEN",

                  "expectedValue": [

                    0.1,

                    10.0

                  ],

                  "isMandatory": true,

                  "verificationStatus": "verified"

                }

              ],

              "children": []

            },

            {

              "logicalOperator": "AND",

              "groupName": "Rest of Maharashtra (0.20 to 6.00 ha)",

              "rules": [

                {

                  "ruleCode": "BF_ROM",

                  "ruleName": "Non-Konkan Division",

                  "descriptionEn": "Land outside Konkan division",

                  "fieldPath": "land.is_konkan_division",

                  "operator": "EQUALS",

                  "expectedValue": false,

                  "isMandatory": true,

                  "verificationStatus": "verified"

                },

                {

                  "ruleCode": "BF_ROM_HA",

                  "ruleName": "Rest of MH Land Range",

                  "descriptionEn": "Landholding 0.20 to 6.00 hectares",

                  "fieldPath": "land.total_area_ha",

                  "operator": "BETWEEN",

                  "expectedValue": [

                    0.2,

                    6.0

                  ],

                  "isMandatory": true,

                  "verificationStatus": "verified"

                }

              ],

              "children": []

            }

          ]

        }

      ]

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "MahaDBT Horticulture + Hami-Patra",

      "portalUrl": "https://mahadbt.maharashtra.gov.in/",

      "offlinePdfPath": "offline_forms/12_Bhausaheb_Fundkar_Orchard_HamiPatra_Form.pdf"

    }

  },

  {

    "schemeCode": "GOPINATH-MUNDE-APGHAT",

    "slug": "gopinath-munde-apghat-suraksha",

    "nameEn": "Gopinath Munde Shetkari Apghat Suraksha Sanugrah Anudan Yojana",

    "nameHi": "गोपीनाथ मुंडे शेतकरी अपघात सुरक्षा सानुग्रह अनुदान योजना",

    "nameMr": "गोपीनाथ मुंडे शेतकरी अपघात सुरक्षा सानुग्रह अनुदान योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Agriculture, Maharashtra",

    "primaryPortalUrl": "https://mahadbt.maharashtra.gov.in/",

    "categories": [

      "insurance",

      "accident"

    ],

    "summaryEn": "Ex-gratia accident relief up to Rs. 2,00,000 for accidental death/two-limb loss and Rs. 1,00,000 for one-limb loss for MH farmers aged 10–75.",

    "summaryHi": "गोपीनाथ मुंडे शेतकरी अपघात सुरक्षा सानुग्रह अनुदान योजना",

    "summaryMr": "गोपीनाथ मुंडे शेतकरी अपघात सुरक्षा सानुग्रह अनुदान योजना",

    "howToApply": "Physical Dawa Arj claim form + Ghoshana Patr A & B submitted to Taluka Agriculture Officer / MahaDBT.",

    "eligibilitySummary": "Ex-gratia accident relief up to Rs. 2,00,000 for accidental death/two-limb loss and Rs. 1,00,000 for one-limb loss for MH farmers aged 10–75.",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#F2B84B",

    "tag": "₹2 lakh accident cover",

    "benefitType": "insurance_cover",

    "amountMinInr": 100000,

    "amountMaxInr": 200000,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Rs. 2,00,000 accidental death/permanent total disability; Rs. 1,00,000 partial.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "ACCIDENT_CLAIM_DAWA_ARJ",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "FERAFAR_6C",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Gopinath Munde Accident Relief Eligibility",

      "rules": [

        {

          "ruleCode": "GMA_STATE",

          "ruleName": "Maharashtra Farmer",

          "descriptionEn": "Registered farmer/family in Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "GMA_AGE",

          "ruleName": "Age 10 to 75 Years",

          "descriptionEn": "Beneficiary age must be between 10 and 75 years",

          "fieldPath": "personal.age",

          "operator": "BETWEEN",

          "expectedValue": [

            10,

            75

          ],

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "GMA_LAND",

          "ruleName": "7/12 Land Record",

          "descriptionEn": "Name on 7/12 extract or eligible farm family",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "Dawa Arj & Ghoshana Patr A/B Claim Form",

      "portalUrl": "https://mahadbt.maharashtra.gov.in/",

      "offlinePdfPath": "offline_forms/13_Gopinath_Munde_Apghat_Suraksha_Dawa_Arj_Claim_Form.pdf"

    }

  },

  {

    "schemeCode": "PANJABRAO-INTEREST-REBATE",

    "slug": "panjabrao-deshmukh-vyaj-savalat",

    "nameEn": "Dr. Panjabrao Deshmukh Interest Rebate Scheme (Vyaj Savalat Yojana)",

    "nameHi": "डॉ. पंजाबराव देशमुख ब्याज छूट योजना",

    "nameMr": "डॉ. पंजाबराव देशमुख व्याज सवलत योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Cooperation, Maharashtra",

    "primaryPortalUrl": "https://mahasahakar.maharashtra.gov.in/en/scheme/dr-panjabrao-deshmukh-interest-rebate-scheme/",

    "categories": [

      "income",

      "productivity_soil"

    ],

    "summaryEn": "State interest subvention on short-term crop loans up to Rs. 3,00,000 repaid on time (effectively 0% interest when paired with Central subvention).",

    "summaryHi": "डॉ. पंजाबराव देशमुख ब्याज छूट योजना",

    "summaryMr": "डॉ. पंजाबराव देशमुख व्याज सवलत योजना",

    "howToApply": "Processed directly through lending PACS / Cooperative (DCCB) / RRB / Commercial Bank branch.",

    "eligibilitySummary": "State interest subvention on short-term crop loans up to Rs. 3,00,000 repaid on time (effectively 0% interest when paired with Central subvention).",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#DF7A55",

    "tag": "0% crop loan rebate",

    "benefitType": "interest_subvention",

    "amountMinInr": null,

    "amountMaxInr": 300000,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Effective 0% crop loan interest up to Rs. 3,00,000 upon timely repayment.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": true

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Panjabrao Deshmukh Rebate Eligibility",

      "rules": [

        {

          "ruleCode": "PDV_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Farmer residing in Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PDV_BANK",

          "ruleName": "Bank / Crop Loan Account",

          "descriptionEn": "Active bank account with crop loan",

          "fieldPath": "financial.has_bank_account",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PDV_LAND",

          "ruleName": "Land Record",

          "descriptionEn": "7/12 & 8-A extract required",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "Bank / PACS Crop Loan Rebate Claim",

      "portalUrl": "https://mahasahakar.maharashtra.gov.in/en/scheme/dr-panjabrao-deshmukh-interest-rebate-scheme/",

      "offlinePdfPath": "offline_forms/14_Panjabrao_Deshmukh_Interest_Rebate_Bank_Claim_Form.pdf"

    }

  },

  {

    "schemeCode": "BAKSY",

    "slug": "baksy-ambedkar-krushi-swavalamban",

    "nameEn": "Dr. Babasaheb Ambedkar Krushi Swavalamban Yojana (BAKSY)",

    "nameHi": "डॉ. बाबासाहेब आंबेडकर कृषि स्वावलंबन योजना",

    "nameMr": "डॉ. बाबासाहेब आंबेडकर कृषी स्वावलंबन योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Agriculture, Maharashtra",

    "primaryPortalUrl": "https://mahadbt.maharashtra.gov.in/",

    "categories": [

      "irrigation",

      "equipment",

      "productivity_soil"

    ],

    "summaryEn": "Irrigation & pump/pipeline asset subsidies for Scheduled Caste (SC) & Neo-Buddhist farmers in Maharashtra with annual income <= Rs. 1.5 lakh.",

    "summaryHi": "डॉ. बाबासाहेब आंबेडकर कृषि स्वावलंबन योजना",

    "summaryMr": "डॉ. बाबासाहेब आंबेडकर कृषी स्वावलंबन योजना",

    "howToApply": "Online via MahaDBT + Gram Sabha recommendation & Rs. 100 Stamp Paper Affidavit.",

    "eligibilitySummary": "Irrigation & pump/pipeline asset subsidies for Scheduled Caste (SC) & Neo-Buddhist farmers in Maharashtra with annual income <= Rs. 1.5 lakh.",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#5FAF78",

    "tag": "SC farmer support",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Financial assistance for new well, well repair, farm pond lining, pumps & pipelines.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "CASTE_CERTIFICATE",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "INCOME_CERTIFICATE",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "GRAM_SABHA_RECOMMENDATION",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "AFFIDAVIT_HAMI_PATRA",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "BAKSY Core Eligibility",

      "rules": [

        {

          "ruleCode": "BAKSY_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Permanent farmer resident of Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BAKSY_CASTE",

          "ruleName": "SC / Neo-Buddhist Category",

          "descriptionEn": "Applicant must belong to SC or Neo-Buddhist community",

          "fieldPath": "personal.caste_category",

          "operator": "IN",

          "expectedValue": [

            "sc",

            "neo_buddhist"

          ],

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BAKSY_INCOME",

          "ruleName": "Annual Income <= Rs. 1,50,000",

          "descriptionEn": "Total annual family income must not exceed Rs. 1,50,000",

          "fieldPath": "personal.annual_income_inr",

          "operator": "LESS_THAN_OR_EQUAL",

          "expectedValue": 150000,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BAKSY_LAND",

          "ruleName": "Landholding 0.40 to 6.00 ha",

          "descriptionEn": "Agricultural landholding between 0.40 ha and 6.00 ha",

          "fieldPath": "land.total_area_ha",

          "operator": "BETWEEN",

          "expectedValue": [

            0.4,

            6.0

          ],

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "MahaDBT BAKSY + Gram Sabha & Affidavit",

      "portalUrl": "https://mahadbt.maharashtra.gov.in/",

      "offlinePdfPath": "offline_forms/15_BAKSY_Ambedkar_Krushi_Swavalamban_Offline_Checklist_Form.pdf"

    }

  },

  {

    "schemeCode": "BIRSA-MUNDA",

    "slug": "birsa-munda-krishi-kranti",

    "nameEn": "Birsa Munda Krishi Kranti Yojana - Tribal Sub Plan",

    "nameHi": "बिरसा मुंडा कृषि क्रांति योजना (जनजातीय उप-योजना)",

    "nameMr": "बिरसा मुंडा कृषी क्रांती योजना (आदिवासी उपयोजना)",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Agriculture, Maharashtra",

    "primaryPortalUrl": "https://mahadbt.maharashtra.gov.in/",

    "categories": [

      "irrigation",

      "equipment",

      "productivity_soil"

    ],

    "summaryEn": "Tribal Sub-Plan irrigation & infrastructure assistance for ST farmers in Maharashtra with income <= Rs. 1.50 lakh and land 0.20–6.00 ha.",

    "summaryHi": "बिरसा मुंडा कृषि क्रांति योजना (जनजातीय उप-योजना)",

    "summaryMr": "बिरसा मुंडा कृषी क्रांती योजना (आदिवासी उपयोजना)",

    "howToApply": "Online via MahaDBT + Gram Sabha recommendation, Stamp Paper Affidavit & water certificates.",

    "eligibilitySummary": "Tribal Sub-Plan irrigation & infrastructure assistance for ST farmers in Maharashtra with income <= Rs. 1.50 lakh and land 0.20–6.00 ha.",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#4C8CBE",

    "tag": "Tribal farmer support",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Grants for wells, in-well boring, solar/electric pumps, HDPE/PVC pipelines & micro-irrigation.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "CASTE_CERTIFICATE",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "INCOME_CERTIFICATE",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "GRAM_SABHA_RECOMMENDATION",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "AFFIDAVIT_HAMI_PATRA",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Birsa Munda TSP Eligibility",

      "rules": [

        {

          "ruleCode": "BM_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Resident farmer of Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BM_DISTRICT",

          "ruleName": "Eligible TSP District",

          "descriptionEn": "Not applicable in Mumbai City/Suburban, Sindhudurg, Ratnagiri, Satara, Sangli, Kolhapur",

          "fieldPath": "address.district",

          "operator": "NOT_IN",

          "expectedValue": [

            "Mumbai City",

            "Mumbai Suburban",

            "Sindhudurg",

            "Ratnagiri",

            "Satara",

            "Sangli",

            "Kolhapur"

          ],

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BM_CASTE",

          "ruleName": "Scheduled Tribe (ST)",

          "descriptionEn": "Applicant must belong to Scheduled Tribe (ST) community",

          "fieldPath": "personal.caste_category",

          "operator": "EQUALS",

          "expectedValue": "st",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BM_INCOME",

          "ruleName": "Annual Income <= Rs. 1,50,000",

          "descriptionEn": "Annual family income up to Rs. 1,50,000",

          "fieldPath": "personal.annual_income_inr",

          "operator": "LESS_THAN_OR_EQUAL",

          "expectedValue": 150000,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BM_LAND",

          "ruleName": "Landholding 0.20 to 6.00 ha",

          "descriptionEn": "Landholding between 0.20 ha and 6.00 ha",

          "fieldPath": "land.total_area_ha",

          "operator": "BETWEEN",

          "expectedValue": [

            0.2,

            6.0

          ],

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "MahaDBT Birsa Munda TSP + Annexures",

      "portalUrl": "https://mahadbt.maharashtra.gov.in/",

      "offlinePdfPath": "offline_forms/16_Birsa_Munda_Krishi_Kranti_TSP_Offline_Form.pdf"

    }

  },

  {

    "schemeCode": "JAN-VAN-VIKAS",

    "slug": "jan-van-vikas",

    "nameEn": "Dr. Shyamprasad Mukherjee Jan-Van Vikas Scheme",

    "nameHi": "डॉ. श्यामाप्रसाद मुखर्जी जन-वन विकास योजना",

    "nameMr": "डॉ. श्यामाप्रसाद मुखर्जी जन-वन विकास योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Maharashtra Forest Department",

    "primaryPortalUrl": "https://mahadbt.maharashtra.gov.in/",

    "categories": [

      "equipment",

      "productivity_soil"

    ],

    "summaryEn": "Solar/chain-link farm fencing & livelihood support in forest-fringe buffer villages to prevent wildlife crop damage.",

    "summaryHi": "डॉ. श्यामाप्रसाद मुखर्जी जन-वन विकास योजना",

    "summaryMr": "डॉ. श्यामाप्रसाद मुखर्जी जन-वन विकास योजना",

    "howToApply": "Online via MahaDBT & physical proposal routed via local Range Forest Officer (RFO) / Gram Panchayat.",

    "eligibilitySummary": "Solar/chain-link farm fencing & livelihood support in forest-fringe buffer villages to prevent wildlife crop damage.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#8A72C8",

    "tag": "Forest buffer protection",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Support for solar/chain-link fencing and LPG/biogas alternatives in forest buffer villages.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "RESIDENCE_CERTIFICATE",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Jan-Van Vikas Eligibility",

      "rules": [

        {

          "ruleCode": "JVV_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Farmer in Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "JVV_FOREST",

          "ruleName": "Forest Buffer Village",

          "descriptionEn": "Land/residence adjacent to notified forest/wildlife buffer zone",

          "fieldPath": "address.is_forest_buffer_village",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "MahaDBT Jan-Van Vikas + RFO Proposal",

      "portalUrl": "https://mahadbt.maharashtra.gov.in/",

      "offlinePdfPath": "offline_forms/17_Jan_Van_Vikas_Forest_Protection_Proposal_Form.pdf"

    }

  },

  {

    "schemeCode": "PMKSY-PDMC-MH",

    "slug": "pmksy-pdmc-maharashtra",

    "nameEn": "PMKSY - More Crops per Drop (Micro Irrigation Component - Maharashtra)",

    "nameHi": "पीएमकेएसवाई - प्रति बूंद अधिक फसल (महाराष्ट्र सूक्ष्म सिंचाई)",

    "nameMr": "पीएमकेएसवाय - प्रति थेंब अधिक पीक (महाराष्ट्र सूक्ष्म सिंचन)",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Agriculture, Maharashtra",

    "primaryPortalUrl": "https://mahadbt.maharashtra.gov.in/",

    "categories": [

      "irrigation",

      "equipment",

      "productivity_soil"

    ],

    "summaryEn": "Maharashtra MahaDBT micro-irrigation implementation adding State top-up up to 80% total subsidy for Small/Marginal and 75% for Others.",

    "summaryHi": "पीएमकेएसवाई - प्रति बूंद अधिक फसल (महाराष्ट्र सूक्ष्म सिंचाई)",

    "summaryMr": "पीएमकेएसवाय - प्रति थेंब अधिक पीक (महाराष्ट्र सूक्ष्म सिंचन)",

    "howToApply": "Online via MahaDBT Farmer Portal -> Micro Irrigation; vendor design & GST invoice uploaded after Pre-Sanction.",

    "eligibilitySummary": "Maharashtra MahaDBT micro-irrigation implementation adding State top-up up to 80% total subsidy for Small/Marginal and 75% for Others.",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#D49A4A",

    "tag": "Up to 80% drip subsidy",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": 80,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Up to 80% subsidy for <=2 ha (55% Central + 25% State) and up to 75% for >2 ha (capped at 5 ha).",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "ELECTRICITY_BILL",

        "isMandatory": false,

        "requiresVerification": false

      },

      {

        "code": "VENDOR_QUOTATION",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PMKSY-MH Micro Irrigation Eligibility",

      "rules": [

        {

          "ruleCode": "PMH_STATE",

          "ruleName": "Maharashtra Farmer",

          "descriptionEn": "Farmer in Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMH_LAND",

          "ruleName": "Land Record (7/12)",

          "descriptionEn": "Owns agricultural land with 7/12 & 8-A",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMH_WATER",

          "ruleName": "Permanent Water Source",

          "descriptionEn": "Assured water source required",

          "fieldPath": "land.has_permanent_water_source",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PMH_AREA",

          "ruleName": "Max 5 Hectares Cap",

          "descriptionEn": "Capped at 5 hectares per beneficiary",

          "fieldPath": "land.total_area_ha",

          "operator": "LESS_THAN_OR_EQUAL",

          "expectedValue": 5.0,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "MahaDBT Micro-Irrigation Application",

      "portalUrl": "https://mahadbt.maharashtra.gov.in/",

      "offlinePdfPath": "offline_forms/18_PMKSY_Maharashtra_Micro_Irrigation_Vendor_Form.pdf"

    }

  },

  {

    "schemeCode": "KCC",

    "slug": "kisan-credit-card",

    "nameEn": "Kisan Credit Card (KCC) & Modified Interest Subvention Scheme",

    "nameHi": "किसान क्रेडिट कार्ड (केसीसी) एवं ब्याज छूट योजना",

    "nameMr": "किसान क्रेडिट कार्ड (KCC) आणि व्याज सवलत योजना",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Ministry of Finance / Agriculture",

    "primaryPortalUrl": "https://www.jansamarth.in/",

    "categories": [

      "income",

      "productivity_soil"

    ],

    "summaryEn": "Affordable short-term crop working capital credit at effective 4% p.a. (up to Rs. 3 lakh on prompt repayment; 0% in MH with state rebate).",

    "summaryHi": "किसान क्रेडिट कार्ड (केसीसी) एवं ब्याज छूट योजना",

    "summaryMr": "किसान क्रेडिट कार्ड (KCC) आणि व्याज सवलत योजना",

    "howToApply": "Online via JanSamarth Portal (jansamarth.in) or offline at Bank Branch / PACS / CSC.",

    "eligibilitySummary": "Affordable short-term crop working capital credit at effective 4% p.a. (up to Rs. 3 lakh on prompt repayment; 0% in MH with state rebate).",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#F2B84B",

    "tag": "4% credit up to ₹3L",

    "benefitType": "interest_subvention",

    "amountMinInr": null,

    "amountMaxInr": 300000,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Short-term crop credit up to Rs. 3 lakh at effective 4% p.a. on prompt repayment.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "KCC Eligibility",

      "rules": [

        {

          "ruleCode": "KCC_LAND",

          "ruleName": "Cultivating Farmer",

          "descriptionEn": "Owner, tenant, or sharecropper cultivator",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "KCC_AADHAAR",

          "ruleName": "Identity Proof (Aadhaar)",

          "descriptionEn": "Aadhaar required for KCC KYC",

          "fieldPath": "personal.has_aadhaar",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "KCC Bank Application / JanSamarth",

      "portalUrl": "https://www.jansamarth.in/",

      "offlinePdfPath": "offline_forms/19_KCC_Kisan_Credit_Card_Application_Form.pdf"

    }

  },

  {

    "schemeCode": "PM-KUSUM",

    "slug": "pm-kusum",

    "nameEn": "PM-KUSUM (Pradhan Mantri Kisan Urja Suraksha evam Utthaan Mahabhiyan)",

    "nameHi": "पीएम-कुसुम (सौर पंप एवं ऊर्जा सुरक्षा अभियान)",

    "nameMr": "पीएम-कुसुम (सौर कृषी पंप व ऊर्जा अभियान)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Ministry of New & Renewable Energy (MNRE)",

    "primaryPortalUrl": "https://pmkusum.mnre.gov.in/",

    "categories": [

      "income",

      "irrigation",

      "equipment"

    ],

    "summaryEn": "Solar water pumps up to 7.5 HP (~60% subsidy), grid pump solarization & decentralized solar power generation.",

    "summaryHi": "पीएम-कुसुम (सौर पंप एवं ऊर्जा सुरक्षा अभियान)",

    "summaryMr": "पीएम-कुसुम (सौर कृषी पंप व ऊर्जा अभियान)",

    "howToApply": "MNRE Portal (pmkusum.mnre.gov.in) routed via State Nodal Agency (MEDA/MSEDCL in Maharashtra).",

    "eligibilitySummary": "Solar water pumps up to 7.5 HP (~60% subsidy), grid pump solarization & decentralized solar power generation.",

    "helpLine": "1912",

    "helpLineNote": "MSEDCL customer care · 1800-233-3435 is also available.",

    "accent": "#DF7A55",

    "tag": "60% solar pump",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": 60,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "~60% combined Central+State subsidy on standalone solar water pumps up to 7.5 HP.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "ELECTRICITY_BILL",

        "isMandatory": false,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PM-KUSUM Eligibility",

      "rules": [

        {

          "ruleCode": "KUSUM_LAND",

          "ruleName": "Land / Lease Record",

          "descriptionEn": "Owns or leases agricultural/barren land",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "KUSUM_WATER",

          "ruleName": "Irrigation Water Requirement",

          "descriptionEn": "Operational irrigation requirement for solar pump components",

          "fieldPath": "land.has_permanent_water_source",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "PM-KUSUM State Nodal Registration",

      "portalUrl": "https://pmkusum.mnre.gov.in/",

      "offlinePdfPath": "offline_forms/20_PM_KUSUM_Solar_Pump_Undertaking_Form.pdf"

    }

  },

  {

    "schemeCode": "PKVY",

    "slug": "pkvy",

    "nameEn": "Paramparagat Krishi Vikas Yojana (PKVY)",

    "nameHi": "परम्परागत कृषि विकास योजना (पीकेवीवाई)",

    "nameMr": "परंपरागत कृषी विकास योजना (PKVY)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Department of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://pgsindia-ncof.gov.in/PGSI/user/register",

    "categories": [

      "productivity_soil",

      "organic",

      "market_support"

    ],

    "summaryEn": "Cluster-based organic farming (~20 ha clusters) with PGS-India certification, bio-inputs & Jaivik Kheti marketplace linkage.",

    "summaryHi": "परम्परागत कृषि विकास योजना (पीकेवीवाई)",

    "summaryMr": "परंपरागत कृषी विकास योजना (PKVY)",

    "howToApply": "Use the PGS-India portal for organic farmer certification; confirm current PKVY cluster enrollment with the district Agriculture Office or cluster lead.",

    "eligibilitySummary": "Cluster-based organic farming (~20 ha clusters) with PGS-India certification, bio-inputs & Jaivik Kheti marketplace linkage.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#5FAF78",

    "tag": "Organic cluster",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "3-year per-hectare financial assistance for organic inputs, PGS certification & branding.",

    "verificationStatus": "pending_verification",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PKVY Cluster Eligibility",

      "rules": [

        {

          "ruleCode": "PKVY_LAND",

          "ruleName": "Land Ownership",

          "descriptionEn": "Participating cluster farmer with land record",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "PKVY_CLUSTER",

          "ruleName": "20-Ha Cluster Formation",

          "descriptionEn": "20-hectare PGS-India cluster membership awaits regional verification",

          "fieldPath": "agriculture.has_organic",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "pending_verification"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "PKVY PGS-India Organic Cluster Form",

      "portalUrl": "https://pgsindia-ncof.gov.in/PGSI/user/register",

      "offlinePdfPath": "offline_forms/21_PKVY_PGS_India_Organic_Cluster_Form.pdf"

    }

  },

  {

    "schemeCode": "SHC",

    "slug": "soil-health-card",

    "nameEn": "Soil Health Card (SHC) Scheme",

    "nameHi": "मृदा स्वास्थ्य कार्ड योजना",

    "nameMr": "मृदा आरोग्य पत्रिका (Soil Health Card) योजना",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Department of Agriculture & Farmers Welfare",

    "primaryPortalUrl": "https://soilhealth.dac.gov.in/",

    "categories": [

      "productivity_soil"

    ],

    "summaryEn": "Free laboratory testing of 12 soil parameters (NPK, S, micronutrients, pH, EC, OC) with crop-wise fertilizer dosage advice.",

    "summaryHi": "मृदा स्वास्थ्य कार्ड योजना",

    "summaryMr": "मृदा आरोग्य पत्रिका (Soil Health Card) योजना",

    "howToApply": "Soil Health Card Portal (soilhealth.dac.gov.in) & Block/Taluka Soil Testing Labs.",

    "eligibilitySummary": "Free laboratory testing of 12 soil parameters (NPK, S, micronutrients, pH, EC, OC) with crop-wise fertilizer dosage advice.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#4C8CBE",

    "tag": "Free 12-param soil test",

    "benefitType": "infrastructure_grant",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Free 12-parameter soil lab testing & crop-wise fertilizer recommendations.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "SHC Eligibility",

      "rules": [

        {

          "ruleCode": "SHC_LAND",

          "ruleName": "Cultivable Land",

          "descriptionEn": "All operational farmers holding cultivable agricultural land",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "Soil Health Card Sample Intake",

      "portalUrl": "https://soilhealth.dac.gov.in/",

      "offlinePdfPath": "offline_forms/22_Soil_Health_Card_Sample_Intake_Form.pdf"

    }

  },

  {

    "schemeCode": "E-NAM",

    "slug": "e-nam",

    "nameEn": "National Agriculture Market (e-NAM)",

    "nameHi": "राष्ट्रीय कृषि बाजार (ई-नाम)",

    "nameMr": "राष्ट्रीय कृषी बाजार (e-NAM)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "SFAC / Ministry of Agriculture",

    "primaryPortalUrl": "https://www.enam.gov.in/",

    "categories": [

      "income",

      "market_support"

    ],

    "summaryEn": "Pan-India electronic APMC mandi trading portal enabling transparent online bidding, assaying & direct bank settlement.",

    "summaryHi": "राष्ट्रीय कृषि बाजार (ई-नाम)",

    "summaryMr": "राष्ट्रीय कृषी बाजार (e-NAM)",

    "howToApply": "Free online registration on enam.gov.in, e-NAM App, or at any e-NAM integrated APMC Mandi Gate.",

    "eligibilitySummary": "Pan-India electronic APMC mandi trading portal enabling transparent online bidding, assaying & direct bank settlement.",

    "helpLine": "18002700224",

    "helpLineNote": "e-NAM toll-free helpdesk.",

    "accent": "#8A72C8",

    "tag": "Online mandi access",

    "benefitType": "infrastructure_grant",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Free transparent e-auction mandi access and direct online bank settlement.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "e-NAM Eligibility",

      "rules": [

        {

          "ruleCode": "ENAM_ID",

          "ruleName": "Govt ID (Aadhaar)",

          "descriptionEn": "Valid government ID proof required",

          "fieldPath": "personal.has_aadhaar",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "ENAM_BANK",

          "ruleName": "Bank Account",

          "descriptionEn": "Bank account required for direct mandi settlement",

          "fieldPath": "financial.has_bank_account",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "e-NAM Farmer Mandi Registration",

      "portalUrl": "https://www.enam.gov.in/",

      "offlinePdfPath": "offline_forms/23_eNAM_Mandi_Farmer_Registration_Form.pdf"

    }

  },

  {

    "schemeCode": "PM-AASHA",

    "slug": "pm-aasha",

    "nameEn": "PM-AASHA (Pradhan Mantri Annadata Aay Sanrakshan Abhiyan)",

    "nameHi": "पीएम-आशा (न्यूनतम समर्थन मूल्य खरीद)",

    "nameMr": "पीएम-आशा (किमान आधारभूत किंमत खरेदी)",

    "jurisdiction": "central",

    "stateName": null,

    "departmentName": "Department of Agriculture / NAFED",

    "primaryPortalUrl": "https://esamridhi.da.gov.in/",

    "categories": [

      "income",

      "market_support"

    ],

    "summaryEn": "MSP price assurance protecting farmers from distress sales of notified pulses, oilseeds & copra via PSS/PDPS & e-Samridhi.",

    "summaryHi": "पीएम-आशा (न्यूनतम समर्थन मूल्य खरीद)",

    "summaryMr": "पीएम-आशा (किमान आधारभूत किंमत खरेदी)",

    "howToApply": "Register on e-Samridhi Portal (esamridhi.da.gov.in), NAFED centres, or PACS during procurement season.",

    "eligibilitySummary": "MSP price assurance protecting farmers from distress sales of notified pulses, oilseeds & copra via PSS/PDPS & e-Samridhi.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#D49A4A",

    "tag": "MSP price support",

    "benefitType": "cash_dbt",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "MSP procurement or price deficiency payout directly via PFMS.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": true

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PM-AASHA Eligibility",

      "rules": [

        {

          "ruleCode": "AASHA_LAND",

          "ruleName": "Land / Sowing Record",

          "descriptionEn": "Owner or recognized tenant growing notified pulses/oilseeds",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "AASHA_AADHAAR",

          "ruleName": "Aadhaar Mandatory",

          "descriptionEn": "Aadhaar required for e-Samridhi OTP & PFMS",

          "fieldPath": "personal.has_aadhaar",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "AASHA_BANK",

          "ruleName": "Bank Account",

          "descriptionEn": "Aadhaar-PFMS linked bank passbook",

          "fieldPath": "financial.has_bank_account",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "e-Samridhi MSP Procurement Form",

      "portalUrl": "https://esamridhi.da.gov.in/",

      "offlinePdfPath": "offline_forms/24_PM_AASHA_eSamridhi_MSP_Procurement_Form.pdf"

    }

  },

  {

    "schemeCode": "MAGEL-TYALA-SHETTALE",

    "slug": "magel-tyala-shettale",

    "nameEn": "Magel Tyala Shettale (Individual Farm Pond Scheme - Maharashtra)",

    "nameHi": "मागेल त्याला शेततळे (व्यक्तिगत खेत तालाब योजना)",

    "nameMr": "मागेल त्याला शेततळे योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Agriculture, Maharashtra",

    "primaryPortalUrl": "https://mahadbt.maharashtra.gov.in/",

    "categories": [

      "irrigation",

      "productivity_soil"

    ],

    "summaryEn": "Individual rainwater harvesting farm ponds on demand in Maharashtra with DBT subsidy from Rs. 14,433 up to Rs. 75,000.",

    "summaryHi": "मागेल त्याला शेततळे (व्यक्तिगत खेत तालाब योजना)",

    "summaryMr": "मागेल त्याला शेततळे योजना",

    "howToApply": "Online via MahaDBT Farmer Portal + Land demarcation sketch & self-declaration verified at Taluka Agri Office.",

    "eligibilitySummary": "Individual rainwater harvesting farm ponds on demand in Maharashtra with DBT subsidy from Rs. 14,433 up to Rs. 75,000.",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#F2B84B",

    "tag": "Up to ₹75,000 pond",

    "benefitType": "cash_dbt",

    "amountMinInr": 14433,

    "amountMaxInr": 75000,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "DBT subsidy from Rs. 14,433 to Rs. 75,000 based on farm pond dimensions.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "AFFIDAVIT_HAMI_PATRA",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Magel Tyala Shettale Eligibility",

      "rules": [

        {

          "ruleCode": "MTS_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Farmer residing in Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": [

        {

          "logicalOperator": "OR",

          "groupName": "Minimum Contiguous Land Requirement",

          "rules": [],

          "children": [

            {

              "logicalOperator": "AND",

              "groupName": "Konkan Minimum 0.20 ha",

              "rules": [

                {

                  "ruleCode": "MTS_KONKAN",

                  "ruleName": "Konkan Division",

                  "descriptionEn": "Land in Konkan division",

                  "fieldPath": "land.is_konkan_division",

                  "operator": "EQUALS",

                  "expectedValue": true,

                  "isMandatory": true,

                  "verificationStatus": "verified"

                },

                {

                  "ruleCode": "MTS_KONKAN_MIN",

                  "ruleName": "Min 0.20 ha",

                  "descriptionEn": "Minimum 0.20 ha contiguous land in Konkan",

                  "fieldPath": "land.total_area_ha",

                  "operator": "GREATER_THAN_OR_EQUAL",

                  "expectedValue": 0.2,

                  "isMandatory": true,

                  "verificationStatus": "verified"

                }

              ],

              "children": []

            },

            {

              "logicalOperator": "AND",

              "groupName": "Rest of MH Minimum 0.40 ha",

              "rules": [

                {

                  "ruleCode": "MTS_ROM",

                  "ruleName": "Rest of Maharashtra",

                  "descriptionEn": "Land outside Konkan division",

                  "fieldPath": "land.is_konkan_division",

                  "operator": "EQUALS",

                  "expectedValue": false,

                  "isMandatory": true,

                  "verificationStatus": "verified"

                },

                {

                  "ruleCode": "MTS_ROM_MIN",

                  "ruleName": "Min 0.40 ha",

                  "descriptionEn": "Minimum 0.40 ha (1 acre) contiguous land in Rest of MH",

                  "fieldPath": "land.total_area_ha",

                  "operator": "GREATER_THAN_OR_EQUAL",

                  "expectedValue": 0.4,

                  "isMandatory": true,

                  "verificationStatus": "verified"

                }

              ],

              "children": []

            }

          ]

        }

      ]

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "MahaDBT Farm Pond Application",

      "portalUrl": "https://mahadbt.maharashtra.gov.in/",

      "offlinePdfPath": "offline_forms/25_Magel_Tyala_Shettale_Farm_Pond_Form.pdf"

    }

  },

  {

    "schemeCode": "MAGEL-TYALA-SAUR-PUMP",

    "slug": "magel-tyala-saur-krushi-pump",

    "nameEn": "Magel Tyala Saur Krushi Pump Yojana (Maharashtra)",

    "nameHi": "मागेल त्याला सौर कृषि पंप योजना",

    "nameMr": "मागेल त्याला सौर कृषी पंप योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "MSEDCL (Mahavitaran), Maharashtra",

    "primaryPortalUrl": "https://www.mahadiscom.in/solar_MTSKPY/index.php",

    "categories": [

      "irrigation",

      "equipment"

    ],

    "summaryEn": "Off-grid 3 HP, 5 HP, or 7.5 HP solar agricultural water pumps (slab-based by acreage) through Mahavitaran for daytime irrigation.",

    "summaryHi": "मागेल त्याला सौर कृषि पंप योजना",

    "summaryMr": "मागेल त्याला सौर कृषी पंप योजना",

    "howToApply": "Online via Mahavitaran Solar Pump Portal (mahadiscom.in/solar_MTSKPY/index.php) + co-owner/groundwater NOC if applicable.",

    "eligibilitySummary": "Off-grid 3 HP, 5 HP, or 7.5 HP solar agricultural water pumps (slab-based by acreage) through Mahavitaran for daytime irrigation.",

    "helpLine": "1912",

    "helpLineNote": "MSEDCL customer care · 1800-233-3435 is also available.",

    "accent": "#DF7A55",

    "tag": "Solar pump 3–7.5 HP",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Subsidized 3 HP (<=2.5 acre), 5 HP (2.51–5 acre), or 7.5 HP (>5 acre) solar pump.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Magel Tyala Saur Pump Eligibility",

      "rules": [

        {

          "ruleCode": "MTSP_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Permanent farmer resident of Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "MTSP_WATER",

          "ruleName": "Assured Water Source",

          "descriptionEn": "Well, borewell, farm pond or perennial stream required",

          "fieldPath": "land.has_permanent_water_source",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "MTSP_LAND",

          "ruleName": "7/12 & 8-A Land Record",

          "descriptionEn": "Updated 7/12 & 8-A showing ownership & water source",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "MSEDCL Magel Tyala Saur Pump",

      "portalUrl": "https://www.mahadiscom.in/solar_MTSKPY/index.php",

      "offlinePdfPath": "offline_forms/26_Magel_Tyala_Saur_Krushi_Pump_NOC_Form.pdf"

    }

  },

  {

    "schemeCode": "JAIVIK-SHETI-MH",

    "slug": "panjabrao-deshmukh-jaivik-sheti",

    "nameEn": "Dr. Panjabrao Deshmukh Jaivik Sheti Mission (Maharashtra Organic Mission)",

    "nameHi": "डॉ. पंजाबराव देशमुख जैविक खेती मिशन",

    "nameMr": "डॉ. पंजाबराव देशमुख जैविक शेती मिशन",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Department of Agriculture, Maharashtra",

    "primaryPortalUrl": "https://aaplesarkar.mahaonline.gov.in/",

    "categories": [

      "organic",

      "productivity_soil",

      "market_support"

    ],

    "summaryEn": "Maharashtra mission promoting chemical-free natural/organic farming clusters, bio-inputs & dedicated organic market chains.",

    "summaryHi": "डॉ. पंजाबराव देशमुख जैविक खेती मिशन",

    "summaryMr": "डॉ. पंजाबराव देशमुख जैविक शेती मिशन",

    "howToApply": "Through Farmer Groups / Service Providers & District Management Units (DMUs), Dept of Agriculture MH.",

    "eligibilitySummary": "Maharashtra mission promoting chemical-free natural/organic farming clusters, bio-inputs & dedicated organic market chains.",

    "helpLine": "02261316429",

    "helpLineNote": "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM.",

    "accent": "#5FAF78",

    "tag": "Organic mission",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Support for organic farming clusters, bio-inputs & organic market linkage.",

    "verificationStatus": "pending_verification",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Jaivik Sheti Mission Eligibility",

      "rules": [

        {

          "ruleCode": "JSM_STATE",

          "ruleName": "Maharashtra Farmer",

          "descriptionEn": "Farmer residing in Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "JSM_GROUP",

          "ruleName": "Organic Group Membership",

          "descriptionEn": "Requires formal organic cluster / DMU enrollment verification",

          "fieldPath": "agriculture.has_organic",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "pending_verification"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "Organic Farmer Group Registration",

      "portalUrl": "https://aaplesarkar.mahaonline.gov.in/",

      "offlinePdfPath": "offline_forms/27_Panjabrao_Deshmukh_Jaivik_Sheti_Organic_Group_Form.pdf"

    }

  },

  {

    "schemeCode": "POCRA",

    "slug": "pocra-nanaji-deshmukh-krishi-sanjivani",

    "nameEn": "PoCRA (Nanaji Deshmukh Krishi Sanjivani Prakalp - Maharashtra)",

    "nameHi": "पोकरा (नानाजी देशमुख कृषि संजीवनी प्रकल्प)",

    "nameMr": "पोकरा (नानाजी देशमुख कृषी संजीवनी प्रकल्प)",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Dept of Agriculture / World Bank PoCRA, Maharashtra",

    "primaryPortalUrl": "https://dbt.mahapocra.gov.in/",

    "categories": [

      "productivity_soil",

      "irrigation",

      "equipment",

      "organic"

    ],

    "summaryEn": "Climate-resilient agriculture project in notified MH project villages supporting drip/sprinkler, farm ponds, shade-nets & vermicompost.",

    "summaryHi": "पोकरा (नानाजी देशमुख कृषि संजीवनी प्रकल्प)",

    "summaryMr": "पोकरा (नानाजी देशमुख कृषी संजीवनी प्रकल्प)",

    "howToApply": "Online via PoCRA DBT Portal (dbt.mahapocra.gov.in) & Village Krishi Sahayak.",

    "eligibilitySummary": "Climate-resilient agriculture project in notified MH project villages supporting drip/sprinkler, farm ponds, shade-nets & vermicompost.",

    "helpLine": "02222163352",

    "helpLineNote": "PoCRA 2.0 portal contact.",

    "accent": "#4C8CBE",

    "tag": "Climate-resilient DBT",

    "benefitType": "subsidy",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": null,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Climate-resilient farm subsidies for water security, shade-nets & soil health.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "LAND_7_12",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "LAND_8_A",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "PoCRA Eligibility",

      "rules": [

        {

          "ruleCode": "POCRA_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Farmer in Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "POCRA_VILLAGE",

          "ruleName": "Notified PoCRA Project Village",

          "descriptionEn": "Must reside/cultivate in a notified PoCRA project village",

          "fieldPath": "address.is_pocra_village",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "POCRA_LAND",

          "ruleName": "Land Record (7/12 & 8-A)",

          "descriptionEn": "7/12 and 8-A land extract required",

          "fieldPath": "land.has_land_record",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "ONLINE_APPLICATION",

      "formName": "PoCRA DBT Portal Application",

      "portalUrl": "https://dbt.mahapocra.gov.in/",

      "offlinePdfPath": "offline_forms/28_PoCRA_Climate_Resilient_DBT_Proposal_Form.pdf"

    }

  },

  {

    "schemeCode": "SMART-MH",

    "slug": "smart-project-maharashtra",

    "nameEn": "SMART Project (Balasaheb Thackeray Agribusiness & Rural Transformation)",

    "nameHi": "स्मार्ट प्रोजेक्ट (बालासाहेब ठाकरे कृषि व्यवसाय व ग्रामीण परिवर्तन)",

    "nameMr": "स्मार्ट प्रकल्प (बाळासाहेब ठाकरे कृषी व्यवसाय व ग्रामीण परिवर्तन)",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Maharashtra Dept of Agriculture / World Bank",

    "primaryPortalUrl": "https://www.smart-mh.org/",

    "categories": [

      "market_support",

      "income"

    ],

    "summaryEn": "Up to 60% matching agribusiness grants for registered FPCs/FPOs/CBOs in Maharashtra for warehouses, cold storage & market linkage.",

    "summaryHi": "स्मार्ट प्रोजेक्ट (बालासाहेब ठाकरे कृषि व्यवसाय व ग्रामीण परिवर्तन)",

    "summaryMr": "स्मार्ट प्रकल्प (बाळासाहेब ठाकरे कृषी व्यवसाय व ग्रामीण परिवर्तन)",

    "howToApply": "Institutional proposals via smart-mh.org & District Implementation Units (DIUs).",

    "eligibilitySummary": "Up to 60% matching agribusiness grants for registered FPCs/FPOs/CBOs in Maharashtra for warehouses, cold storage & market linkage.",

    "helpLine": "18001801551",

    "helpLineNote": "Government Kisan Call Centre for general agriculture questions.",

    "accent": "#8A72C8",

    "tag": "Up to 60% FPO grant",

    "benefitType": "infrastructure_grant",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": 60,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "Up to 60% matching grant for FPO/FPC value-chain & storage infrastructure.",

    "verificationStatus": "pending_verification",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "FPO_REGISTRATION",

        "isMandatory": true,

        "requiresVerification": true

      },

      {

        "code": "BANK_PASSBOOK",

        "isMandatory": true,

        "requiresVerification": false

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "SMART Institutional Eligibility",

      "rules": [

        {

          "ruleCode": "SMART_STATE",

          "ruleName": "Maharashtra Entity",

          "descriptionEn": "Must operate in Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "SMART_FPO",

          "ruleName": "Registered FPO/FPC/CBO",

          "descriptionEn": "Individual farmers apply via registered FPO/FPC/CBO (requires entity audit check)",

          "fieldPath": "documents.FPO_REGISTRATION.verified",

          "operator": "DOCUMENT_VERIFIED",

          "expectedValue": "FPO_REGISTRATION",

          "isMandatory": true,

          "verificationStatus": "pending_verification"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "SMART FPO Agribusiness Proposal",

      "portalUrl": "https://www.smart-mh.org/",

      "offlinePdfPath": "offline_forms/29_SMART_FPO_Agribusiness_Proposal_Form.pdf"

    }

  },

  {

    "schemeCode": "BALIRAJA-MOFAT-VIJ",

    "slug": "mukhyamantri-baliraja-mofat-vij",

    "nameEn": "Mukhyamantri Baliraja Mofat Vij Yojana (Maharashtra Free Farm Power)",

    "nameHi": "मुख्यमंत्री बलिराजा मुफ्त बिजली योजना",

    "nameMr": "मुख्यमंत्री बळीराजा मोफत वीज योजना",

    "jurisdiction": "state",

    "stateName": "Maharashtra",

    "departmentName": "Energy Department / MSEDCL (Mahavitaran), Maharashtra",

    "primaryPortalUrl": "https://www.mahadiscom.in/",

    "categories": [

      "income",

      "irrigation"

    ],

    "summaryEn": "100% electricity bill waiver for eligible Maharashtra farmers operating agricultural water pumps up to 7.5 HP.",

    "summaryHi": "मुख्यमंत्री बलिराजा मुफ्त बिजली योजना",

    "summaryMr": "मुख्यमंत्री बळीराजा मोफत वीज योजना",

    "howToApply": "Applied automatically to eligible MSEDCL agri consumers <= 7.5 HP; mismatches submit consumer ID & pump photo at MSEDCL sub-division.",

    "eligibilitySummary": "100% electricity bill waiver for eligible Maharashtra farmers operating agricultural water pumps up to 7.5 HP.",

    "helpLine": "1912",

    "helpLineNote": "MSEDCL customer care · 1800-233-3435 is also available.",

    "accent": "#D49A4A",

    "tag": "100% free farm power",

    "benefitType": "free_electricity",

    "amountMinInr": null,

    "amountMaxInr": null,

    "subsidyPercentage": 100,

    "installmentsPerYear": null,

    "benefitDescriptionEn": "100% free agricultural electricity bill waiver for irrigation pumps <= 7.5 HP.",

    "verificationStatus": "verified",

    "versionNumber": 1,

    "isActive": true,

    "applicationWindowStatus": "open",

    "isPerpetualWindow": true,

    "requiredDocs": [

      {

        "code": "AADHAAR",

        "isMandatory": true,

        "requiresVerification": false

      },

      {

        "code": "ELECTRICITY_BILL",

        "isMandatory": true,

        "requiresVerification": true

      }

    ],

    "ruleTree": {

      "logicalOperator": "AND",

      "groupName": "Baliraja Mofat Vij Eligibility",

      "rules": [

        {

          "ruleCode": "BMV_STATE",

          "ruleName": "Maharashtra Resident",

          "descriptionEn": "Permanent resident farmer of Maharashtra",

          "fieldPath": "address.state",

          "operator": "EQUALS",

          "expectedValue": "Maharashtra",

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BMV_CONN",

          "ruleName": "Active MSEDCL Agri Connection",

          "descriptionEn": "Must hold active MSEDCL agricultural pump connection",

          "fieldPath": "personal.has_msedcl_agri_connection",

          "operator": "EQUALS",

          "expectedValue": true,

          "isMandatory": true,

          "verificationStatus": "verified"

        },

        {

          "ruleCode": "BMV_HP",

          "ruleName": "Pump Load <= 7.5 HP",

          "descriptionEn": "Sanctioned agricultural pump load must not exceed 7.5 HP",

          "fieldPath": "personal.msedcl_pump_hp",

          "operator": "LESS_THAN_OR_EQUAL",

          "expectedValue": 7.5,

          "isMandatory": true,

          "verificationStatus": "verified"

        }

      ],

      "children": []

    },

    "formInfo": {

      "formType": "OFFLINE_HANDWRITTEN",

      "formName": "Baliraja Mofat Vij Pump Verification",

      "portalUrl": "https://www.mahadiscom.in/",

      "offlinePdfPath": "offline_forms/30_Baliraja_Mofat_Vij_Pump_Verification_Form.pdf"

    }

  }

];

