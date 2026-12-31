export type Language = "English" | "हिंदी" | "मराठी";

export type Scheme = {
  id: string;
  name: string;
  localizedName: Partial<Record<Language, string>>;
  scope: "Central" | "Maharashtra";
  category: string;
  tag: string;
  benefit: string;
  eligibility: string;
  documents: string[];
  url: string;
  routeNote: string;
  helpLine: string;
  helpLineNote: string;
  offlineForm: string;
  ready: number;
  accent: string;
};

export type FarmerProfile = {
  fullName: string;
  mobileNumber: string;
  district: string;
  state: string;
  crops: string[];
  landBand: string;
  irrigation: string;
  aadhaarNumber?: string;
  farmerId?: string;
  bankAccountNumber?: string;
  ifscCode?: string;
};

export type FarmerDocument = {
  id: string;
  category: string;
  name: string;
  uri: string;
  mimeType: string | null;
  size: number | null;
};

export const languages: Language[] = ["English", "हिंदी", "मराठी"];

// These are the non-sensitive profile details currently shown in the Profile tab.
// Keep autofill limited to these values; document availability is not an ID value.
export const farmerProfile: FarmerProfile = {
  fullName: "Ramesh Patil",
  mobileNumber: "",
  district: "Nashik",
  state: "Maharashtra",
  crops: ["Onion", "Grape"],
  landBand: "1–2 hectares",
  irrigation: "Borewell available",
} as const;

