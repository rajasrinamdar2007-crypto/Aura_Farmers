import { useMemo, useRef, useState, type ComponentType } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

import { schemes, type FarmerProfile } from "@/constants/app-data";
import { colors, Icon } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";

const canStayInApp = (candidate: string, officialUrl: string) => {
  try {
    const url = new URL(candidate);
    const official = new URL(officialUrl);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return host === official.hostname.toLowerCase()
      || host.endsWith(".gov.in")
      || host.endsWith(".nic.in")
      || host === "gov.in"
      || host === "nic.in"
      || host === "mahait.org"
      || host.endsWith(".mahait.org")
      || host === "jansamarth.in"
      || host.endsWith(".jansamarth.in");
  } catch {
    return false;
  }
};

const makeAutofillScript = (profile: FarmerProfile) => `(() => {
  const profile = ${JSON.stringify(profile)};
  const nameParts = String(profile.fullName || '').trim().split(/\s+/);
  const values = { first: nameParts[0] || '', last: nameParts.slice(1).join(' '), full: profile.fullName, mobile: profile.mobileNumber, aadhaar: profile.aadhaarNumber || '', farmerId: profile.farmerId || '', bankAccount: profile.bankAccountNumber || '', ifsc: profile.ifscCode || '', district: profile.district, state: profile.state, crop: profile.crops.join(' + '), irrigation: profile.irrigation, land: profile.landBand };
  const normalize = (value) => String(value || '').toLowerCase().normalize('NFKC').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
  const getLabel = (el) => {
    const labels = el.labels ? Array.from(el.labels).map((label) => label.innerText || label.textContent || '') : [];
    const described = el.getAttribute('aria-label') || '';
    const placeholder = el.getAttribute('placeholder') || '';
    const parentText = el.parentElement ? (el.parentElement.innerText || el.parentElement.textContent || '').trim() : '';
    const nearbyLabel = parentText.length <= 80 ? parentText : '';
    return normalize([el.name, el.id, el.getAttribute('autocomplete'), described, placeholder, ...labels, nearbyLabel].join(' '));
  };
  const kindFor = (label) => {
    if (/first.?name|given.?name|\bप्रथम नाम\b|\bपहला नाम\b|\bपहिले नाव\b/.test(label)) return 'first';
    if (/last.?name|surname|family.?name|\bउपनाम\b|\bआडनाव\b/.test(label)) return 'last';
    if (/mobile|phone|contact.?number|मोबाइल|मोबाईल|फोन/.test(label)) return 'mobile';
    if (/aadhaar|aadhar|uid.?number|आधार/.test(label)) return 'aadhaar';
    if (/farmer.?id|farmer.?registry|किसान.?आईडी/.test(label)) return 'farmerId';
    if (/ifsc/.test(label)) return 'ifsc';
    if (/bank.?account|account.?number|बैंक.?खाता/.test(label)) return 'bankAccount';
    if (/full.?name|applicant.?name|name.?of.?applicant|farmer.?name|name.?of.?farmer|(^|\s)name($|\s)|\bनाम\b|\bनाव\b/.test(label)) return 'full';
    if (/district|\bजिला\b|\bजिल्हा\b/.test(label)) return 'district';
    if (/(^|[^a-z])state([^a-z]|$)|राज्य/.test(label)) return 'state';
    if (/crop|\bफसल\b|\bपीक\b/.test(label)) return 'crop';
    if (/irrigat|water.?source|\bसिंचाई\b|\bसिंचन\b|बोरवेल/.test(label)) return 'irrigation';
    if (/land|area|acre|hectare|\bभूमि\b|\bजमीन\b|\bक्षेत्र\b|\bक्षेत्रफळ\b/.test(label)) return 'land';
    return null;
  };
  let filled = 0;
  const formDocuments = [document];
  for (const frame of Array.from(document.querySelectorAll('iframe'))) {
    try { if (frame.contentDocument) formDocuments.push(frame.contentDocument); } catch (_) { /* cross-origin frames stay untouched */ }
  }
  for (const formDocument of formDocuments) for (const el of Array.from(formDocument.querySelectorAll('input, textarea, select'))) {
    if (el.disabled || el.readOnly || el.type === 'hidden' || el.type === 'password' || el.type === 'file' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'submit' || el.type === 'button') continue;
    const currentOptionText = el.tagName === 'SELECT' ? normalize(el.options[el.selectedIndex]?.text) : '';
    const selectIsPlaceholder = el.tagName === 'SELECT' && (!String(el.value || '').trim() || /^(--\s*)?(select|choose|please select)|^(चुनें|निवडा)/.test(currentOptionText));
    if (String(el.value || '').trim() && !selectIsPlaceholder) continue;
    const fieldLabel = getLabel(el);
    if (/otp|one.?time.?password|captcha|verification.?code|सत्यापन.?कोड/.test(fieldLabel)) continue;
    const kind = kindFor(fieldLabel);
    if (!kind) continue;
    if (!String(values[kind] || '').trim()) continue;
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
    if (kind === 'land' && !/land.?band|holding.?size|hectare|acre|area.?range|\bक्षेत्र\b/.test(getLabel(el))) continue;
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

// The native WebView provides its own prop types; Expo's web type shim marks
// those props as never, so keep the native component boundary untyped here.
const PortalWebView = WebView as ComponentType<any>;

export default function OfficialPortalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { farmerProfile } = useApp();
  const webView = useRef<any>(null);
  const filledCount = useRef(0);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Open the form, then tap below to add saved details to blank fields.");
  const scheme = useMemo(() => schemes.find((item) => item.id === id) ?? schemes[0], [id]);
  const [portalUrl, setPortalUrl] = useState(scheme.url);
  const autofill = () => {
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
      if (!filledCount.current) setStatus("No matching blank fields were found. You can fill the form manually.");
    }, 1400);
  };
  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { type?: string; count?: number };
      if (message.type === "autofill") {
        if (message.count) {
          filledCount.current += message.count;
          setStatus(`${filledCount.current} blank field${filledCount.current === 1 ? "" : "s"} filled where labels matched. Please review every value before submitting.`);
        }
      }
    } catch {
      setStatus("Please review the form before continuing.");
    }
  };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <View style={styles.page}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <Icon name="arrow-back" size={21} color={colors.ink} />
          </Pressable>
          <View style={styles.heading}>
            <Text numberOfLines={1} style={styles.title}>{scheme.name}</Text>
            <Text numberOfLines={1} style={styles.host}>{new URL(portalUrl).hostname}</Text>
          </View>
          <Icon name="verified" size={21} color={colors.leaf} />
        </View>
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Saved details · review before submitting</Text>
          <Text style={styles.noticeBody}>{status}</Text>
          <Text style={styles.privacy}>Only blank matching fields are filled. No form is submitted. IDs and bank details are not in this profile.</Text>
        </View>
        <View style={styles.webArea}>
          <PortalWebView
            ref={webView}
            source={{ uri: portalUrl }}
            onLoadEnd={() => setLoading(false)}
            onMessage={onMessage}
            onShouldStartLoadWithRequest={(request: { url: string }) => canStayInApp(request.url, scheme.url)}
            injectedJavaScriptBeforeContentLoaded={makeFrameBridge(scheme.url, farmerProfile)}
            injectedJavaScript={makeFrameBridge(scheme.url, farmerProfile)}
            injectedJavaScriptForMainFrameOnly={false}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            setSupportMultipleWindows
            onOpenWindow={(event: { nativeEvent: { targetUrl: string } }) => {
              const targetUrl = event.nativeEvent.targetUrl;
              if (canStayInApp(targetUrl, scheme.url)) {
                setLoading(true);
                setPortalUrl(targetUrl);
              }
            }}
            startInLoadingState
            renderLoading={() => <View style={styles.loader}><ActivityIndicator color={colors.leaf} /><Text style={styles.loaderText}>Loading official portal…</Text></View>}
            style={styles.webView}
          />
          {loading ? <View pointerEvents="none" style={styles.loadingOverlay}><ActivityIndicator color={colors.leaf} /></View> : null}
        </View>
        <Pressable accessibilityRole="button" onPress={autofill} style={styles.fillButton}>
          <Icon name="auto-awesome" size={19} color="#FFFFFF" />
          <Text style={styles.fillText}>Fill saved details</Text>
        </Pressable>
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
});
