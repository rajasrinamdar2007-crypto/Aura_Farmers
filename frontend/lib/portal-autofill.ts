type ApprovedPortalField = {

  fieldKey: string;

  universalProfileField: string | null;

  valueToFill: string;

};



export function buildApprovedAutofillValues(

  fields: ApprovedPortalField[],

  approvedFieldKeys: Iterable<string>,

): Record<string, string> {

  const approved = new Set(approvedFieldKeys);

  const values: Record<string, string> = {};

  for (const field of fields) {

    if (

      approved.has(field.fieldKey) &&

      field.universalProfileField &&

      field.valueToFill.trim()

    ) {

      values[field.universalProfileField] = field.valueToFill;

    }

  }

  return values;

}



export const makeAutofillScript = (mappedValues: Record<string, string>) => `(() => {

  const mappedValues = ${JSON.stringify(mappedValues)};

  const fullName = mappedValues['personal.full_name'] || '';

  const nameParts = String(fullName).trim().split(/\\s+/);

  const values = {

    first: nameParts[0] || '',

    last: nameParts.slice(1).join(' '),

    full: fullName,

    mobile: mappedValues['personal.mobile'] || '',

    farmerId: mappedValues['personal.farmer_id'] || '',

    bankAccount: mappedValues['financial.account_number'] || '',

    ifsc: mappedValues['financial.ifsc'] || '',

    bankName: mappedValues['financial.bank_name'] || '',

    district: mappedValues['address.district'] || '',

    state: mappedValues['address.state'] || '',

    pinCode: mappedValues['address.pin_code'] || '',

    taluka: mappedValues['address.taluka'] || '',

    village: mappedValues['address.village'] || '',

    survey: mappedValues['land.survey_number'] || '',

    crop: mappedValues['agriculture.primary_crop'] || '',

    season: mappedValues['agriculture.primary_season'] || '',

    irrigation: mappedValues['land.irrigation_source'] || '',

    land: mappedValues['land.total_area_ha'] || '',

    ownership: mappedValues['land.ownership_status'] || '',

    farmerCategory: mappedValues['personal.farmer_category'] || '',

    gender: mappedValues['personal.gender'] || '',

    age: mappedValues['personal.age'] || '',

    caste: mappedValues['personal.caste_category'] || '',

    income: mappedValues['personal.annual_income_inr'] || ''

  };

  const normalize = (value) => String(value || '').toLowerCase().normalize('NFKC').replace(/[–—]/g, '-').replace(/\\s+/g, ' ').trim();

  const getLabel = (el, formDocument) => {

    const labels = el.labels ? Array.from(el.labels).map((label) => label.innerText || label.textContent || '') : [];

    const labelledBy = (el.getAttribute('aria-labelledby') || '').split(/\\s+/).filter(Boolean)

      .map((id) => {

        const label = formDocument.getElementById(id);

        return label?.innerText || label?.textContent || '';

      })

      .filter(Boolean);

    const described = el.getAttribute('aria-label') || '';

    const placeholder = el.getAttribute('placeholder') || '';

    const title = el.getAttribute('title') || '';

    const dataLabel = el.getAttribute('data-label') || '';

    const parentText = el.parentElement ? (el.parentElement.innerText || el.parentElement.textContent || '').trim() : '';

    const nearbyLabel = parentText.length <= 80 ? parentText : '';

    return normalize([el.name, el.id, el.getAttribute('autocomplete'), described, placeholder, title, dataLabel, ...labels, ...labelledBy, nearbyLabel].join(' '));

  };

  const kindFor = (label) => {

    if (/otp|one.?time.?password|captcha|verification.?code|सत्यापन.?कोड/.test(label)) return null;

    if (/aadhaar|aadhar|uid.?number|आधार|\\btxtsrch\\b/.test(label)) return null;

    if (/organization.?name|organisation.?name|name.?of.?organization|name.?of.?organisation|company.?name|society.?name|institution.?name|firm.?name/.test(label)) return null;

    if (/first.?name|given.?name|\\bप्रथम नाम\\b|\\bपहला नाम\\b|\\bपहिले नाव\\b/.test(label)) return 'first';

    if (/last.?name|surname|family.?name|\\bउपनाम\\b|\\bआडनाव\\b/.test(label)) return 'last';

    if (/mobile|phone|contact.?number|मोबाइल|मोबाईल|फोन/.test(label)) return 'mobile';

    if (/farmer.?id|farmer.?registry|किसान.?आईडी/.test(label)) return 'farmerId';

    if (/farmer.?category|farmer.?type|किसान.?श्रेणी|शेतकरी.?प्रकार/.test(label)) return 'farmerCategory';

    if (/ifsc|आयएफएससी/.test(label)) return 'ifsc';

    if (/bank.?name|name.?of.?bank|बैंक का नाम|बँकेचे नाव/.test(label)) return 'bankName';

    if (/bank.?account|account.?number|बैंक.?खाता|खाते क्रमांक/.test(label)) return 'bankAccount';

    if (/full.?name|applicant.?name|name.?of.?applicant|farmer.?name|name.?of.?farmer|beneficiary.?name|(^|\\s)name($|\\s)|\\bनाम\\b|\\bनाव\\b/.test(label)) return 'full';

    if (/age|years.?old|वय/.test(label)) return 'age';

    if (/pin.?code|postal.?code|zip.?code|पिन.?कोड/.test(label)) return 'pinCode';

    if (/district|\\bजिला\\b|\\bजिल्हा\\b/.test(label)) return 'district';

    if (/taluka|tehsil|block|तालुका|तहसील/.test(label)) return 'taluka';

    if (/village|\\bगाव\\b|\\bगांव\\b/.test(label)) return 'village';

    if (/(^|[^a-z])state([^a-z]|$)|राज्य/.test(label)) return 'state';

    if (/survey|gat.?no|khasra|khata|गट|सर्व्हे/.test(label)) return 'survey';

    if (/season|हंगाम|मौसम/.test(label)) return 'season';

    if (/crop|\\bफसल\\b|\\bपीक\\b/.test(label)) return 'crop';

    if (/irrigat|water.?source|\\bसिंचाई\\b|\\bसिंचन\\b|बोरवेल/.test(label)) return 'irrigation';

    if (/ownership|owner|tenant|मालकी|स्वामित्व/.test(label)) return 'ownership';

    if (/land|area|acre|hectare|\\bभूमि\\b|\\bजमीन\\b|\\bक्षेत्र\\b|\\bक्षेत्रफळ\\b/.test(label)) return 'land';

    if (/gender|sex|लिंग/.test(label)) return 'gender';

    if (/caste|social.?category|जात|प्रवर्ग/.test(label)) return 'caste';

    if (/income|उत्पन्न|आय/.test(label)) return 'income';

    return null;

  };

  const valueForField = (kind, label) => {

    const value = values[kind];

    if (kind === 'land' && /acre/.test(label) && !/hectare|\\bha\\b/.test(label)) {

      const hectares = Number(value);

      return Number.isFinite(hectares) ? String(Math.round(hectares * 2.47105 * 100) / 100) : '';

    }

    return value;

  };

  let filled = 0;

  const formDocuments = [document];

  for (const frame of Array.from(document.querySelectorAll('iframe'))) {

    try { if (frame.contentDocument) formDocuments.push(frame.contentDocument); } catch (_) {}

  }

  for (const formDocument of formDocuments) for (const el of Array.from(formDocument.querySelectorAll('input, textarea, select'))) {

    if (el.disabled || el.readOnly || el.type === 'hidden' || el.type === 'password' || el.type === 'file' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'submit' || el.type === 'button') continue;

    const selectedOption = el.tagName === 'SELECT' ? el.options[el.selectedIndex] : null;

    const currentOptionText = selectedOption ? normalize(selectedOption.text) : '';

    const selectIsPlaceholder = el.tagName === 'SELECT' && (

      !String(el.value || '').trim() ||

      /^(0|-1|null|undefined)$/.test(String(el.value || '').trim()) ||

      selectedOption?.disabled ||

      /^(--\\s*)?(select|choose|please select)(\\s+.*)?$|^(state|district|country|organization type|राज्य|जिला|जिल्हा|देश)\\s*\\*?$|^(चुनें|निवडा)/.test(currentOptionText)

    );

    if (String(el.value || '').trim() && !selectIsPlaceholder) continue;

    const fieldLabel = getLabel(el, formDocument);

    const kind = kindFor(fieldLabel);

    const value = kind ? valueForField(kind, fieldLabel) : '';

    if (!kind || !String(value || '').trim()) continue;

    if (el.tagName === 'SELECT') {

      const wanted = [value];

      const option = Array.from(el.options).find((item) => item.value && wanted.some((value) => normalize(item.text) === normalize(value) || normalize(item.value) === normalize(value)));

      if (!option) continue;

      el.value = option.value;

      el.dispatchEvent(new Event('input', { bubbles: true }));

      el.dispatchEvent(new Event('change', { bubbles: true }));

      filled++;

      continue;

    }

    const setter = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value')?.set;

    if (setter) setter.call(el, value); else el.value = value;

    el.dispatchEvent(new Event('input', { bubbles: true }));

    el.dispatchEvent(new Event('change', { bubbles: true }));

    filled++;

  }

  const result = { type: 'autofill', count: filled, host: location.hostname };

  if (window.ReactNativeWebView?.postMessage) window.ReactNativeWebView.postMessage(JSON.stringify(result));

  else if (window.parent !== window) window.parent.postMessage({ type: 'FARMASSIST_FILL_RESULT', result }, '*');

})()`;