export const copy = {
  English: {
    home: "Home",
    schemes: "My schemes",
    autofill: "Autofill",
    vault: "Vault",
    profile: "Profile",
    greeting: "Good morning, Ramesh",
    location: "Nashik, Maharashtra",
    language: "Language",
    ask: "Ask in your language",
    askHint: "Try: “What support can I get for drip irrigation?”",
    listen: "Tap to speak",
    advisory: "Today’s field advisory",
    advisoryTitle: "A little water, a stronger crop",
    advisoryBody: "Drip irrigation can reduce water use by up to 40%. Check the schemes matched to your farm before you buy.",
    cropAdvisory: "Crop advisory",
    weatherAdvisory: "Weather advisory",
    askByVoice: "Ask by voice",
    adviceHistory: "Advice history",
    currentWeather: "Current weather",
    noAdviceYet: "No advice yet — ask a question by voice and it will be saved here.",
    listenAdvisory: "Listen to advisory",
    verified: "Verified source",
    eligible: "You may be eligible",
    eligibleSub: "3 schemes matched your profile",
    seeSchemes: "See my schemes",
    nextStep: "Your next good step",
    nextStepBody: "Keep your 7/12 extract and Aadhaar-ready bank passbook close. Two applications are almost ready.",
    prepare: "Prepare documents",
    shortcuts: "Quick actions",
    startAutofill: "Start autofill",
    scanForm: "Scan a paper form",
    cropAdvice: "Crop advice",
    documentsReady: "Documents ready",
    of: "of",
    ready: "ready",
    official: "Official portal",
    offline: "Offline center",
    openPortal: "Open official portal",
    guideForm: "Guide me through the form",
    required: "Required documents",
    benefit: "What you get",
    eligibility: "Eligibility",
    central: "Central",
    maharashtra: "Maharashtra",
    all: "All",
    income: "Income",
    insurance: "Insurance",
    irrigation: "Irrigation",
    equipment: "Equipment",
    recommended: "Recommended for you",
    profileTitle: "Your farmer profile",
    privacy: "Private by design",
    privacyBody: "We remember document availability, not identity numbers.",
    savedDocs: "Saved documents",
    addDoc: "Add a document",
    autofillTitle: "Forms, made lighter",
    autofillBody: "Choose a scheme and we will guide you through the official form using the details you have saved.",
    chooseScheme: "1. Choose a scheme",
    openForm: "2. Open official form",
    fillFields: "3. Fill with your details",
    useVoice: "Use voice for this field",
    scanTitle: "At an offline center?",
    scanBody: "Scan a printed form and get field-by-field help in your language.",
    scanNow: "Scan form now",
    profileName: "Ramesh Patil",
    profileLocation: "Nashik · Maharashtra",
    farmerId: "Farmer ID ready",
    crop: "Main crop",
    land: "Land band",
    irrigationStatus: "Irrigation",
    cotton: "Onion + grape",
    landValue: "1–2 hectares",
    irrigationValue: "Borewell available",
    tutorialNext: "Next",
    tutorialDone: "Start exploring",
    tutorialSkip: "Skip tutorial",
    recording: "Recording · tap to stop",
    processing: "Understanding your question…",
    originalSpeech: "Your speech",
    englishText: "In English",
    category: "Category",
    confidence: "Confidence",
    clarify: "Need one more detail",
    extractedDetails: "Extracted details",
    advisorAnswer: "Answer from your knowledge base",
    noGroundedAnswer: "No focused answer found for this crop yet.",
    understood: "Understood",
    voiceError: "Voice request failed",
  },
  "हिंदी": {
    home: "होम",
    schemes: "मेरी योजनाएँ",
    autofill: "ऑटोफिल",
    vault: "दस्तावेज़",
    profile: "प्रोफ़ाइल",
    greeting: "सुप्रभात, रमेश",
    location: "नासिक, महाराष्ट्र",
    language: "भाषा",
    ask: "अपनी भाषा में पूछें",
    askHint: "पूछें: “ड्रिप सिंचाई के लिए क्या सहायता मिलेगी?”",
    listen: "बोलने के लिए टैप करें",
    advisory: "आज की खेत सलाह",
    advisoryTitle: "थोड़ा पानी, मजबूत फसल",
    advisoryBody: "ड्रिप सिंचाई से पानी की बचत हो सकती है। खरीदने से पहले अपने खेत से जुड़ी योजनाएँ देखें।",
    cropAdvisory: "फसल सलाह",
    weatherAdvisory: "मौसम सलाह",
    askByVoice: "आवाज़ में पूछें",
    adviceHistory: "सलाह इतिहास",
    currentWeather: "मौसम की स्थिति",
    noAdviceYet: "अभी कोई सलाह नहीं — आवाज़ में सवाल पूछें, वह यहाँ सुरक्षित हो जाएगा।",
    listenAdvisory: "सलाह सुनें",
    verified: "सत्यापित स्रोत",
    eligible: "आप पात्र हो सकते हैं",
    eligibleSub: "आपकी प्रोफ़ाइल से 3 योजनाएँ मिलीं",
    seeSchemes: "मेरी योजनाएँ देखें",
    nextStep: "आपका अगला अच्छा कदम",
    nextStepBody: "अपना 7/12 उतारा और आधार से जुड़ी बैंक पासबुक तैयार रखें। दो आवेदन लगभग तैयार हैं।",
    prepare: "दस्तावेज़ तैयार करें",
    shortcuts: "त्वरित कार्य",
    startAutofill: "ऑटोफिल शुरू करें",
    scanForm: "कागज़ी फॉर्म स्कैन करें",
    cropAdvice: "फसल सलाह",
    documentsReady: "दस्तावेज़ तैयार",
    of: "में से",
    ready: "तैयार",
    official: "आधिकारिक पोर्टल",
    offline: "ऑफलाइन केंद्र",
    openPortal: "आधिकारिक पोर्टल खोलें",
    guideForm: "फॉर्म भरने में मदद लें",
    required: "ज़रूरी दस्तावेज़",
    benefit: "आपको क्या मिलेगा",
    eligibility: "पात्रता",
    central: "केंद्र",
    maharashtra: "महाराष्ट्र",
    all: "सभी",
    income: "आय",
    insurance: "बीमा",
    irrigation: "सिंचाई",
    equipment: "उपकरण",
    recommended: "आपके लिए सुझाव",
    profileTitle: "आपकी किसान प्रोफ़ाइल",
    privacy: "गोपनीयता पहले",
    privacyBody: "हम दस्तावेज़ उपलब्ध हैं या नहीं याद रखते हैं, पहचान संख्या नहीं।",
    savedDocs: "सहेजे दस्तावेज़",
    addDoc: "दस्तावेज़ जोड़ें",
    autofillTitle: "फॉर्म अब आसान",
    autofillBody: "योजना चुनें और सहेजे विवरण से आधिकारिक फॉर्म भरने में मदद पाएं।",
    chooseScheme: "1. योजना चुनें",
    openForm: "2. आधिकारिक फॉर्म खोलें",
    fillFields: "3. विवरण से भरें",
    useVoice: "इस फील्ड के लिए आवाज़ उपयोग करें",
    scanTitle: "ऑफलाइन केंद्र पर हैं?",
    scanBody: "छपे फॉर्म को स्कैन करें और अपनी भाषा में हर फील्ड की मदद पाएं।",
    scanNow: "अभी फॉर्म स्कैन करें",
    profileName: "रमेश पाटील",
    profileLocation: "नासिक · महाराष्ट्र",
    farmerId: "किसान आईडी तैयार",
    crop: "मुख्य फसल",
    land: "भूमि क्षेत्र",
    irrigationStatus: "सिंचाई",
    cotton: "प्याज़ + अंगूर",
    landValue: "1–2 हेक्टेयर",
    irrigationValue: "बोरवेल उपलब्ध",
    tutorialNext: "आगे",
    tutorialDone: "देखना शुरू करें",
    tutorialSkip: "ट्यूटोरियल छोड़ें",
    recording: "रिकॉर्डिंग · रोकने के लिए टैप करें",
    processing: "आपका सवाल समझ रहे हैं…",
    originalSpeech: "आपकी बात",
    englishText: "अंग्रेज़ी में",
    category: "श्रेणी",
    confidence: "विश्वास",
    clarify: "एक और जानकारी चाहिए",
    extractedDetails: "निकाली गई जानकारी",
    advisorAnswer: "आपके ज्ञान आधार से उत्तर",
    noGroundedAnswer: "इस फसल के लिए अभी कोई केंद्रित उत्तर नहीं मिला।",
    understood: "समझा गया",
    voiceError: "वॉइस अनुरोध विफल",
  },
  "मराठी": {
    home: "होम",
    schemes: "माझ्या योजना",
    autofill: "ऑटोफिल",
    vault: "कागदपत्रे",
    profile: "प्रोफाइल",
    greeting: "शुभ सकाळ, रमेश",
    location: "नाशिक, महाराष्ट्र",
    language: "भाषा",
    ask: "तुमच्या भाषेत विचारा",
    askHint: "विचारा: “ठिबक सिंचनासाठी कोणती मदत मिळेल?”",
    listen: "बोलण्यासाठी टॅप करा",
    advisory: "आजचा शेत सल्ला",
    advisoryTitle: "थोडे पाणी, मजबूत पीक",
    advisoryBody: "ठिबक सिंचनामुळे पाण्याची बचत होऊ शकते. खरेदीपूर्वी तुमच्या शेतासाठीच्या योजना तपासा.",
    cropAdvisory: "पीक सल्ला",
    weatherAdvisory: "हवामान सल्ला",
    askByVoice: "आवाजाने विचारा",
    adviceHistory: "सल्ला इतिहास",
    currentWeather: "सध्याचे हवामान",
    noAdviceYet: "अद्याप कोणताही सल्ला नाही — आवाजाने प्रश्न विचारा, तो येथे जतन केला जाईल.",
    listenAdvisory: "सल्ला ऐका",
    verified: "सत्यापित स्रोत",
    eligible: "तुम्ही पात्र असू शकता",
    eligibleSub: "तुमच्या प्रोफाइलशी 3 योजना जुळल्या",
    seeSchemes: "माझ्या योजना पहा",
    nextStep: "तुमचे पुढचे चांगले पाऊल",
    nextStepBody: "तुमचा 7/12 उतारा आणि आधारशी जोडलेली बँक पासबुक जवळ ठेवा. दोन अर्ज जवळपास तयार आहेत.",
    prepare: "कागदपत्रे तयार करा",
    shortcuts: "जलद कृती",
    startAutofill: "ऑटोफिल सुरू करा",
    scanForm: "कागदी फॉर्म स्कॅन करा",
    cropAdvice: "पीक सल्ला",
    documentsReady: "कागदपत्रे तयार",
    of: "पैकी",
    ready: "तयार",
    official: "अधिकृत पोर्टल",
    offline: "ऑफलाइन केंद्र",
    openPortal: "अधिकृत पोर्टल उघडा",
    guideForm: "फॉर्म भरण्यास मदत घ्या",
    required: "आवश्यक कागदपत्रे",
    benefit: "तुम्हाला काय मिळेल",
    eligibility: "पात्रता",
    central: "केंद्र",
    maharashtra: "महाराष्ट्र",
    all: "सर्व",
    income: "उत्पन्न",
    insurance: "विमा",
    irrigation: "सिंचन",
    equipment: "उपकरणे",
    recommended: "तुमच्यासाठी शिफारस",
    profileTitle: "तुमची शेतकरी प्रोफाइल",
    privacy: "गोपनीयता प्रथम",
    privacyBody: "आम्ही कागदपत्रे आहेत की नाही हे लक्षात ठेवतो, ओळख क्रमांक नाही.",
    savedDocs: "जतन केलेली कागदपत्रे",
    addDoc: "कागदपत्र जोडा",
    autofillTitle: "फॉर्म आता सोपा",
    autofillBody: "योजना निवडा आणि जतन केलेल्या तपशीलांसह अधिकृत फॉर्म भरण्यास मदत घ्या.",
    chooseScheme: "1. योजना निवडा",
    openForm: "2. अधिकृत फॉर्म उघडा",
    fillFields: "3. तपशीलाने भरा",
    useVoice: "या फील्डसाठी आवाज वापरा",
    scanTitle: "ऑफलाइन केंद्रात आहात?",
    scanBody: "छापील फॉर्म स्कॅन करा आणि तुमच्या भाषेत प्रत्येक फील्डची मदत मिळवा.",
    scanNow: "आता फॉर्म स्कॅन करा",
    profileName: "रमेश पाटील",
    profileLocation: "नाशिक · महाराष्ट्र",
    farmerId: "शेतकरी आयडी तयार",
    crop: "मुख्य पीक",
    land: "जमीन क्षेत्र",
    irrigationStatus: "सिंचन",
    cotton: "कांदा + द्राक्ष",
    landValue: "1–2 हेक्टर",
    irrigationValue: "बोअरवेल उपलब्ध",
    tutorialNext: "पुढे",
    tutorialDone: "पाहणे सुरू करा",
    tutorialSkip: "ट्यूटोरियल वगळा",
    recording: "रेकॉर्डिंग · थांबवण्यासाठी टॅप करा",
    processing: "तुमचा प्रश्न समजत आहोत…",
    originalSpeech: "तुमचे भाषण",
    englishText: "इंग्रजीत",
    category: "श्रेणी",
    confidence: "विश्वास",
    clarify: "एक अतिरिक्त माहिती हवी आहे",
    extractedDetails: "काढलेली माहिती",
    advisorAnswer: "तुमच्या ज्ञान आधारातील उत्तर",
    noGroundedAnswer: "या पिकासाठी अद्याप केंद्रित उत्तर मिळालेले नाही.",
    understood: "समजले",
    voiceError: "व्हॉइस विनंती अयशस्वी",
  },
} as const;

