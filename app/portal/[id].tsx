import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

import type { FarmerProfile } from "@/constants/app-data";
import {
  localizePortalName,
  localizeSchemeName,
  localizeUiText,
} from "@/constants/localization";
import { ActionButton, colors, Icon, Pill, SectionCard } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";

const ALLOWED_EXTRA_HOSTS = [
  "gov.in",
  "nic.in",
  "mahait.org",
  "jansamarth.in",
  "maandhan.in",
  "jaivikkheti.in",
  "esamridhi.in",
  "smart-mh.org",
  "mahadiscom.in",
];

const isAllowedHost = (host: string, officialHost: string) => {
  const h = host.toLowerCase();
  if (h === officialHost.toLowerCase()) return true;
  return ALLOWED_EXTRA_HOSTS.some((d) => h === d || h.endsWith(`.${d}`));
};

const canStayInApp = (candidate: string, officialUrl: string) => {
  try {
    const url = new URL(candidate);
    const official = new URL(officialUrl);
    if (url.protocol !== "https:") return false;
    return isAllowedHost(url.hostname, official.hostname);
  } catch {
    return false;
  }
};

const makeAutofillScript = (profile: FarmerProfile, mappedValues: Record<string, string>) => `(() => {
  const profile = ${JSON.stringify(profile)};
  const mappedValues = ${JSON.stringify(mappedValues)};
  const nameParts = String(profile.fullName || '').trim().split(/\\s+/);
  const values = {
    first: nameParts[0] || '',
    last: nameParts.slice(1).join(' '),
    full: profile.fullName || '',
    mobile: profile.mobileNumber || '',
    aadhaar: profile.aadhaarNumber || '',
    farmerId: profile.farmerId || '',
    bankAccount: profile.bankAccountNumber || '',
    ifsc: profile.ifscCode || '',
    bankName: mappedValues['financial.bank_name'] || profile.bankName || '',
    district: profile.district || '',
    state: profile.state || '',
    taluka: mappedValues['address.taluka'] || '',
    village: mappedValues['address.village'] || '',
    survey: mappedValues['land.survey_number'] || '',
    crop: profile.crops.join(' + '),
    season: mappedValues['agriculture.primary_season'] || '',
    irrigation: profile.irrigation || '',
    land: profile.landBand || '',
    gender: mappedValues['personal.gender'] || '',
    age: mappedValues['personal.age'] || '',
    caste: mappedValues['personal.caste_category'] || '',
    income: mappedValues['personal.annual_income_inr'] || ''
  };
  const normalize = (value) => String(value || '').toLowerCase().normalize('NFKC').replace(/[–—]/g, '-').replace(/\\s+/g, ' ').trim();
  const getLabel = (el) => {
    const labels = el.labels ? Array.from(el.labels).map((label) => label.innerText || label.textContent || '') : [];
    const described = el.getAttribute('aria-label') || '';
    const placeholder = el.getAttribute('placeholder') || '';
    const parentText = el.parentElement ? (el.parentElement.innerText || el.parentElement.textContent || '').trim() : '';
    const nearbyLabel = parentText.length <= 80 ? parentText : '';
    return normalize([el.name, el.id, el.getAttribute('autocomplete'), described, placeholder, ...labels, nearbyLabel].join(' '));
  };
  const kindFor = (label) => {
    if (/otp|one.?time.?password|captcha|verification.?code|सत्यापन.?कोड/.test(label)) return null;
    if (/first.?name|given.?name|\\bप्रथम नाम\\b|\\bपहला नाम\\b|\\bपहिले नाव\\b/.test(label)) return 'first';
    if (/last.?name|surname|family.?name|\\bउपनाम\\b|\\bआडनाव\\b/.test(label)) return 'last';
    if (/mobile|phone|contact.?number|मोबाइल|मोबाईल|फोन/.test(label)) return 'mobile';
    if (/aadhaar|aadhar|uid.?number|आधार/.test(label)) return 'aadhaar';
    if (/farmer.?id|farmer.?registry|किसान.?आईडी/.test(label)) return 'farmerId';
    if (/ifsc|आयएफएससी/.test(label)) return 'ifsc';
    if (/bank.?name|name.?of.?bank|बैंक का नाम|बँकेचे नाव/.test(label)) return 'bankName';
    if (/bank.?account|account.?number|बैंक.?खाता|खाते क्रमांक/.test(label)) return 'bankAccount';
    if (/full.?name|applicant.?name|name.?of.?applicant|farmer.?name|name.?of.?farmer|(^|\\s)name($|\\s)|\\bनाम\\b|\\bनाव\\b/.test(label)) return 'full';
    if (/district|\\bजिला\\b|\\bजिल्हा\\b/.test(label)) return 'district';
    if (/taluka|tehsil|block|तालुका|तहसील/.test(label)) return 'taluka';
    if (/village|\\bगाव\\b|\\bगांव\\b/.test(label)) return 'village';
    if (/(^|[^a-z])state([^a-z]|$)|राज्य/.test(label)) return 'state';
    if (/survey|gat.?no|khasra|khata|गट|सर्व्हे/.test(label)) return 'survey';
    if (/season|हंगाम|मौसम/.test(label)) return 'season';
    if (/crop|\\bफसल\\b|\\bपीक\\b/.test(label)) return 'crop';
    if (/irrigat|water.?source|\\bसिंचाई\\b|\\bसिंचन\\b|बोरवेल/.test(label)) return 'irrigation';
    if (/land|area|acre|hectare|\\bभूमि\\b|\\bजमीन\\b|\\bक्षेत्र\\b|\\bक्षेत्रफळ\\b/.test(label)) return 'land';
    if (/gender|sex|लिंग/.test(label)) return 'gender';
    if (/caste|category|जात|प्रवर्ग/.test(label)) return 'caste';
    if (/income|उत्पन्न|आय/.test(label)) return 'income';
    return null;
  };
  let filled = 0;
  const formDocuments = [document];
  for (const frame of Array.from(document.querySelectorAll('iframe'))) {
    try { if (frame.contentDocument) formDocuments.push(frame.contentDocument); } catch (_) {}
  }
  for (const formDocument of formDocuments) for (const el of Array.from(formDocument.querySelectorAll('input, textarea, select'))) {
    if (el.disabled || el.readOnly || el.type === 'hidden' || el.type === 'password' || el.type === 'file' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'submit' || el.type === 'button') continue;
    const currentOptionText = el.tagName === 'SELECT' ? normalize(el.options[el.selectedIndex]?.text) : '';
    const selectIsPlaceholder = el.tagName === 'SELECT' && (!String(el.value || '').trim() || /^(--\\s*)?(select|choose|please select)|^(चुनें|निवडा)/.test(currentOptionText));
    if (String(el.value || '').trim() && !selectIsPlaceholder) continue;
    const fieldLabel = getLabel(el);
    const kind = kindFor(fieldLabel);
    if (!kind || !String(values[kind] || '').trim()) continue;
    if (el.tagName === 'SELECT') {
      const wanted = kind === 'crop' ? profile.crops : [values[kind]];
      const option = Array.from(el.options).find((item) => item.value && wanted.some((value) => normalize(item.text) === normalize(value) || normalize(item.value) === normalize(value)));
      if (!option) continue;
      el.value = option.value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      filled++;
      continue;
    }
    const setter = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value')?.set;
    if (setter) setter.call(el, values[kind]); else el.value = values[kind];
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    filled++;
  }
  const result = { type: 'autofill', count: filled, host: location.hostname };
  if (window.ReactNativeWebView?.postMessage) window.ReactNativeWebView.postMessage(JSON.stringify(result));
  else if (window.parent !== window) window.parent.postMessage({ type: 'FARMASSIST_FILL_RESULT', result }, '*');
})()`;

