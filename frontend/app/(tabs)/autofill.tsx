import { useEffect, useMemo, useState } from "react";

import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";



import {

  ActionButton,

  AnimatedEntrance,

  colors,

  CropMotif,

  EligibilityBadge,

  Icon,

  LanguageButton,

  Pill,

  ProgressBar,

  RealtimePill,

  SectionCard,

  SectionTitle,

  TopBar,

} from "@/components/farmer-ui";

import { ScreenContainer } from "@/components/screen-container";

import { useApp } from "@/lib/app-context";

import {

  localizeApplicationStatus,

  localizeAutofillValue,

  localizeCanonicalField,

  localizeMappingSource,

  localizePortalInstruction,

  localizePortalName,

  localizeSchemeName,

  localizeSchemeTag,

  localizeUiText,

} from "@/constants/localization";

import { trpc } from "@/lib/trpc";



export default function AutofillScreen() {

  const { t, language, activeFarmerId, rankedSchemes, realtimeStatus, refreshAll } = useApp();

  const params = useLocalSearchParams<{ scheme?: string; ocrData?: string }>();

  const router = useRouter();



  const [selectedSlug, setSelectedSlug] = useState<string>(

    params.scheme || rankedSchemes[0]?.slug || "pm-kisan",

  );

  const [ocrResults, setOcrResults] = useState<
    {
      schemeName: string;
      schemeDescription: string;
      fields: { label: string; value: string }[];
      requiredDocuments: string[];
    }[]
  >([]);

  const [approvedKeys, setApprovedKeys] = useState<Set<string>>(new Set());

  const [toast, setToast] = useState<string | null>(null);



  useEffect(() => {

    if (params.scheme) setSelectedSlug(params.scheme);

  }, [params.scheme]);



  useEffect(() => {

    if (params.ocrData) {

      try {

        const parsed = JSON.parse(params.ocrData) as {
          schemeName: string;
          schemeDescription: string;
          fields: { label: string; value: string }[];
          requiredDocuments: string[];
        };

        setOcrResults((prev) => [
          ...prev,
          {
            schemeName: parsed.schemeName?.trim() || localizeUiText("Scanned Document", language),
            schemeDescription: parsed.schemeDescription || "",
            fields: Array.isArray(parsed.fields) ? parsed.fields : [],
            requiredDocuments: Array.isArray(parsed.requiredDocuments) ? parsed.requiredDocuments : [],
          },
        ]);

      } catch {

        // Ignore malformed OCR payload

      }

    }

  }, [params.ocrData, language]);



  const selected = useMemo(

    () => rankedSchemes.find((s) => s.slug === selectedSlug) ?? rankedSchemes[0],

    [rankedSchemes, selectedSlug],

  );



  const bundleQuery = trpc.autofill.getBundle.useQuery(

    { farmerId: activeFarmerId, schemeIdOrSlug: selected?.slug || "pm-kisan" },

    { enabled: Boolean(selected) },

  );



  const appsQuery = trpc.autofill.listApplications.useQuery({ farmerId: activeFarmerId });

  const saveDraftMut = trpc.autofill.saveDraft.useMutation();



  useEffect(() => {

    if (bundleQuery.data?.mappedFields) {

      setApprovedKeys(

        new Set(

          bundleQuery.data.mappedFields

            .filter((f) => f.approved && Boolean(f.valueToFill))

            .map((f) => f.fieldKey),

        ),

      );

    }

  }, [bundleQuery.data?.mappedFields]);



  const notify = (message: string) => {

    setToast(message);

    setTimeout(() => setToast(null), 2600);

  };



  if (!selected) return null;



  const selectedSchemeName =

    language === "हिंदी"

      ? selected.schemeNameHi || selected.schemeNameEn

      : language === "मराठी"

        ? selected.schemeNameMr || selected.schemeNameEn

        : selected.schemeNameEn;

  const displayName = localizeSchemeName(selectedSchemeName, language);



  const mappedFields = bundleQuery.data?.mappedFields ?? [];

  const portal = bundleQuery.data?.portal;



  const toggleFieldApproval = (fieldKey: string) => {

    setApprovedKeys((prev) => {

      const next = new Set(prev);

      if (next.has(fieldKey)) next.delete(fieldKey);

      else next.add(fieldKey);

      return next;

    });

  };



  const handleSaveAndOpenPortal = async () => {

    if (approvedKeys.size === 0) {

      notify(localizeUiText("Select at least one saved field before autofilling.", language));

      return;

    }



    try {

      await saveDraftMut.mutateAsync({

        farmerId: activeFarmerId,

        schemeId: selected.schemeId,

        confirmedFieldKeys: Array.from(approvedKeys),

        status: "ready_for_review",

      });

      await refreshAll();

    } catch {

      Alert.alert(

        localizeUiText("Could not confirm your field approval.", language),

        localizeUiText("Please try again before opening the portal.", language),

      );

      return;

    }

    router.push({

      pathname: "/portal/[id]" as any,

      params: {

        id: selected.slug,

        approvedFields: Array.from(approvedKeys).join(","),

      },

    });

  };



  return (

    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        <AnimatedEntrance>

          <TopBar

            title={t("autofillTitle")}

            subtitle={t("autofillBody")}

            right={

              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>

                <RealtimePill status={realtimeStatus} />

                <LanguageButton />

              </View>

            }

          />

        </AnimatedEntrance>



        <AnimatedEntrance delay={70}>

          <View style={styles.processCard}>

            <CropMotif color="#B7DEC6" dense />

            <View style={styles.processBadge}>

              <Icon name="auto-awesome" size={20} color={colors.leaf} />

              <Text style={styles.processBadgeText}>{"Explicit approval autofill"}</Text>

            </View>

            <Text style={styles.processTitle}>{"Less typing. More control."}</Text>

            <Text style={styles.processBody}>

              {"Review and approve each matched field before filling. OTP, CAPTCHA, and Submit are never started automatically."}

            </Text>

            <View style={styles.stepRow}>

              {["1", "2", "3"].map((step, index) => (

                <View key={step} style={styles.stepItem}>

                  <View style={[styles.stepDot, styles.stepDotActive]}>

                    <Text style={[styles.stepDotText, styles.stepDotTextActive]}>{step}</Text>

                  </View>

                  <Text style={styles.stepLabel}>

                    {[

                      t("chooseScheme").replace("1. ", ""),

                      "Approve fields",

                      t("openForm").replace("2. ", ""),

                    ][index]}

                  </Text>

                </View>

              ))}

            </View>

          </View>

        </AnimatedEntrance>



        <AnimatedEntrance delay={120}>

          <SectionTitle eyebrow={t("chooseScheme")} title={displayName} />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.schemeRail}>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/ocr",
                  params: { scheme: selected.slug },
                })
              }
              style={styles.schemeTile}
            >
              <View style={[styles.schemeTileIcon, { backgroundColor: colors.mist }]}>
                <Icon name="document-scanner" size={21} color={colors.leaf} />
              </View>
              <Text style={styles.schemeTileText} numberOfLines={2}>
                {localizeUiText("Scan Document (OCR)", language)}
              </Text>
            </Pressable>
            {rankedSchemes.map((scheme) => {

              const active = selected.slug === scheme.slug;

              const schemeName =

                language === "हिंदी"

                  ? scheme.schemeNameHi || scheme.schemeNameEn

                  : language === "मराठी"

                    ? scheme.schemeNameMr || scheme.schemeNameEn

                    : scheme.schemeNameEn;

              const name = localizeSchemeName(schemeName, language);

              return (

                <Pressable

                  key={scheme.schemeCode}

                  onPress={() => setSelectedSlug(scheme.slug)}

                  style={[styles.schemeTile, active && styles.schemeTileActive]}

                >

                  <View

                    style={[

                      styles.schemeTileIcon,

                      { backgroundColor: active ? `${scheme.accent}33` : colors.mist },

                    ]}

                  >

                    <Icon

                      name={

                        scheme.categories.includes("insurance")

                          ? "shield"

                          : scheme.categories.includes("irrigation")

                            ? "water-drop"

                            : scheme.categories.includes("equipment")

                              ? "agriculture"

                              : "payments"

                      }

                      size={21}

                      color={active ? scheme.accent : colors.leaf}

                    />

                  </View>

                  <Text style={[styles.schemeTileText, active && styles.schemeTileTextActive]} numberOfLines={2}>

                    #{scheme.rankPosition} {name}

                  </Text>

                </Pressable>

              );

            })}

          </ScrollView>

        </AnimatedEntrance>



        <AnimatedEntrance delay={160}>

          <SectionCard>

            <View style={styles.selectedHeader}>

              <View style={styles.selectedIcon}>

                <Icon name="verified-user" size={22} color={colors.leaf} />

              </View>

              <View style={styles.selectedCopy}>

                <Text style={styles.selectedTitle}>{displayName}</Text>

                <Text style={styles.selectedSub}>

                  {`${localizeSchemeTag(selected.tag, language)} · ${selected.documentReadinessPct}% {"docs ready"}`}

                </Text>

              </View>

              <EligibilityBadge status={selected.eligibilityStatus} />

            </View>

            <View style={styles.readyRow}>

              <ProgressBar value={selected.documentReadinessPct} color={selected.accent} />

              <Text style={styles.readyPercent}>{selected.documentReadinessPct}%</Text>

            </View>



            {portal ? (

              <View style={styles.portalNotice}>

                <Text style={styles.portalNoticeTitle}>

                  {localizePortalName(portal.portalName, language)}

                </Text>

                {portal.manualStepsNotice.map((note, idx) => (

                  <Text key={idx} style={styles.portalNoticeText}>

                    • {localizePortalInstruction(note, language)}

                  </Text>

                ))}

              </View>

            ) : null}



            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>

              {"Field mapping preview"} ({approvedKeys.size}/{mappedFields.length} {"Approved"})

            </Text>

            <View style={styles.docList}>

              {mappedFields.map((field) => {

                const isApproved = approvedKeys.has(field.fieldKey);

                const hasVal = Boolean(field.valueToFill);

                return (

                  <Pressable

                    key={field.fieldKey}

                    disabled={!hasVal}

                    onPress={() => toggleFieldApproval(field.fieldKey)}

                    style={styles.mappingRow}

                  >

                    <Icon

                      name={

                        !hasVal

                          ? "warning"

                          : isApproved

                            ? "check-box"

                            : "check-box-outline-blank"

                      }

                      size={20}

                      color={!hasVal ? colors.terracotta : isApproved ? colors.leaf : colors.muted}

                    />

                    <View style={{ flex: 1 }}>

                      <Text style={styles.mappingLabel}>

                        {localizeCanonicalField(field.universalProfileField, language)}

                      </Text>

                      <Text style={styles.mappingValue}>

                        {hasVal

                          ? `${localizeAutofillValue(field.universalProfileField, field.maskedPreview, language)} · ${Math.round(field.confidence * 100)}% (${localizeMappingSource(field.mappingSource, language)})`

                          : "Missing from profile"}

                      </Text>

                    </View>

                    {field.isSensitive ? <Pill tone="yellow">{"Sensitive"}</Pill> : null}

                  </Pressable>

                );

              })}

            </View>



            <ActionButton

              title={

                saveDraftMut.isPending

                  ? "Saving draft..."

                  : `${"Approve fields"} (${approvedKeys.size}) · ${t("openPortal")}`

              }

              icon="open-in-new"

              onPress={() => void handleSaveAndOpenPortal()}

            />

          </SectionCard>

        </AnimatedEntrance>



        {ocrResults.length > 0 ? (

          <AnimatedEntrance delay={190}>

            <SectionTitle
              eyebrow={localizeUiText("Scan Document (OCR)", language)}
              title={localizeUiText("OCR Result", language)}
            />

            <View style={{ gap: 12 }}>
              {ocrResults.map((result, index) => (
                <SectionCard key={`${result.schemeName}-${index}`}>
                  <View style={styles.ocrHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.selectedTitle}>
                        {result.schemeName || localizeUiText("Scanned Document", language)}
                      </Text>
                      {result.schemeDescription ? (
                        <Text style={styles.selectedSub}>{result.schemeDescription}</Text>
                      ) : null}
                    </View>
                    <Pill tone="green">{"OCR"}</Pill>
                  </View>

                  <View style={styles.divider} />

                  <Text style={styles.fieldLabel}>
                    {localizeUiText("Extracted fields", language)} ({result.fields.length})
                  </Text>

                  <View style={styles.docList}>
                    {result.fields.map((field, fieldIndex) => (
                      <View key={`${field.label}-${fieldIndex}`} style={styles.ocrFieldRow}>
                        <Icon name="description" size={16} color={colors.leaf} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.mappingLabel}>{field.label}</Text>
                          <Text style={styles.mappingValue}>
                            {field.value || localizeUiText("Blank on document", language)}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>

                  {result.requiredDocuments.length > 0 ? (
                    <>
                      <View style={styles.divider} />
                      <Text style={styles.fieldLabel}>
                        {localizeUiText("Required documents", language)}
                      </Text>
                      <View style={styles.docList}>
                        {result.requiredDocuments.map((doc, docIndex) => (
                          <View key={`${doc}-${docIndex}`} style={styles.ocrFieldRow}>
                            <Icon name="check-circle" size={16} color={colors.leaf} />
                            <Text style={{ flex: 1, color: colors.ink, fontSize: 12 }}>{doc}</Text>
                          </View>
                        ))}
                      </View>
                    </>
                  ) : null}
                </SectionCard>
              ))}
            </View>

          </AnimatedEntrance>

        ) : null}



        {(appsQuery.data?.length ?? 0) > 0 ? (

          <AnimatedEntrance delay={210}>

            <SectionTitle eyebrow={"Application drafts"} title={"Saved autofill sessions"} />

            <View style={{ gap: 8 }}>

              {appsQuery.data!.map((app) => (

                <SectionCard key={app.id} style={{ padding: 12 }}>

                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>

                    <Text style={{ color: colors.ink, fontSize: 13, fontWeight: "900" }}>

                      {app.schemeCode}

                    </Text>

                    <Pill tone={app.status === "submitted" ? "green" : "purple"}>{localizeApplicationStatus(app.status, language)}</Pill>

                  </View>

                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>

                    {app.confirmedFieldKeys.length} {"approved fields"}

                    {app.referenceNumber ? ` · ${"Reference"}: ${app.referenceNumber}` : ""}

                  </Text>

                </SectionCard>

              ))}

            </View>

          </AnimatedEntrance>

        ) : null}



        <AnimatedEntrance delay={240}>

          <View style={styles.offlineCard}>

            <View style={styles.offlineIcon}>

              <Icon name="document-scanner" size={25} color={colors.terracotta} />

            </View>

            <View style={styles.offlineCopy}>

              <Text style={styles.offlineTitle}>{t("scanTitle")}</Text>

              <Text style={styles.offlineBody}>{t("scanBody")}</Text>

            </View>

            <Pressable

              onPress={() => router.push({ pathname: "/ocr", params: { scheme: selected.slug } })}

              style={styles.scanButton}

            >

              <Text style={styles.scanButtonText}>{t("scanNow")}</Text>

            </Pressable>

          </View>

        </AnimatedEntrance>



        <Pressable onPress={() => router.push(`/scheme/${selected.slug}` as any)} style={styles.detailLink}>

          <Text style={styles.detailLinkText}>{"Read scheme checklist"}</Text>

          <Icon name="arrow-forward" size={17} color={colors.leaf} />

        </Pressable>

      </ScrollView>



      {toast ? (

        <View style={styles.toast}>

          <Icon name="check-circle" size={18} color={colors.paper} />

          <Text style={styles.toastText}>{toast}</Text>

        </View>

      ) : null}

    </ScreenContainer>

  );

}