const mahaDbtApply = "https://mahadbt.maharashtra.gov.in/Farmer/AgriLogin/AgriLogin";
const commonDocs = ["Aadhaar / Farmer ID", "Land or cultivation record", "Bank account proof", "Active mobile number"];
const getSchemeHelp = (id: string): Pick<Scheme, "helpLine" | "helpLineNote"> => {
  if (id === "pm-kisan") return { helpLine: "155261", helpLineNote: "PM-KISAN helpdesk · 011-24300606 is an alternate number." };
  if (id === "pmfby" || id === "rwbcis") return { helpLine: "14447", helpLineNote: "Krishi Rakshak crop-insurance helpline for PMFBY and RWBCIS." };
  if (id === "agristack") return { helpLine: "02025712712", helpLineNote: "Maharashtra Farmer Registry helpdesk." };
  if (id === "enam") return { helpLine: "18002700224", helpLineNote: "e-NAM toll-free helpdesk." };
  if (id === "pocra") return { helpLine: "02222163352", helpLineNote: "PoCRA 2.0 portal contact." };
  if (["pmksy", "pdmc", "bhausaheb-fundkar", "gopinath-munde", "baksy", "birsa-munda", "pmksy-mh", "magel-tyala-shettale", "panjabrao-jaivik"].includes(id)) {
    return { helpLine: "02261316429", helpLineNote: "MahaDBT Farmer helpdesk · 9:45 AM–6:15 PM." };
  }
  if (["pm-kusum", "magel-tyala-saur", "baliraja-free-power"].includes(id)) {
    return { helpLine: "1912", helpLineNote: "MSEDCL customer care · 1800-233-3435 is also available." };
  }
  return { helpLine: "18001801551", helpLineNote: "Government Kisan Call Centre for general agriculture questions; for application status, also contact the listed scheme office or portal." };
};
const schemeRows: Array<[string, string, "Central" | "Maharashtra", string, string, string, string, string]> = [
  ["pm-kisan", "PM-KISAN · Pradhan Mantri Kisan Samman Nidhi", "Central", "Income", "₹6,000 / year", "Direct income support in three DBT instalments for eligible farmer families.", "New farmer registration form", "https://pmkisan.gov.in/RegistrationFormupdated.aspx"],
  ["pm-kmy", "PM-KMY · Pradhan Mantri Kisan Maandhan Yojana", "Central", "Income", "Pension", "Voluntary contributory pension pathway for eligible small and marginal farmers.", "Sign in to the official portal; if enrolment cannot be completed online, visit a CSC.", "https://maandhan.in/auth/login"],
  ["pmfby", "PMFBY · Pradhan Mantri Fasal Bima Yojana", "Central", "Insurance", "Crop protection", "Crop insurance for notified crops and areas, subject to the season window.", "New farmer registration form; coverage and dates depend on the notified crop and season.", "https://pmfby.gov.in/farmerRegistrationForm"],
  ["rwbcis", "RWBCIS · Restructured Weather Based Crop Insurance Scheme", "Central", "Insurance", "Weather risk cover", "Weather-index crop insurance for notified crops and areas.", "Use the PMFBY farmer registration route and confirm RWBCIS availability for your crop, area, and season.", "https://pmfby.gov.in/farmerRegistrationForm"],
  ["pmksy", "PMKSY · Pradhan Mantri Krishi Sinchayee Yojana", "Central", "Irrigation", "Irrigation support", "For individual drip or sprinkler assistance in Maharashtra, applications use the MahaDBT Farmer portal.", "Maharashtra individual applicants: sign in to MahaDBT and choose the irrigation component.", mahaDbtApply],
  ["pdmc", "PDMC · Per Drop More Crop", "Central", "Irrigation", "Drip + sprinkler", "Micro-irrigation support under the programme, subject to state component windows.", "Maharashtra individual applicants: sign in to MahaDBT and choose the drip or sprinkler component.", mahaDbtApply],
  ["rad", "RAD · Rainfed Area Development", "Central", "Income", "Integrated farm support", "Promotes integrated farming systems in selected rainfed areas.", "No individual online form confirmed. Contact your Block or Taluka Agriculture Office.", "https://nmsa.dac.gov.in/frmComponents.aspx"],
  ["namo-drone-didi", "Namo Drone Didi", "Central", "Equipment", "Drone services", "Support for women self-help groups to provide agricultural drone services.", "No individual farmer form confirmed. SHG nomination is routed through MSRLM (Umed) and the relevant department.", "https://web.umang.gov.in/landing/scheme/detail/ndd.html"],
  ["smam", "SMAM · Sub-Mission on Agricultural Mechanization", "Central", "Equipment", "Farm machinery", "Mechanization assistance through state plans and approved components.", "Open Registration → Farmer on the national portal. In Maharashtra, use MahaDBT when directed for the state component.", "https://agrimachinery.nic.in/Index/Index"],
  ["agristack", "AgriStack Farmer ID · Maharashtra Farmer Registry", "Maharashtra", "Income", "Farmer ID", "Farmer identity and linked farm records used by participating services.", "Register or check Farmer ID status on the Maharashtra registry; CSC and Agriculture Office help are also available.", "https://mhfr.agristack.gov.in/farmer-registry-mh/#/"],
  ["nsmny", "Namo Shetkari Mahasanman Nidhi", "Maharashtra", "Income", "+₹6,000 / year", "Maharashtra income-support top-up for eligible PM-KISAN beneficiaries.", "No separate application form confirmed; eligibility follows PM-KISAN records. Use the portal for beneficiary status or corrections.", "https://nsmny.mahait.org/"],
  ["bhausaheb-fundkar", "Bhausaheb Fundkar Phalbaag Lagvad Yojana", "Maharashtra", "Irrigation", "Orchard establishment", "Assistance for eligible fruit orchard establishment in Maharashtra.", "MahaDBT Farmer login; choose the scheme component after sign-in", mahaDbtApply],
  ["gopinath-munde", "Gopinath Munde Shetkari Apghat Suraksha Sanugrah Anudan Yojana", "Maharashtra", "Insurance", "Accident assistance", "Financial assistance pathway for eligible farmer accidental death or disability cases.", "No online claim form confirmed. File the claim with the Taluka Agriculture Office; this official page is scheme information only.", "https://mahadbt.maharashtra.gov.in/Farmer/SchemeData/SchemeData?str=E9DDFA703C38E51A41E9076B9F87E641"],
  ["panjabrao-interest", "Dr. Panjabrao Deshmukh Interest Rebate Scheme", "Maharashtra", "Income", "Crop loan interest rebate", "Interest relief for eligible crop-loan borrowers under applicable conditions.", "Co-operative department information; apply through lending institution", "https://mahasahakar.maharashtra.gov.in/en/scheme/dr-panjabrao-deshmukh-interest-rebate-scheme/"],
  ["baksy", "Dr. Babasaheb Ambedkar Krushi Swavalamban Yojana · BAKSY", "Maharashtra", "Irrigation", "SC farmer support", "Agriculture and irrigation assistance through the Maharashtra agriculture department.", "Sign in to MahaDBT with Farmer ID, then select the applicable scheme component.", mahaDbtApply],
  ["birsa-munda", "Birsa Munda Krishi Kranti Yojana", "Maharashtra", "Irrigation", "Tribal farmer support", "Support for eligible tribal farmers’ farm development and irrigation needs.", "MahaDBT Farmer login; select the scheme component after sign-in", mahaDbtApply],
  ["jan-van-vikas", "Dr. Shyamprasad Mukherjee Jan-Van Vikas Scheme", "Maharashtra", "Income", "Human-wildlife conflict support", "Support measures for villages and communities near wildlife areas.", "No individual online form confirmed. Contact the Range Forest Officer or Gram Panchayat.", "https://mahaforest.gov.in/"],
  ["pmksy-mh", "PMKSY-MH Micro Irrigation", "Maharashtra", "Irrigation", "Drip + sprinkler", "Maharashtra micro-irrigation subsidy component.", "MahaDBT Farmer login; select irrigation component after sign-in", mahaDbtApply],
  ["kcc-miss", "KCC & MISS · Kisan Credit Card", "Central", "Income", "Credit support", "Seasonal credit for crop production and eligible allied activities through banks.", "Apply through a participating bank or PACS. JanSamarth provides a discovery route; it is not the bank application itself.", "https://www.jansamarth.in/"],
  ["pm-kusum", "PM-KUSUM · Maharashtra Solar Pump", "Maharashtra", "Equipment", "Solar irrigation", "Maharashtra’s solar-pump application route for the PM-KUSUM/Magel Tyala Saur pathway.", "Open the MSEDCL A-1 application form. Application windows and eligibility are controlled by the state portal.", "https://offgridmtsup.mahadiscom.in/AGSolarPumpMTS/PMKusumCons?uiActionName=getA1Form"],
  ["pkvy", "PKVY · Paramparagat Krishi Vikas Yojana", "Central", "Income", "Organic farming", "Cluster-based support for organic farming adoption and certification.", "Open Jaivik Kheti Farmer Registration if available. If the service is down, contact the district agriculture office or cluster lead.", "https://www.jaivikkheti.in/"],
  ["soil-health-card", "Soil Health Card Scheme", "Central", "Irrigation", "Soil testing", "Soil testing and nutrient recommendations through participating soil labs.", "No farmer application form confirmed; Agriculture staff arrange soil sampling. Contact the local Agriculture Office.", "https://soilhealth.dac.gov.in/"],
  ["enam", "e-NAM · National Agriculture Market", "Central", "Income", "Online market access", "Electronic market access for farmers through participating mandis.", "Farmer registration page; registration is followed by APMC verification.", "https://enam.gov.in/NAMV2/home/other_register.html"],
  ["pm-aasha", "PM-AASHA · Price Support", "Central", "Income", "Price support", "Procurement support for notified crops when government procurement is announced.", "Open e-Samridhi Farmer Registration. Registration and procurement depend on notified crops and active state windows.", "https://esamridhi.in/"],
  ["magel-tyala-shettale", "Magel Tyala Shettale · Farm Pond", "Maharashtra", "Irrigation", "Farm pond", "Support for farm ponds through Maharashtra’s agriculture scheme components.", "MahaDBT Farmer login; check whether this component is open", mahaDbtApply],
  ["magel-tyala-saur", "Magel Tyala Saur Krushi Pump Yojana", "Maharashtra", "Equipment", "Solar pump", "Maharashtra solar agricultural pump application pathway.", "Open the MSEDCL A-1 application form.", "https://offgridmtsup.mahadiscom.in/AGSolarPumpMTS/PMKusumCons?uiActionName=getA1Form"],
  ["panjabrao-jaivik", "Dr. Panjabrao Deshmukh Jaivik Sheti Mission", "Maharashtra", "Income", "Organic farming", "State support for organic farming through mission and cluster implementation.", "No individual application form confirmed; apply as a farmer group through the district mission unit.", "https://aaplesarkar.mahaonline.gov.in/"],
  ["pocra", "PoCRA 2.0 · Nanaji Deshmukh Krishi Sanjivani Prakalp", "Maharashtra", "Irrigation", "Climate-resilient farming", "Climate resilience and farm investment support in selected project villages.", "Open the current PoCRA 2.0 applicant portal. Eligible villages, farmer groups, and landholding rules apply.", "https://dbt-ndksp.mahapocra.gov.in"],
  ["smart", "SMART · Maharashtra Agribusiness Project", "Maharashtra", "Income", "Market-linked livelihoods", "Support for eligible producer groups and agribusiness value chains.", "No general farmer form confirmed. FPO/company proposals depend on open project calls; check SMART for current calls.", "https://www.smart-mh.org/"],
  ["baliraja-free-power", "Mukhyamantri Baliraja Mofat Vij Yojana", "Maharashtra", "Income", "Farm power relief", "Electricity bill relief for eligible agricultural pump consumers, subject to scheme rules.", "Benefit is applied automatically to eligible agricultural connections; contact MSEDCL for billing or eligibility issues.", "https://www.mahadiscom.in/"]
];