const makeFrameBridge = (
  officialUrl: string,
  profile: FarmerProfile,
  mappedValues: Record<string, string>,
) => `(() => {
  const officialHost = ${JSON.stringify(new URL(officialUrl).hostname.toLowerCase())};
  const extraHosts = ${JSON.stringify(ALLOWED_EXTRA_HOSTS)};
  const hostOk = (h) => {
    const low = String(h || '').toLowerCase();
    return low === officialHost || extraHosts.some((d) => low === d || low.endsWith('.' + d));
  };
  if (location.protocol !== 'https:' || !hostOk(location.hostname)) return;
  if (window === window.top) window.addEventListener('message', (event) => {
    const originHost = (() => { try { return new URL(event.origin).hostname.toLowerCase(); } catch (_) { return ''; } })();
    if (hostOk(originHost) && event.data?.type === 'FARMASSIST_FILL_RESULT') window.ReactNativeWebView?.postMessage(JSON.stringify(event.data.result));
  });
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'FARMASSIST_FILL_SAVED_DETAILS') {
      ${makeAutofillScript(profile, mappedValues)};
    }
  });
})(); true;`;

const PortalWebView = WebView as ComponentType<any>;

export default function OfficialPortalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { activeFarmerId, farmerProfile, rankedSchemes, refreshAll, language } = useApp();
  const ui = (text: string) => localizeUiText(text, language);
  const webView = useRef<any>(null);
  const filledCount = useRef(0);

  const [viewMode, setViewMode] = useState<"guided" | "live">("guided");
  const [loading, setLoading] = useState(true);
  const [webError, setWebError] = useState<string | null>(null);
  const [status, setStatus] = useState(
    ui("Tap 'Autofill All Blank Approved Fields' below to populate the form cleanly. OTP & CAPTCHA stay manual."),
  );

  const scheme = useMemo(
    () =>
      rankedSchemes.find(
        (s) => s.slug === id || s.schemeCode.toLowerCase() === String(id).toLowerCase(),
      ) ?? rankedSchemes[0],
    [id, rankedSchemes],
  );

  const officialUrl = scheme?.primaryPortalUrl || "https://mahadbt.maharashtra.gov.in/";
  const [portalUrl, setPortalUrl] = useState(officialUrl);

  const bundleQuery = trpc.autofill.getBundle.useQuery(
    { farmerId: activeFarmerId, schemeIdOrSlug: scheme?.slug || "pm-kisan" },
    { enabled: Boolean(scheme) },
  );
  const saveDraftMut = trpc.autofill.saveDraft.useMutation();

  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [otpInput, setOtpInput] = useState("");
  const [captchaInput, setCaptchaInput] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [savedAppStatus, setSavedAppStatus] = useState<string | null>(null);

  // Reset form state smoothly when navigating between schemes
  useEffect(() => {
    setFormValues({});
    setOtpInput("");
    setCaptchaInput("");
    setReferenceNo("");
    setSavedAppStatus(null);
    setPortalUrl(officialUrl);
    setWebError(null);
    setStatus(
      ui("Tap 'Autofill All Blank Approved Fields' below to populate the form cleanly. OTP & CAPTCHA stay manual."),
    );
  }, [scheme?.slug, officialUrl, language]);

  const canonicalLookup = useMemo(() => {
    const out: Record<string, string> = {};
    const fields = bundleQuery.data?.canonicalFields;
    if (fields) {
      for (const [k, v] of Object.entries(fields)) {
        if (v.value) out[k] = v.value;
      }
    }
    return out;
  }, [bundleQuery.data?.canonicalFields]);

  const runGuidedAutofill = async () => {
    const mappings = bundleQuery.data?.mappedFields ?? [];
    const nextValues: Record<string, string> = { ...formValues };
    let newlyFilled = 0;
    const confirmed: string[] = [];

    for (const m of mappings) {
      if (m.approved && m.valueToFill) {
        if (!String(nextValues[m.fieldKey] || "").trim()) {
          nextValues[m.fieldKey] = m.valueToFill;
          newlyFilled++;
        }
        confirmed.push(m.fieldKey);
      }
    }

    setFormValues(nextValues);
    const totalFilled = confirmed.filter((k) => Boolean(nextValues[k])).length;
    setStatus(
      newlyFilled > 0
        ? ui("Autofilled {filled} blank fields ({total}/{all} ready). Review values below.")
            .replace("{filled}", String(newlyFilled))
            .replace("{total}", String(totalFilled))
            .replace("{all}", String(mappings.length))
        : ui("All {total} approved fields are already filled cleanly.")
            .replace("{total}", String(totalFilled)),
    );

    if (scheme) {
      try {
        await saveDraftMut.mutateAsync({
          farmerId: activeFarmerId,
          schemeId: scheme.schemeId,
          confirmedFieldKeys: confirmed,
          status: "autofilled",
        });
        setSavedAppStatus("autofilled");
        await refreshAll();
      } catch {
        // Keep local form filled even if draft sync fails momentarily
      }
    }
  };

  const handleMarkSubmitted = async () => {
    if (!scheme) return;
    const confirmed = (bundleQuery.data?.mappedFields ?? [])
      .filter((m) => Boolean(formValues[m.fieldKey]))
      .map((m) => m.fieldKey);
    const ref =
      referenceNo.trim() ||
      `REF-${scheme.schemeCode.slice(0, 6)}-${String(Date.now()).slice(-5)}`;
    try {
      await saveDraftMut.mutateAsync({
        farmerId: activeFarmerId,
        schemeId: scheme.schemeId,
        confirmedFieldKeys: confirmed,
        status: "submitted",
        referenceNumber: ref,
      });
      setReferenceNo(ref);
      setSavedAppStatus("submitted");
      setStatus(ui("Application record saved ({reference}). View status in Database / Autofill.")
        .replace("{reference}", ref));
      await refreshAll();
    } catch {
      setStatus(ui("Could not save submission status right now."));
    }
  };

  const clearGuidedForm = () => {
    setFormValues({});
    setSavedAppStatus(null);
    setStatus(ui("Cleared autofilled fields. Tap Autofill again anytime."));
  };

  const autofillNativeWebView = () => {
    filledCount.current = 0;
    setStatus(ui("Scanning live official portal for blank matching fields…"));
    webView.current?.injectJavaScript(`
      ${makeAutofillScript(farmerProfile, canonicalLookup)};
      Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
        try { frame.contentWindow?.postMessage({ type: 'FARMASSIST_FILL_SAVED_DETAILS' }, '*'); } catch (_) {}
      });
      true;
    `);
    setTimeout(() => {
      if (!filledCount.current) {
        setStatus(
          ui("No blank text inputs visible yet on this portal page (portal may require login/captcha first). Switch to 'Guided Form' tab above for smooth full-form autofill!"),
        );
      }
    }, 1500);
  };

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { type?: string; count?: number };
      if (message.type === "autofill" && message.count) {
        filledCount.current += message.count;
        setStatus(
          ui("{count} blank fields filled on live portal. Review every value before submitting.")
            .replace("{count}", String(filledCount.current)),
        );
      }
    } catch {
      setStatus(ui("Please review the form before continuing."));
    }
  };

  const schemeName =
    language === "हिंदी"
      ? scheme?.schemeNameHi || scheme?.schemeNameEn
      : language === "मराठी"
        ? scheme?.schemeNameMr || scheme?.schemeNameEn
        : scheme?.schemeNameEn;
  const displayName = schemeName
    ? localizeSchemeName(schemeName, language)
    : undefined;

  const mappings = bundleQuery.data?.mappedFields ?? [];
  const filledCountUi = mappings.filter((m) => Boolean(formValues[m.fieldKey]?.trim())).length;

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <View style={styles.page}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ui("Go back")}
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Icon name="arrow-back" size={21} color={colors.ink} />
          </Pressable>
          <View style={styles.heading}>
            <Text numberOfLines={1} style={styles.title}>
              {displayName || ui("Scheme Application Form")}
            </Text>
            <Text numberOfLines={1} style={styles.host}>
              {bundleQuery.data?.portal?.portalName
                ? localizePortalName(bundleQuery.data.portal.portalName, language)
                : new URL(portalUrl).hostname}
            </Text>
          </View>
          <Pressable
            onPress={() => void Linking.openURL(officialUrl)}
            style={styles.extButton}
            accessibilityLabel={ui("Open official portal in browser")}
          >
            <Icon name="open-in-new" size={18} color={colors.leaf} />
          </Pressable>
        </View>

        <View style={styles.modeRow}>
          <Pressable
            onPress={() => setViewMode("guided")}
            style={[styles.modeTab, viewMode === "guided" && styles.modeTabActive]}
          >
            <Icon
              name="auto-awesome"
              size={16}
              color={viewMode === "guided" ? "#FFFFFF" : colors.ink}
            />
            <Text style={[styles.modeText, viewMode === "guided" && styles.modeTextActive]}>
              {ui("Guided Autofill Form ({count})").replace("{count}", String(mappings.length))}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setViewMode("live")}
            style={[styles.modeTab, viewMode === "live" && styles.modeTabActive]}
          >
            <Icon
              name="language"
              size={16}
              color={viewMode === "live" ? "#FFFFFF" : colors.ink}
            />
            <Text style={[styles.modeText, viewMode === "live" && styles.modeTextActive]}>
              {ui("Official Portal")}
            </Text>
          </Pressable>
        </View>

        <View style={styles.notice}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={styles.noticeTitle}>
              {savedAppStatus === "submitted"
                ? `${ui("Submitted ·")} ${referenceNo}`
                : savedAppStatus === "autofilled"
                  ? `${ui("Draft Saved ·")} ${filledCountUi}/${mappings.length} ${ui("filled")}`
                  : ui("Saved profile autofill · review before submit")}
            </Text>
            {filledCountUi > 0 ? (
              <Pill tone="green">
                {filledCountUi}/{mappings.length} {ui("filled")}
              </Pill>
            ) : null}
          </View>
          <Text style={styles.noticeBody}>{status}</Text>
          <Text style={styles.privacy}>
            {ui("Only blank approved fields are filled. OTP, CAPTCHA, and Final Submit stay manual.")}
          </Text>
        </View>

        {viewMode === "guided" ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 15, gap: 12, paddingBottom: 32 }}>
            <SectionCard style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    title={
                      filledCountUi === 0
                        ? ui("Autofill All Blank Approved Fields")
                        : ui("Fill Remaining Blank Fields")
                    }
                    icon="auto-awesome"
                    onPress={() => void runGuidedAutofill()}
                  />
                </View>
                <ActionButton title={ui("Clear")} secondary compact onPress={clearGuidedForm} />
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>
                {ui("Tailored application fields for {code}. Edit any value directly before saving or submitting on {host}.")
                  .replace("{code}", scheme?.schemeCode ?? "")
                  .replace("{host}", new URL(officialUrl).hostname)}
              </Text>
            </SectionCard>

            <SectionCard style={{ gap: 11 }}>
              <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "900" }}>
                {ui("Application Form Fields")}
              </Text>

              {bundleQuery.isLoading ? (
                <ActivityIndicator color={colors.leaf} />
              ) : (
                mappings.map((field) => {
                  const val = formValues[field.fieldKey] ?? "";
                  const isFilled = Boolean(val.trim());
                  return (
                    <View key={field.fieldKey} style={{ gap: 4 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <Text style={{ color: colors.ink, fontSize: 12, fontWeight: "800", flex: 1 }}>
                          {field.governmentFieldLabel} {field.isRequired ? "*" : ""}
                        </Text>
                        <Pill tone={isFilled ? "green" : field.valueToFill ? "yellow" : "terracotta"}>
                          {isFilled
                            ? ui("Autofilled")
                            : field.valueToFill
                              ? `${Math.round(field.confidence * 100)}% ${ui("ready")}`
                              : ui("Needs profile")}
                        </Pill>
                      </View>
                      <TextInput
                        value={val}
                        onChangeText={(next) =>
                          setFormValues((prev) => ({ ...prev, [field.fieldKey]: next }))
                        }
                        placeholder={
                          field.valueToFill
                            ? ui("Tap Autofill ({value})").replace(
                                "{value}",
                                field.isSensitive ? field.maskedPreview : field.valueToFill,
                              )
                            : ui("Enter manually")
                        }
                        placeholderTextColor={colors.muted}
                        style={[styles.webInput, isFilled ? styles.webInputFilled : null]}
                      />
                    </View>
                  );
                })
              )}

              <View style={styles.guardBox}>
                <Text style={{ color: colors.terracotta, fontSize: 11, fontWeight: "900" }}>
                  {ui("Safety Guard: Manual-Only Fields (Never Autofilled)")}
                </Text>
                <TextInput
                  value={otpInput}
                  onChangeText={setOtpInput}
                  placeholder={ui("Mobile / Aadhaar OTP (manual entry only)")}
                  placeholderTextColor={colors.muted}
                  keyboardType="number-pad"
                  style={styles.webInput}
                />
                <TextInput
                  value={captchaInput}
                  onChangeText={setCaptchaInput}
                  placeholder={ui("CAPTCHA Verification Code (manual entry only)")}
                  placeholderTextColor={colors.muted}
                  style={styles.webInput}
                />
              </View>

              <View style={{ gap: 8, marginTop: 4 }}>
                <TextInput
                  value={referenceNo}
                  onChangeText={setReferenceNo}
                  placeholder={ui("Official Portal Acknowledgement / Reference ID (optional)")}
                  placeholderTextColor={colors.muted}
                  style={styles.webInput}
                />
                <ActionButton
                  title={ui("Save & Mark Submitted in Supabase")}
                  icon="check-circle"
                  secondary
                  onPress={() => void handleMarkSubmitted()}
                />
                <ActionButton
                  title={`${ui("Launch")} ${new URL(officialUrl).hostname}`}
                  icon="open-in-new"
                  onPress={() => {
                    if (Platform.OS === "web") {
                      void Linking.openURL(officialUrl);
                    } else {
                      setViewMode("live");
                    }
                  }}
                />
              </View>
            </SectionCard>
          </ScrollView>
        ) : Platform.OS === "web" ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 15, gap: 12 }}>
            <SectionCard style={{ gap: 10 }}>
              <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "900" }}>
                {ui("Official Portal Browser Tab")}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
                {ui("Most Indian government portals block embedding inside browser iframes (X-Frame-Options). Open {host} in a new tab and copy values from Guided Autofill Form.")
                  .replace("{host}", new URL(officialUrl).hostname)}
              </Text>
              <ActionButton
                title={`${ui("Launch")} ${new URL(officialUrl).hostname}`}
                icon="open-in-new"
                onPress={() => void Linking.openURL(officialUrl)}
              />
            </SectionCard>
          </ScrollView>
        ) : (
          <>
            <View style={styles.webArea}>
              {webError ? (
                <View style={styles.loader}>
                  <Icon name="wifi-off" size={32} color={colors.terracotta} />
                  <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "800" }}>
                    {ui("Portal did not load inside WebView")}
                  </Text>
                  <Text style={styles.loaderText}>{webError}</Text>
                  <ActionButton
                    title={ui("Use Guided Autofill Form")}
                    icon="auto-awesome"
                    onPress={() => setViewMode("guided")}
                  />
                  <ActionButton
                    title={ui("Open in Chrome Browser")}
                    secondary
                    onPress={() => void Linking.openURL(officialUrl)}
                  />
                </View>
              ) : (
                <PortalWebView
                  ref={webView}
                  source={{ uri: portalUrl }}
                  onLoadEnd={() => setLoading(false)}
                  onError={(e: { nativeEvent?: { description?: string } }) => {
                    setLoading(false);
                    setWebError(ui(e?.nativeEvent?.description || "Government server timeout or SSL block."));
                  }}
                  onMessage={onMessage}
                  onShouldStartLoadWithRequest={(request: { url: string }) =>
                    canStayInApp(request.url, officialUrl)
                  }
                  injectedJavaScriptBeforeContentLoaded={makeFrameBridge(
                    officialUrl,
                    farmerProfile,
                    canonicalLookup,
                  )}
                  injectedJavaScript={makeFrameBridge(officialUrl, farmerProfile, canonicalLookup)}
                  injectedJavaScriptForMainFrameOnly={false}
                  javaScriptEnabled
                  domStorageEnabled
                  sharedCookiesEnabled
                  setSupportMultipleWindows
                  onOpenWindow={(event: { nativeEvent: { targetUrl: string } }) => {
                    const targetUrl = event.nativeEvent.targetUrl;
                    if (canStayInApp(targetUrl, officialUrl)) {
                      setLoading(true);
                      setPortalUrl(targetUrl);
                    }
                  }}
                  startInLoadingState
                  renderLoading={() => (
                    <View style={styles.loader}>
                      <ActivityIndicator color={colors.leaf} />
                      <Text style={styles.loaderText}>{ui("Loading official portal…")}</Text>
                    </View>
                  )}
                  style={styles.webView}
                />
              )}
              {loading && !webError ? (
                <View pointerEvents="none" style={styles.loadingOverlay}>
                  <ActivityIndicator color={colors.leaf} />
                </View>
              ) : null}
            </View>
            <Pressable accessibilityRole="button" onPress={autofillNativeWebView} style={styles.fillButton}>
              <Icon name="auto-awesome" size={19} color="#FFFFFF" />
              <Text style={styles.fillText}>{ui("Fill saved details on page")}</Text>
            </Pressable>
          </>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FFFDF7" },
  header: {
    minHeight: 56,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.surface,
  },
  extButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
  },
  heading: { flex: 1 },
  title: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  host: { color: colors.muted, fontSize: 10, marginTop: 2 },
  modeRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  modeTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 8,
  },
  modeTabActive: {
    backgroundColor: colors.leaf,
    borderColor: colors.leaf,
  },
  modeText: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  modeTextActive: { color: "#FFFFFF" },
  notice: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    backgroundColor: colors.mist,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 3,
  },
  noticeTitle: { color: colors.leaf, fontSize: 11, fontWeight: "900" },
  noticeBody: { color: colors.ink, fontSize: 11, lineHeight: 15 },
  privacy: { color: colors.muted, fontSize: 10, lineHeight: 13 },
  webArea: { flex: 1, overflow: "hidden" },
  webView: { flex: 1, backgroundColor: "#FFFFFF" },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 24,
  },
  loaderText: { color: colors.muted, fontSize: 12, textAlign: "center" },
  fillButton: {
    marginHorizontal: 15,
    marginVertical: 11,
    paddingVertical: 13,
    borderRadius: 15,
    backgroundColor: colors.leaf,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  fillText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  webInput: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontSize: 13,
  },
  webInputFilled: { borderColor: colors.leaf, backgroundColor: colors.mist },
  guardBox: {
    backgroundColor: "#FBEAE4",
    borderRadius: 12,
    padding: 11,
    gap: 7,
    marginTop: 6,
  },
});
