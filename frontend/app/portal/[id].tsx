import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  Alert,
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

import {
  localizePortalName,
  localizeSchemeName,
  localizeUiText,
} from "@/constants/localization";
import { ActionButton, colors, Icon, Pill, SectionCard } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import {
  buildApprovedAutofillValues,
  makeAutofillScript,
} from "@/lib/portal-autofill";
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
  const official = officialHost.toLowerCase();
  if (h === official || h.endsWith(`.${official}`)) return true;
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

const makeFrameBridge = (
  officialUrl: string,
  mappedValues: Record<string, string>,
) => `(() => {
  const officialHost = ${JSON.stringify(new URL(officialUrl).hostname.toLowerCase())};
  const extraHosts = ${JSON.stringify(ALLOWED_EXTRA_HOSTS)};
  const hostOk = (h) => {
    const low = String(h || '').toLowerCase();
    return low === officialHost || low.endsWith('.' + officialHost) || extraHosts.some((d) => low === d || low.endsWith('.' + d));
  };
  if (location.protocol !== 'https:' || !hostOk(location.hostname)) return;
  if (window === window.top) window.addEventListener('message', (event) => {
    const originHost = (() => { try { return new URL(event.origin).hostname.toLowerCase(); } catch (_) { return ''; } })();
    if (hostOk(originHost) && event.data?.type === 'FARMASSIST_FILL_RESULT') window.ReactNativeWebView?.postMessage(JSON.stringify(event.data.result));
  });
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'FARMASSIST_FILL_SAVED_DETAILS') {
      ${makeAutofillScript(mappedValues)};
    }
  });
})(); true;`;

const PortalWebView = WebView as ComponentType<any>;