const schemeEligibility: Record<string, string> = {
  "pm-kisan": "Official criteria: eligible landholding farmer families recorded in state land records. Institutional landholders and specified higher-income / public-office categories are excluded; e-KYC is mandatory. Check the current PM-KISAN status before applying.",
  "pm-kmy": "Official criteria: small and marginal farmers aged 18–40 with up to 2 hectares of cultivable land. Enrollment is voluntary and requires the applicable monthly contribution; confirm the current contribution and registration terms at Maandhan or a CSC.",
  "pmfby": "Official criteria: a farmer with insurable interest in a State-notified crop in a notified area, including eligible owner-cultivators, tenants, and sharecroppers. State-approved land/tenancy proof and a crop declaration are required; enrollment is limited to the active crop-season window.",
  "rwbcis": "Eligibility is limited to farmers with insurable interest in crops and areas notified by the State for RWBCIS. Exact crop, area, documents, and dates vary by season; confirm the current notification before applying.",
  "pmksy": "For individual drip or sprinkler assistance in Maharashtra, use the Per Drop More Crop criteria below. Other PMKSY components have separate eligibility rules set by their implementing department.",
  "pdmc": "Maharashtra official portal criteria include Aadhaar and an eligible farm/component. The micro-irrigation benefit is available for up to 5 hectares; assistance is listed as 55% for small and marginal farmers and 45% for other farmers. A survey number generally must wait seven years between benefits. Confirm the current component rules on MahaDBT.",
  "rad": "No single current official individual-farmer eligibility list was confirmed. Selection depends on the notified area, component, and district plan. Ask the Block or Taluka Agriculture Office about your village and current intake.",
  "namo-drone-didi": "Official criteria: selected women Self-Help Groups under DAY-NRLM in State-identified clusters. This is an SHG selection pathway, not an individual farmer application.",
  "smam": "Eligibility varies by machinery, component, state allocation, and application window. The official portal lists extra assistance groups for some drone components, but a complete common eligibility list was not confirmed. Check the selected implement and Maharashtra component before applying.",
  "agristack": "AgriStack Farmer ID is a registry, not a subsidy. Maharashtra farmers seeking a Farmer ID must complete the registry’s identity and land verification process; use the official Farmer Registry or CSC for the current documents and validation steps.",
  "nsmny": "No separate application is confirmed here. Maharashtra support is linked to verified PM-KISAN beneficiary records, with state checks. Confirm that your PM-KISAN status, land records, e-KYC, and bank mapping meet the current Namo Shetkari rules.",
  "bhausaheb-fundkar": "Reported Maharashtra criteria: individual farmer with land in their own name; minimum holding is reported as 0.10 hectare in Konkan and 0.20 hectare elsewhere, with reported upper limits of 10 hectares in Konkan and 6 hectares elsewhere. These figures were not confirmed on a current official eligibility page; verify with the Taluka Agriculture Officer before relying on them.",
  "gopinath-munde": "Reported criteria include ages 10–75, but current official rules on which farmer family members are covered could not be confirmed. Claim eligibility and covered family members may have changed; confirm the current Government Resolution and claim checklist with the Taluka Agriculture Office.",
  "panjabrao-interest": "Reported criteria: eligible crop loans up to ₹3 lakh that are repaid on time. The lending bank or PACS determines whether the loan, repayment date, and borrower qualify under the current Government Resolution; confirm there before relying on this summary.",
  "baksy": "Official Maharashtra district guidance identifies eligible Scheduled Caste or Neo-Buddhist farmers with 0.40–6 hectares. A district government page reports the former ₹1.5 lakh annual-income ceiling has been abolished. Confirm current land-record and component rules with MahaDBT or the district Agriculture Office.",
  "birsa-munda": "Reported Maharashtra criteria: Scheduled Tribe farmer with 0.40–6 hectares. I could not confirm from an official current source whether an income ceiling applies; verify the latest Government Resolution and land-record conditions with the Taluka Agriculture Officer.",
  "jan-van-vikas": "Eligibility is location- and component-based for communities around notified wildlife / tiger-reserve areas. The eligible village list may have expanded; ask the Range Forest Officer or Gram Panchayat for the current local rules.",
  "pmksy-mh": "Same Maharashtra micro-irrigation component as Per Drop More Crop: Aadhaar, eligible farm/component, and up to 5 hectares; the official portal lists 55% assistance for small and marginal farmers and 45% for other farmers, with a seven-year interval per survey number. Confirm the current MahaDBT rules.",
  "kcc-miss": "Official KCC borrower groups include owner-cultivators, tenant farmers, oral lessees, sharecroppers, and eligible joint-liability or self-help groups. The bank or PACS assesses cultivation rights, credit need, and repayment terms. Ask the lender to apply the current RBI and bank rules for the sanction date.",
  "pm-kusum": "PM-KUSUM eligibility depends on the component and State implementation window. For Maharashtra solar-pump applications, use the current MSEDCL portal criteria and verify water-source, power-connection, land, and capacity rules there; a single national rule does not cover every component.",
  "pkvy": "Farmers participate through approved organic-farming groups / clusters; the commonly stated cluster area is 20 hectares. Joining depends on an active cluster, group formation, and the applicable organic standards. Confirm local enrollment with the district agriculture office or cluster lead.",
  "soil-health-card": "No income, caste, or minimum-land eligibility restriction was confirmed for soil testing. It is a farmer soil-testing service; Agriculture staff or the local soil lab arrange sampling. Ask the local Agriculture Office how to request a sample.",
  "enam": "Official registration requires registering as a farmer against a chosen APMC/mandi and completing its KYC and approval process. No minimum land-size rule was found in the registration guidance; the selected mandi must be on e-NAM.",
  "pm-aasha": "Price support applies to eligible farmers registered for a notified crop under an active procurement operation, mainly pulses, oilseeds, and copra. Crop, area, procurement agency, and dates are announced by the State; registration alone does not guarantee procurement or a price-support payment.",
  "magel-tyala-shettale": "No current official eligibility criteria for this component were confirmed. Availability may depend on the active MahaDBT component, village, land records, and the current application window. Confirm the component rules with the Taluka Agriculture Officer before applying.",
  "magel-tyala-saur": "MSEDCL portal criteria include a sustainable water source and an eligible agricultural connection/location; applicants should not already have conventional grid power supplied for the pump. The published pump-size bands are up to 2.5 acres: 3 HP; 2.51–5 acres: 5 HP; above 5 acres: 7.5 HP. Confirm current intake and technical rules on the MSEDCL form.",
  "panjabrao-jaivik": "The mission is group- and district-unit based. No current official individual eligibility list was confirmed; farmer groups should ask the district mission unit about eligible villages, group requirements, and open enrollment.",
  "pocra": "Official PoCRA 2.0 portal: farmers must be in an eligible village in one of the project districts and meet the selected component rules. The portal directs eligible applicants with landholding below 5 hectares to the PoCRA 2.0 route; confirm the village and component before applying.",
  "smart": "Reported eligibility is for community-based organizations / FPOs or companies with a buyer or market plan under an open project call. This summary comes from older project information, not a current eligibility notice; check SMART for an active call and its current applicant rules.",
  "baliraja-free-power": "Maharashtra agricultural pump consumers with a sanctioned load up to 7.5 HP are reported as eligible. The bill relief is applied automatically to qualifying connections; confirm consumer and connection eligibility with MSEDCL.",
};