const styles = StyleSheet.create({

  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 18 },

  processCard: { backgroundColor: colors.palePurple, borderRadius: 24, padding: 20, minHeight: 185, overflow: "hidden", position: "relative" },

  processBadge: { flexDirection: "row", alignItems: "center", gap: 7 },

  processBadgeText: { color: "#6850A1", fontSize: 10, fontWeight: "900", letterSpacing: 1.2 },

  processTitle: { color: colors.ink, fontSize: 24, lineHeight: 28, fontWeight: "900", marginTop: 15, maxWidth: 260 },

  processBody: { color: "#706889", fontSize: 12, lineHeight: 17, marginTop: 7, maxWidth: 310 },

  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 18 },

  stepItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },

  stepDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#DCD6F0", alignItems: "center", justifyContent: "center" },

  stepDotActive: { backgroundColor: colors.leaf },

  stepDotText: { color: "#756A8F", fontSize: 11, fontWeight: "900" },

  stepDotTextActive: { color: colors.paper },

  stepLabel: { color: "#756A8F", fontSize: 9, lineHeight: 12, fontWeight: "800", flex: 1 },

  schemeRail: { gap: 9 },

  schemeTile: { width: 132, minHeight: 105, borderRadius: 17, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 11 },

  schemeTileActive: { borderColor: colors.leaf, backgroundColor: colors.mist },

  schemeTileIcon: { width: 36, height: 36, borderRadius: 13, alignItems: "center", justifyContent: "center", marginBottom: 10 },

  schemeTileText: { color: colors.muted, fontSize: 11, lineHeight: 14, fontWeight: "800" },

  schemeTileTextActive: { color: colors.leaf },

  selectedHeader: { flexDirection: "row", alignItems: "center", gap: 10 },

  selectedIcon: { width: 45, height: 45, borderRadius: 15, backgroundColor: colors.mist, alignItems: "center", justifyContent: "center" },

  selectedCopy: { flex: 1 },

  selectedTitle: { color: colors.ink, fontSize: 15, lineHeight: 19, fontWeight: "900" },

  selectedSub: { color: colors.muted, fontSize: 11, marginTop: 3, fontWeight: "700" },

  readyRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },

  readyPercent: { color: colors.leaf, fontSize: 11, fontWeight: "900" },

  portalNotice: { backgroundColor: colors.paleYellow, borderRadius: 12, padding: 11, marginTop: 12, gap: 4 },

  portalNoticeTitle: { color: "#75520F", fontSize: 11, fontWeight: "900" },

  portalNoticeText: { color: "#816E45", fontSize: 10, lineHeight: 14 },

  divider: { height: 1, backgroundColor: colors.line, marginVertical: 15 },

  ocrHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  ocrFieldRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: "900", marginBottom: 9 },

  docList: { gap: 10, marginBottom: 17 },

  mappingRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line },

  mappingLabel: { color: colors.ink, fontSize: 12, fontWeight: "800" },

  mappingValue: { color: colors.leaf, fontSize: 11, fontWeight: "600", marginTop: 2 },

  offlineCard: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#FBEAE4", borderRadius: 19, padding: 13, borderWidth: 1, borderColor: "#F0D4C8" },

  offlineIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: "#F6D5C6", alignItems: "center", justifyContent: "center" },

  offlineCopy: { flex: 1 },

  offlineTitle: { color: colors.ink, fontSize: 13, fontWeight: "900" },

  offlineBody: { color: "#8D675B", fontSize: 11, lineHeight: 15, marginTop: 3 },

  scanButton: { backgroundColor: colors.terracotta, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 9 },

  scanButtonText: { color: colors.paper, fontSize: 10, fontWeight: "900", textAlign: "center" },

  detailLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingVertical: 4 },

  detailLinkText: { color: colors.leaf, fontSize: 12, fontWeight: "900" },

  toast: { position: "absolute", bottom: 25, left: 22, right: 22, backgroundColor: colors.deepLeaf, borderRadius: 15, padding: 13, flexDirection: "row", alignItems: "center", gap: 8 },

  toastText: { color: colors.paper, fontSize: 12, fontWeight: "800", flex: 1 },

});

