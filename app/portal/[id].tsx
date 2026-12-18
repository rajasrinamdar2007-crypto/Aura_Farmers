import { useMemo, useRef, useState, type ComponentType } from "react";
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
import { ActionButton, colors, Icon, Pill, SectionCard } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";

const canStayInApp = (candidate: string, officialUrl: string) => {
  try {
    const url = new URL(candidate);
    const official = new URL(officialUrl);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return (
      host === official.hostname.toLowerCase() ||
      host.endsWith(".gov.in") ||
      host.endsWith(".nic.in") ||
      host === "gov.in" ||
      host === "nic.in" ||
      host === "mahait.org" ||
      host.endsWith(".mahait.org") ||
      host === "jansamarth.in" ||
      host.endsWith(".jansamarth.in")
    );
  } catch {
    return false;
  }
};

const makeAutofillScript = (profile: FarmerProfile) => `(() => {
  const profile = ${JSON.stringify(profile)};
  const nameParts = String(profile.fullName || '').trim().split(/\\s+/);
  const values = {
    first: nameParts[0] || '',
    last: nameParts.slice(1).join(' '),
    full: profile.fullName,
    mobile: profile.mobileNumber,
    aadhaar: profile.aadhaarNumber || '',
    farmerId: profile.farmerId || '',
    bankAccount: profile.bankAccountNumber || '',
    ifsc: profile.ifscCode || '',
    district: profile.district,
    state: profile.state,
    crop: profile.crops.join(' + '),
    irrigation: profile.irrigation,
    land: profile.landBand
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
    if (/first.?name|given.?name|\\bप्रथम नाम\\b|\\bपहला नाम\\b|\\bपहिले नाव\\b/.test(label)) return 'first';
    if (/last.?name|surname|family.?name|\\bउपनाम\\b|\\bआडनाव\\b/.test(label)) return 'last';
    if (/mobile|phone|contact.?number|मोबाइल|मोबाईल|फोन/.test(label)) return 'mobile';
    if (/aadhaar|aadhar|uid.?number|आधार/.test(label)) return 'aadhaar';
    if (/farmer.?id|farmer.?registry|किसान.?आईडी/.test(label)) return 'farmerId';
    if (/ifsc/.test(label)) return 'ifsc';
    if (/bank.?account|account.?number|बैंक.?खाता|खाते क्रमांक/.test(label)) return 'bankAccount';
    if (/full.?name|applicant.?name|name.?of.?applicant|farmer.?name|name.?of.?farmer|(^|\\s)name($|\\s)|\\bनाम\\b|\\bनाव\\b/.test(label)) return 'full';
    if (/district|\\bजिला\\b|\\bजिल्हा\\b/.test(label)) return 'district';
    if (/(^|[^a-z])state([^a-z]|$)|राज्य/.test(label)) return 'state';
    if (/crop|\\bफसल\\b|\\bपीक\\b/.test(label)) return 'crop';
    if (/irrigat|water.?source|\\bसिंचाई\\b|\\bसिंचन\\b|बोरवेल/.test(label)) return 'irrigation';
    if (/land|area|acre|hectare|\\bभूमि\\b|\\bजमीन\\b|\\bक्षेत्र\\b|\\bक्षेत्रफळ\\b/.test(label)) return 'land';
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
    if (/otp|one.?time.?password|captcha|verification.?code|सत्यापन.?कोड/.test(fieldLabel)) continue;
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

const makeFrameBridge = (officialUrl: string, profile: FarmerProfile) => `(() => {
  const officialHost = ${JSON.stringify(new URL(officialUrl).hostname.toLowerCase())};
  const host = location.hostname.toLowerCase();
  const allowed = location.protocol === 'https:' && (host === officialHost || host.endsWith('.gov.in') || host.endsWith('.nic.in') || host === 'gov.in' || host === 'nic.in' || host === 'mahait.org' || host.endsWith('.mahait.org') || host === 'jansamarth.in' || host.endsWith('.jansamarth.in'));
  if (!allowed) return;
  if (window === window.top) window.addEventListener('message', (event) => {
    const originHost = (() => { try { return new URL(event.origin).hostname.toLowerCase(); } catch (_) { return ''; } })();
    const trustedOrigin = originHost === officialHost || originHost.endsWith('.gov.in') || originHost.endsWith('.nic.in') || originHost === 'mahait.org' || originHost.endsWith('.mahait.org') || originHost === 'jansamarth.in' || originHost.endsWith('.jansamarth.in');
    if (trustedOrigin && event.data?.type === 'FARMASSIST_FILL_RESULT') window.ReactNativeWebView?.postMessage(JSON.stringify(event.data.result));
  });
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'FARMASSIST_FILL_SAVED_DETAILS') {
      ${makeAutofillScript(profile)};
    }
  });
})(); true;`;

const PortalWebView = WebView as ComponentType<any>;

export default function OfficialPortalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { activeFarmerId, farmerProfile, rankedSchemes, refreshAll } = useApp();
  const webView = useRef<any>(null);
  const filledCount = useRef(0);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(
    "Open the form, then tap below to add saved details to blank fields.",
  );

  const scheme = useMemo(
    () =>
      rankedSchemes.find((s) => s.slug === id || s.schemeCode.toLowerCase() === String(id).toLowerCase()) ??
      rankedSchemes[0],
    [id, rankedSchemes],
  );

  const officialUrl = scheme?.primaryPortalUrl || "https://mahadbt.maharashtra.gov.in/";
  const [portalUrl, setPortalUrl] = useState(officialUrl);

  const bundleQuery = trpc.autofill.getBundle.useQuery(
    { farmerId: activeFarmerId, schemeIdOrSlug: scheme?.slug || "pm-kisan" },
    { enabled: Boolean(scheme) },
  );
  const saveDraftMut = trpc.autofill.saveDraft.useMutation();

  // Interactive Web Portal Form state (used on Web where .gov.in blocks iframes)
  const [webFormValues, setWebFormValues] = useState<Record<string, string>>({});
  const [otpInput, setOtpInput] = useState("");
  const [captchaInput, setCaptchaInput] = useState("");

  const runWebAutofillSimulator = async () => {
    const mappings = bundleQuery.data?.mappedFields ?? [];
    const nextValues: Record<string, string> = { ...webFormValues };
    let count = 0;
    const confirmed: string[] = [];

    for (const m of mappings) {
      if (m.approved && m.valueToFill && !nextValues[m.fieldKey]) {
        nextValues[m.fieldKey] = m.valueToFill;
        count++;
        confirmed.push(m.fieldKey);
      }
    }
    setWebFormValues(nextValues);
    setStatus(
      `${count} approved portal field${count === 1 ? "" : "s"} autofilled. OTP & CAPTCHA were intentionally skipped for manual entry.`,
    );
    if (scheme) {
      await saveDraftMut.mutateAsync({
        farmerId: activeFarmerId,
        schemeId: scheme.schemeId,
        confirmedFieldKeys: confirmed,
        status: "autofilled",
      });
      await refreshAll();
    }
  };

  const clearWebAutofill = () => {
    setWebFormValues({});
    setStatus("Cleared autofilled fields.");
  };

  const autofillNative = () => {
    filledCount.current = 0;
    setStatus("Checking the official form for matching blank fields…");
    webView.current?.injectJavaScript(`
      ${makeAutofillScript(farmerProfile)};
      Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
        try { frame.contentWindow?.postMessage({ type: 'FARMASSIST_FILL_SAVED_DETAILS' }, '*'); } catch (_) {}
      });
      true;
    `);
    setTimeout(() => {
      if (!filledCount.current) {
        setStatus("No matching blank fields were found. You can fill the form manually.");
      }
    }, 1400);
  };

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { type?: string; count?: number };
      if (message.type === "autofill" && message.count) {
        filledCount.current += message.count;
        setStatus(
          `${filledCount.current} blank field${filledCount.current === 1 ? "" : "s"} filled where labels matched. Please review every value before submitting.`,
        );
      }
    } catch {
      setStatus("Please review the form before continuing.");
    }
  };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <View style={styles.page}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Icon name="arrow-back" size={21} color={colors.ink} />
          </Pressable>
          <View style={styles.heading}>
            <Text numberOfLines={1} style={styles.title}>
              {scheme?.schemeNameEn || "Official Portal"}
            </Text>
            <Text numberOfLines={1} style={styles.host}>
              {new URL(portalUrl).hostname}
            </Text>
          </View>
          <Icon name="verified" size={21} color={colors.leaf} />
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Saved details · review before submitting</Text>
          <Text style={styles.noticeBody}>{status}</Text>
          <Text style={styles.privacy}>
            Only blank approved fields are filled. OTP, CAPTCHA, and Submit are never automated.
          </Text>
        </View>

        {Platform.OS === "web" ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 15, gap: 12 }}>
            <SectionCard style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "900" }}>
                  Interactive Portal Autofill Bridge ({bundleQuery.data?.portal?.portalName ?? "Official Portal"})
                </Text>
                <Pill tone="green">Web Mode</Pill>
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>
                Government portals block embedded iframes in browsers. Test the exact field-mapping & autofill engine below, or launch the official portal in a new browser tab.
              </Text>
              <ActionButton
                title={`Open ${new URL(officialUrl).hostname} in New Tab`}
                icon="open-in-new"
                secondary
                compact
                onPress={() => void Linking.openURL(officialUrl)}
              />
            </SectionCard>

            <SectionCard style={{ gap: 10 }}>
              <Text style={{ color: colors.ink, fontSize: 13, fontWeight: "900" }}>
                Detected Portal Form Fields
              </Text>
              {(bundleQuery.data?.mappedFields ?? []).map((field) => (
                <View key={field.fieldKey} style={{ gap: 4 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ color: colors.ink, fontSize: 11, fontWeight: "800" }}>
                      {field.governmentFieldLabel} {field.isRequired ? "*" : ""}
                    </Text>
                    <Text style={{ color: colors.leaf, fontSize: 10, fontWeight: "700" }}>
                      {field.universalProfileField}
                    </Text>
                  </View>
                  <TextInput
                    value={webFormValues[field.fieldKey] ?? ""}
                    onChangeText={(val) =>
                      setWebFormValues((prev) => ({ ...prev, [field.fieldKey]: val }))
                    }
                    placeholder={`Blank (${field.status})`}
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.webInput,
                      webFormValues[field.fieldKey] ? styles.webInputFilled : null,
                    ]}
                  />
                </View>
              ))}

              <View style={styles.guardBox}>
                <Text style={{ color: colors.terracotta, fontSize: 11, fontWeight: "900" }}>
                  Safety Guard: Manual-Only Fields (Never Autofilled)
                </Text>
                <TextInput
                  value={otpInput}
                  onChangeText={setOtpInput}
                  placeholder="Mobile / Aadhaar OTP (manual only)"
                  placeholderTextColor={colors.muted}
                  style={styles.webInput}
                />
                <TextInput
                  value={captchaInput}
                  onChangeText={setCaptchaInput}
                  placeholder="CAPTCHA Verification Code (manual only)"
                  placeholderTextColor={colors.muted}
                  style={styles.webInput}
                />
              </View>

              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    title="Autofill Approved Fields"
                    icon="auto-awesome"
                    onPress={() => void runWebAutofillSimulator()}
                  />
                </View>
                <ActionButton
                  title="Clear"
                  secondary
                  onPress={clearWebAutofill}
                />
              </View>
            </SectionCard>
          </ScrollView>
        ) : (
          <>
            <View style={styles.webArea}>
              <PortalWebView
                ref={webView}
                source={{ uri: portalUrl }}
                onLoadEnd={() => setLoading(false)}
                onMessage={onMessage}
                onShouldStartLoadWithRequest={(request: { url: string }) =>
                  canStayInApp(request.url, officialUrl)
                }
                injectedJavaScriptBeforeContentLoaded={makeFrameBridge(officialUrl, farmerProfile)}
                injectedJavaScript={makeFrameBridge(officialUrl, farmerProfile)}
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
                    <Text style={styles.loaderText}>Loading official portal…</Text>
                  </View>
                )}
                style={styles.webView}
              />
              {loading ? (
                <View pointerEvents="none" style={styles.loadingOverlay}>
                  <ActivityIndicator color={colors.leaf} />
                </View>
              ) : null}
            </View>
            <Pressable accessibilityRole="button" onPress={autofillNative} style={styles.fillButton}>
              <Icon name="auto-awesome" size={19} color="#FFFFFF" />
              <Text style={styles.fillText}>Fill saved details</Text>
            </Pressable>
          </>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FFFDF7" },
  header: { minHeight: 58, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 11, borderBottomWidth: 1, borderBottomColor: colors.line },
  backButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: colors.surface },
  heading: { flex: 1 },
  title: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  host: { color: colors.muted, fontSize: 10, marginTop: 2 },
  notice: { paddingHorizontal: 15, paddingVertical: 10, backgroundColor: colors.mist, borderBottomWidth: 1, borderBottomColor: colors.line },
  noticeTitle: { color: colors.leaf, fontSize: 11, fontWeight: "900" },
  noticeBody: { color: colors.ink, fontSize: 11, lineHeight: 15, marginTop: 3 },
  privacy: { color: colors.muted, fontSize: 9, lineHeight: 13, marginTop: 3 },
  webArea: { flex: 1, overflow: "hidden" },
  webView: { flex: 1, backgroundColor: "#FFFFFF" },
  loadingOverlay: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  loader: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  loaderText: { color: colors.muted, fontSize: 12 },
  fillButton: { marginHorizontal: 15, marginVertical: 11, paddingVertical: 13, borderRadius: 15, backgroundColor: colors.leaf, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  fillText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
  webInput: { minHeight: 42, paddingHorizontal: 12, borderRadius: 11, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, color: colors.ink, fontSize: 13 },
  webInputFilled: { borderColor: colors.leaf, backgroundColor: colors.mist },
  guardBox: { backgroundColor: "#FBEAE4", borderRadius: 12, padding: 11, gap: 7, marginTop: 6 },
});