export const schemes: Scheme[] = schemeRows.map(([id, name, scope, category, tag, benefit, routeNote, url], index) => ({
  id, name, localizedName: {}, scope, category, tag, benefit,
  eligibility: schemeEligibility[id] ?? "Eligibility could not be confirmed from a current official page. Check the latest department notice or ask the relevant Taluka/District Agriculture Officer before applying.",
  documents: commonDocs, url, routeNote,
  ...getSchemeHelp(id),
  offlineForm: routeNote,
  ready: Math.max(0, commonDocs.length - (index % 3)),
  accent: ["#F2B84B", "#DF7A55", "#5FAF78", "#4C8CBE", "#8A72C8", "#D49A4A"][index % 6],
}));

export const savedDocuments = [
  { label: "Aadhaar card", detail: "Available · number hidden", icon: "badge" as const, ready: true },
  { label: "7/12 land extract", detail: "Available · updated 2025", icon: "description" as const, ready: true },
  { label: "Bank passbook", detail: "Available · NPCI linked", icon: "account-balance" as const, ready: true },
  { label: "Active mobile number", detail: "Available · OTP ready", icon: "phone-iphone" as const, ready: true },
  { label: "Caste certificate", detail: "Not added yet", icon: "assignment" as const, ready: false },
];

export const tutorialSteps = [
  { eyebrow: "YOUR FIELD GUIDE", title: "Start with what matters today", body: "Your home screen brings together a short advisory, matched schemes, and your next best step.", icon: "wb-sunny" as const, color: "#F2B84B" },
  { eyebrow: "SCHEME MATCH", title: "Know what you can apply for", body: "Open any scheme to see why it may fit, what it offers, and which documents are still missing.", icon: "verified-user" as const, color: "#5FAF78" },
  { eyebrow: "LESS PAPERWORK", title: "Fill forms with confidence", body: "Use Autofill for official portals or Scan form at a center for field-by-field help in your language.", icon: "auto-awesome" as const, color: "#8A72C8" },
];

