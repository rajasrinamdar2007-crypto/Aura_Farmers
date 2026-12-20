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
  const normalize = (value) => String(value || '').toLowerCase().normalize('NFKC').replace(/[ΓÇôΓÇö]/g, '-').replace(/\\s+/g, ' ').trim();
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
    if (/otp|one.?time.?password|captcha|verification.?code|αñ╕αññαÑìαñ»αñ╛αñ¬αñ¿.?αñòαÑïαñí/.test(label)) return null;
    if (/aadhaar|aadhar|uid.?number|αñåαñºαñ╛αñ░|\\btxtsrch\\b/.test(label)) return null;
    if (/organization.?name|organisation.?name|name.?of.?organization|name.?of.?organisation|company.?name|society.?name|institution.?name|firm.?name/.test(label)) return null;
    if (/first.?name|given.?name|\\bαñ¬αÑìαñ░αñÑαñ« αñ¿αñ╛αñ«\\b|\\bαñ¬αñ╣αñ▓αñ╛ αñ¿αñ╛αñ«\\b|\\bαñ¬αñ╣αñ┐αñ▓αÑç αñ¿αñ╛αñ╡\\b/.test(label)) return 'first';
    if (/last.?name|surname|family.?name|\\bαñëαñ¬αñ¿αñ╛αñ«\\b|\\bαñåαñíαñ¿αñ╛αñ╡\\b/.test(label)) return 'last';
    if (/mobile|phone|contact.?number|αñ«αÑïαñ¼αñ╛αñçαñ▓|αñ«αÑïαñ¼αñ╛αñêαñ▓|αñ½αÑïαñ¿/.test(label)) return 'mobile';
    if (/farmer.?id|farmer.?registry|αñòαñ┐αñ╕αñ╛αñ¿.?αñåαñêαñíαÑÇ/.test(label)) return 'farmerId';
    if (/farmer.?category|farmer.?type|αñòαñ┐αñ╕αñ╛αñ¿.?αñ╢αÑìαñ░αÑçαñúαÑÇ|αñ╢αÑçαññαñòαñ░αÑÇ.?αñ¬αÑìαñ░αñòαñ╛αñ░/.test(label)) return 'farmerCategory';
    if (/ifsc|αñåαñ»αñÅαñ½αñÅαñ╕αñ╕αÑÇ/.test(label)) return 'ifsc';
    if (/bank.?name|name.?of.?bank|αñ¼αÑêαñéαñò αñòαñ╛ αñ¿αñ╛αñ«|αñ¼αñüαñòαÑçαñÜαÑç αñ¿αñ╛αñ╡/.test(label)) return 'bankName';
    if (/bank.?account|account.?number|αñ¼αÑêαñéαñò.?αñûαñ╛αññαñ╛|αñûαñ╛αññαÑç αñòαÑìαñ░αñ«αñ╛αñéαñò/.test(label)) return 'bankAccount';
    if (/full.?name|applicant.?name|name.?of.?applicant|farmer.?name|name.?of.?farmer|beneficiary.?name|(^|\\s)name($|\\s)|\\bαñ¿αñ╛αñ«\\b|\\bαñ¿αñ╛αñ╡\\b/.test(label)) return 'full';
    if (/age|years.?old|αñ╡αñ»/.test(label)) return 'age';
    if (/pin.?code|postal.?code|zip.?code|αñ¬αñ┐αñ¿.?αñòαÑïαñí/.test(label)) return 'pinCode';
    if (/district|\\bαñ£αñ┐αñ▓αñ╛\\b|\\bαñ£αñ┐αñ▓αÑìαñ╣αñ╛\\b/.test(label)) return 'district';
    if (/taluka|tehsil|block|αññαñ╛αñ▓αÑüαñòαñ╛|αññαñ╣αñ╕αÑÇαñ▓/.test(label)) return 'taluka';
    if (/village|\\bαñùαñ╛αñ╡\\b|\\bαñùαñ╛αñéαñ╡\\b/.test(label)) return 'village';
    if (/(^|[^a-z])state([^a-z]|$)|αñ░αñ╛αñ£αÑìαñ»/.test(label)) return 'state';
    if (/survey|gat.?no|khasra|khata|αñùαñƒ|αñ╕αñ░αÑìαñ╡αÑìαñ╣αÑç/.test(label)) return 'survey';
    if (/season|αñ╣αñéαñùαñ╛αñ«|αñ«αÑîαñ╕αñ«/.test(label)) return 'season';
    if (/crop|\\bαñ½αñ╕αñ▓\\b|\\bαñ¬αÑÇαñò\\b/.test(label)) return 'crop';
    if (/irrigat|water.?source|\\bαñ╕αñ┐αñéαñÜαñ╛αñê\\b|\\bαñ╕αñ┐αñéαñÜαñ¿\\b|αñ¼αÑïαñ░αñ╡αÑçαñ▓/.test(label)) return 'irrigation';
    if (/ownership|owner|tenant|αñ«αñ╛αñ▓αñòαÑÇ|αñ╕αÑìαñ╡αñ╛αñ«αñ┐αññαÑìαñ╡/.test(label)) return 'ownership';
    if (/land|area|acre|hectare|\\bαñ¡αÑéαñ«αñ┐\\b|\\bαñ£αñ«αÑÇαñ¿\\b|\\bαñòαÑìαñ╖αÑçαññαÑìαñ░\\b|\\bαñòαÑìαñ╖αÑçαññαÑìαñ░αñ½αñ│\\b/.test(label)) return 'land';
    if (/gender|sex|αñ▓αñ┐αñéαñù/.test(label)) return 'gender';
    if (/caste|social.?category|αñ£αñ╛αññ|αñ¬αÑìαñ░αñ╡αñ░αÑìαñù/.test(label)) return 'caste';
    if (/income|αñëαññαÑìαñ¬αñ¿αÑìαñ¿|αñåαñ»/.test(label)) return 'income';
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
      /^(--\\s*)?(select|choose|please select)(\\s+.*)?$|^(state|district|country|organization type|αñ░αñ╛αñ£αÑìαñ»|αñ£αñ┐αñ▓αñ╛|αñ£αñ┐αñ▓αÑìαñ╣αñ╛|αñªαÑçαñ╢)\\s*\\*?$|^(αñÜαÑüαñ¿αÑçαñé|αñ¿αñ┐αñ╡αñíαñ╛)/.test(currentOptionText)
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