export default function OfficialPortalScreen() {
  const { id, approvedFields: approvedFieldsParam } = useLocalSearchParams<{
    id: string;
    approvedFields?: string | string[];
  }>();
  const router = useRouter();
  const { activeFarmerId, rankedSchemes, refreshAll, language } = useApp();
  const ui = (text: string) => localizeUiText(text, language);
  const webView = useRef<any>(null);
  const filledCount = useRef(0);
  const approvedFieldsValue = Array.isArray(approvedFieldsParam)
    ? approvedFieldsParam[0]
    : approvedFieldsParam;
  const approvedFieldKeys = useMemo(
    () => new Set((approvedFieldsValue || "").split(",").filter(Boolean)),
    [approvedFieldsValue],
  );

  const [viewMode, setViewMode] = useState<"guided" | "live">("guided");
  const [loading, setLoading] = useState(true);
  const [webError, setWebError] = useState<string | null>(null);
  const [status, setStatus] = useState(
    approvedFieldKeys.size > 0
      ? ui("Tap 'Autofill All Blank Approved Fields' below to populate the form cleanly. OTP & CAPTCHA stay manual.")
      : ui("Review and approve saved fields before using autofill."),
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
      approvedFieldKeys.size > 0
        ? ui("Tap 'Autofill All Blank Approved Fields' below to populate the form cleanly. OTP & CAPTCHA stay manual.")
        : ui("Review and approve saved fields before using autofill."),
    );
  }, [scheme?.slug, officialUrl, language, approvedFieldKeys]);

  const approvedAutofillValues = useMemo(
    () =>
      buildApprovedAutofillValues(
        bundleQuery.data?.mappedFields ?? [],
        approvedFieldKeys,
      ),
    [bundleQuery.data?.mappedFields, approvedFieldKeys],
  );
  const hasApprovedAutofillValues =
    Object.keys(approvedAutofillValues).length > 0;

  const openAutofillReview = () => {
    router.push({
      pathname: "/autofill",
      params: { scheme: scheme?.slug ?? "" },
    });
  };

  const runGuidedAutofill = async () => {
    const mappings = bundleQuery.data?.mappedFields ?? [];
    const approvedMappings = mappings.filter(
      (field) =>
        approvedFieldKeys.has(field.fieldKey) &&
        Boolean(field.valueToFill.trim()),
    );
    if (approvedMappings.length === 0) {
      setStatus(ui("Review and approve saved fields before using autofill."));
      openAutofillReview();
      return;
    }
    const nextValues: Record<string, string> = { ...formValues };
    let newlyFilled = 0;
    const confirmed: string[] = [];

    for (const m of approvedMappings) {
      if (m.valueToFill) {
        if (!String(nextValues[m.fieldKey] || "").trim()) {
          nextValues[m.fieldKey] = m.valueToFill;
          newlyFilled++;
        }
        confirmed.push(m.fieldKey);
      }
    }

    setFormValues(nextValues);
    const totalFilled = confirmed.filter((k) => Boolean(nextValues[k])).length;
    const totalApproved = approvedMappings.length;
    setStatus(
      newlyFilled > 0
        ? ui("Autofilled {filled} blank fields ({total}/{all} ready). Review values below.")
            .replace("{filled}", String(newlyFilled))
            .replace("{total}", String(totalFilled))
            .replace("{all}", String(totalApproved))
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
        setStatus(
          ui("Autofilled values remain on this screen, but the draft status could not be confirmed. Check your connection."),
        );
      }
    }
  };

  const handleMarkSubmitted = async () => {
    if (!scheme) return;
    Alert.alert(
      ui("Confirm official submission"),
      ui("Only confirm if the official portal showed a successful submission. This records your confirmation in FarmAssist; it does not submit or verify anything on the portal."),
      [
        { text: ui("Cancel"), style: "cancel" },
        {
          text: ui("Confirm submission"),
          onPress: () => {
            void (async () => {
              const confirmed = (bundleQuery.data?.mappedFields ?? [])
                .filter(
                  (m) =>
                    approvedFieldKeys.has(m.fieldKey) &&
                    Boolean(formValues[m.fieldKey]),
                )
                .map((m) => m.fieldKey);
              const ref = referenceNo.trim();
              try {
                await saveDraftMut.mutateAsync({
                  farmerId: activeFarmerId,
                  schemeId: scheme.schemeId,
                  confirmedFieldKeys: confirmed,
                  status: "submitted",
                  referenceNumber: ref,
                });
                setSavedAppStatus("submitted");
                setStatus(
                  ref
                    ? ui("Submission record saved ({reference}). Confirm the result on the official portal.")
                        .replace("{reference}", ref)
                    : ui("Submission record saved. Confirm the result on the official portal."),
                );
                await refreshAll();
              } catch {
                setStatus(ui("Could not save submission status right now."));
              }
            })();
          },
        },
      ],
    );
  };

  const clearGuidedForm = () => {
    setFormValues({});
    setSavedAppStatus(null);
    setStatus(ui("Cleared autofilled fields. Tap Autofill again anytime."));
  };

  const autofillNativeWebView = () => {
    if (!hasApprovedAutofillValues) {
      setStatus(ui("Review and approve saved fields before using autofill."));
      openAutofillReview();
      return;
    }
    filledCount.current = 0;
    setStatus(ui("Scanning live official portal for blank matching fieldsΓÇª"));
    webView.current?.injectJavaScript(`
      ${makeAutofillScript(approvedAutofillValues)};
      Array.from(document.querySelectorAll('iframe')).forEach((frame) => {
        try { frame.contentWindow?.postMessage({ type: 'FARMASSIST_FILL_SAVED_DETAILS' }, '*'); } catch (_) {}
      });
      true;
    `);
    setTimeout(() => {
      if (!filledCount.current) {
        setStatus(
          ui("No blank saved fields matched on this page. Some fields are already filled, need details not saved in your profile, or use portal-specific controls. Complete those manually; OTP and CAPTCHA stay manual."),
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
                ? referenceNo.trim()
                  ? `${ui("Submission recorded ┬╖")} ${referenceNo.trim()}`
                  : ui("Submission recorded")
                : savedAppStatus === "autofilled"
                  ? `${ui("Draft Saved ┬╖")} ${filledCountUi}/${mappings.length} ${ui("filled")}`
                  : hasApprovedAutofillValues
                    ? ui("Saved profile autofill ┬╖ review before submit")
                    : ui("Review and approve fields")}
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
                      hasApprovedAutofillValues
                        ? filledCountUi === 0
                          ? ui("Autofill All Blank Approved Fields")
                          : ui("Fill Remaining Blank Fields")
                        : ui("Review and approve fields")
                    }
                    icon={hasApprovedAutofillValues ? "auto-awesome" : "verified-user"}
                    onPress={() =>
                      hasApprovedAutofillValues
                        ? void runGuidedAutofill()
                        : openAutofillReview()
                    }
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
                  title={ui("Save submission record")}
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
                    approvedAutofillValues,
                  )}
                  injectedJavaScript={makeFrameBridge(officialUrl, approvedAutofillValues)}
                  injectedJavaScriptForMainFrameOnly={false}
                  javaScriptEnabled
                  domStorageEnabled
                  sharedCookiesEnabled
                  saveFormDataDisabled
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
                      <Text style={styles.loaderText}>{ui("Loading official portalΓÇª")}</Text>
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
            {hasApprovedAutofillValues ? (
              <Pressable accessibilityRole="button" onPress={autofillNativeWebView} style={styles.fillButton}>
                <Icon name="auto-awesome" size={19} color="#FFFFFF" />
                <Text style={styles.fillText}>{ui("Fill saved details on page")}</Text>
              </Pressable>
            ) : (
              <View style={{ paddingHorizontal: 15, paddingBottom: 8 }}>
                <ActionButton
                  title={ui("Review and approve fields")}
                  icon="verified-user"
                  onPress={openAutofillReview}
                />
              </View>
            )}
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