export function rankedToSchemeCard(item: {
  slug: string;
  schemeCode: string;
  schemeNameEn: string;
  schemeNameHi: string | null;
  schemeNameMr: string | null;
  jurisdiction: "central" | "state";
  categories: string[];
  tag: string;
  benefitDescriptionEn: string;
  explanationEn: string;
  primaryPortalUrl: string | null;
  accent: string;
  documentReadinessPct: number;
  rankPosition: number;
  documentChecklist: Array<{ nameEn: string }>;
}): Scheme {
  return {
    id: item.slug,
    name: item.schemeNameEn,
    localizedName: {
      English: item.schemeNameEn,
      "हिंदी": item.schemeNameHi || item.schemeNameEn,
      "मराठी": item.schemeNameMr || item.schemeNameEn,
    },
    scope: item.jurisdiction === "state" ? "Maharashtra" : "Central",
    category: item.categories[0] || "income",
    tag: `#${item.rankPosition} · ${item.tag}`,
    benefit: item.benefitDescriptionEn,
    eligibility: item.explanationEn,
    documents: (item.documentChecklist || []).map((d) => d.nameEn),
    url: item.primaryPortalUrl || "https://mahadbt.maharashtra.gov.in/",
    routeNote: item.schemeCode,
    helpLine: "18001801551",
    helpLineNote: "Kisan Call Centre",
    offlineForm: "CSC / MahaDBT",
    ready: item.documentReadinessPct,
    accent: item.accent || "#2F7654",
  };
}
