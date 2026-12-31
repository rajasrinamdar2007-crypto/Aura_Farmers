import { useState } from "react";

import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useRouter } from "expo-router";

import * as DocumentPicker from "expo-document-picker";

import { Directory, File, Paths } from "expo-file-system";

import * as FileSystemLegacy from "expo-file-system/legacy";



import {

  ActionButton,

  AnimatedEntrance,

  colors,

  Icon,

  LanguageButton,

  Pill,

  RealtimePill,

  SectionCard,

  SectionTitle,

  TopBar,

} from "@/components/farmer-ui";

import { ScreenContainer } from "@/components/screen-container";

import { localizeUiText } from "@/constants/localization";

import { useApp } from "@/lib/app-context";

import { trpc } from "@/lib/trpc";



export default function VaultScreen() {

  const {

    t,

    language,

    farmerProfile,

    farmerDocuments,

    addFarmerDocument,

    removeFarmerDocument,

    toggleDbDocument,

    dbDocStatuses,

    realtimeStatus,

  } = useApp();

  const ui = (text: string) => localizeUiText(text, language);

  const router = useRouter();

  const [busyCode, setBusyCode] = useState<string | null>(null);

  const docTypesQuery = (trpc.schemes as any).documentTypes?.useQuery?.() ?? { data: [] as any[] };

  const canonicalDocTypes = docTypesQuery.data ?? [];



  const pickDocument = async (code: string, label: string) => {

    setBusyCode(code);

    let failedStep = "open the document picker";

    try {

      const result = await DocumentPicker.getDocumentAsync({

        type: ["application/pdf", "image/*"],

        copyToCacheDirectory: Platform.OS !== "android",

        multiple: false,

      });

      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];

      let storedUri = asset.uri;

      if (Platform.OS !== "web") {

        failedStep = "prepare local storage";

        const documentDirectory = new Directory(Paths.document, "farmer-documents");

        documentDirectory.create({ idempotent: true, intermediates: true });

        const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, "_");

        const localFile = new File(documentDirectory, `${Date.now()}-${safeName}`);

        failedStep = "copy the selected file";

        if (Platform.OS === "android") {

          await FileSystemLegacy.copyAsync({ from: asset.uri, to: localFile.uri });

        } else {

          await new File(asset.uri).copy(localFile);

        }

        storedUri = localFile.uri;

      }

      failedStep = "save the attachment";

      await addFarmerDocument(

        {

          id: `${Date.now()}-${code}`,

          category: label,

          name: asset.name,

          uri: storedUri,

          mimeType: asset.mimeType ?? null,

          size: asset.size ?? null,

        },

        code,

      );

    } catch (error) {

      const message = error instanceof Error ? error.message : String(error);

      console.error(`[Vault] Failed to ${failedStep}`, error);

      Alert.alert(

        ui("Could not attach this file"),

        `${ui("Could not")} ${ui(failedStep)}. ${message || ui("Choose a PDF or image and try again.")}`,

      );

    } finally {

      setBusyCode(null);

    }

  };



  const readyCount = Object.values(dbDocStatuses).filter(

    (d) => d.availabilityStatus === "AVAILABLE",

  ).length;



  const bytesLabel = (size: number | null) =>

    size == null

      ? ""

      : size < 1024 * 1024

        ? `${Math.max(1, Math.round(size / 1024))} KB`

        : `${(size / (1024 * 1024)).toFixed(1)} MB`;



  return (

    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        <AnimatedEntrance>

          <TopBar

            title={t("vault")}

            subtitle={`${farmerProfile.fullName} · ${readyCount} / ${canonicalDocTypes.length || 17} ${t("ready")}`}

            right={

              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>

                <RealtimePill status={realtimeStatus} />

                <LanguageButton />

              </View>

            }

          />

        </AnimatedEntrance>



        <AnimatedEntrance delay={70}>

          <SectionCard style={styles.noticeCard}>

            <View style={styles.noticeIcon}>

              <Icon name="lock" size={21} color={colors.leaf} />

            </View>

            <View style={styles.noticeCopy}>

              <Text style={styles.noticeTitle}>{ui("Real-time Document Vault")}</Text>

              <Text style={styles.noticeText}>

                {ui("Mark documents available or attach files. Every change updates scheme eligibility and ranking in real time.")}

              </Text>

            </View>

          </SectionCard>

        </AnimatedEntrance>



        <AnimatedEntrance delay={120}>

          <SectionTitle

            eyebrow={ui("17 CANONICAL DOCUMENT TYPES")}

            title={ui("Toggle availability or attach file")}

          />

          <View style={styles.types}>

            {canonicalDocTypes.map((dt: any) => {

              const dbEntry = dbDocStatuses[dt.code];

              const isAvailable = dbEntry?.availabilityStatus === "AVAILABLE";

              const isPending = dbEntry?.availabilityStatus === "NEEDS_VERIFICATION";

              const attached = farmerDocuments.find((doc) => doc.category === dt.nameEn);

              const label =

                language === "हिंदी"

                  ? dt.nameHi

                  : language === "मराठी"

                    ? dt.nameMr

                    : dt.nameEn;



              return (

                <View key={dt.code} style={styles.typeCard}>

                  <Pressable

                    onPress={() =>

                      void toggleDbDocument(dt.code, isAvailable ? "MISSING" : "AVAILABLE")

                    }

                    style={[

                      styles.docIcon,

                      isAvailable && styles.docIconReady,

                      isPending && { backgroundColor: colors.palePurple },

                    ]}

                  >

                    <Icon

                      name={isAvailable ? "check-circle" : isPending ? "schedule" : "radio-button-unchecked"}

                      size={22}

                      color={isAvailable ? colors.leaf : isPending ? "#6850A1" : colors.muted}

                    />

                  </Pressable>

                  <Pressable

                    style={styles.docCopy}

                    onPress={() =>

                      void toggleDbDocument(dt.code, isAvailable ? "MISSING" : "AVAILABLE")

                    }

                  >

                    <Text style={styles.docTitle}>{label}</Text>

                    <Text style={styles.docDetail}>

                      {attached

                        ? `${ui("Attached:")} ${attached.name}`

                        : dbEntry?.fileName && isAvailable

                          ? `${ui("DB Flag:")} ${dbEntry.fileName} (${ui(dbEntry.verificationStatus)})`

                          : dt.issuingAuthority}

                    </Text>

                  </Pressable>

                  <View style={{ alignItems: "flex-end", gap: 6 }}>

                    <Pill tone={isAvailable ? "green" : isPending ? "purple" : "yellow"}>

                      {ui(isAvailable ? "READY" : isPending ? "PENDING" : "MISSING")}

                    </Pill>

                    <Pressable

                      disabled={busyCode !== null}

                      onPress={() => void pickDocument(dt.code, dt.nameEn)}

                      style={styles.attachChip}

                    >

                      <Icon name="upload-file" size={14} color={colors.leaf} />

                      <Text style={styles.attachChipText}>

                        {busyCode === dt.code ? ui("Opening…") : ui("Attach")}

                      </Text>

                    </Pressable>

                  </View>

                </View>

              );

            })}

          </View>

        </AnimatedEntrance>



        {farmerDocuments.length ? (

          <AnimatedEntrance delay={160}>

            <SectionTitle

              eyebrow={ui("LOCAL ATTACHMENTS")}

              title={`${farmerDocuments.length} ${ui(farmerDocuments.length === 1 ? "file" : "files")}`}

            />

            <View style={styles.attachments}>

              {farmerDocuments.map((document) => (

                <View key={document.id} style={styles.attachmentCard}>

                  <Icon name="description" size={19} color={colors.leaf} />

                  <View style={styles.docCopy}>

                    <Text numberOfLines={1} style={styles.docTitle}>

                      {document.category}

                    </Text>

                    <Text numberOfLines={1} style={styles.docDetail}>

                      {document.name}

                      {document.size ? ` · ${bytesLabel(document.size)}` : ""}

                    </Text>

                  </View>

                  <Pressable

                    accessibilityRole="button"

                    accessibilityLabel={`${ui("Remove")} ${document.name}`}

                    onPress={() => {

                      if (Platform.OS === "web") {

                        void removeFarmerDocument(document.id);

                      } else {

                        Alert.alert(

                          ui("Remove this local file?"),

                          ui("The attached file will be deleted and DB status updated."),

                          [

                            { text: ui("Cancel"), style: "cancel" },

                            {

                              text: ui("Remove"),

                              style: "destructive",

                              onPress: () => void removeFarmerDocument(document.id),

                            },

                          ],

                        );

                      }

                    }}

                  >

                    <Icon name="close" size={20} color={colors.muted} />

                  </Pressable>

                </View>

              ))}

            </View>

          </AnimatedEntrance>

        ) : null}



        <AnimatedEntrance delay={190}>

          <SectionCard style={styles.reviewCard}>

            <Text style={styles.reviewTitle}>{ui("Review profile before Autofill")}</Text>

            <Text style={styles.reviewText}>

              {ui("Confirm farmer profile and bank details used by the autofill engine. Autofill always skips OTP, captcha, and password fields.")}

            </Text>

            <ActionButton

              title={ui("Review profile details")}

              icon="edit"

              onPress={() => router.push("/profile-editor" as any)}

            />

          </SectionCard>

        </AnimatedEntrance>

      </ScrollView>

    </ScreenContainer>

  );

}



const styles = StyleSheet.create({

  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 17 },

  noticeCard: { flexDirection: "row", alignItems: "flex-start", gap: 11, padding: 14 },

  noticeIcon: { width: 41, height: 41, borderRadius: 14, backgroundColor: colors.mist, alignItems: "center", justifyContent: "center" },

  noticeCopy: { flex: 1 },

  noticeTitle: { color: colors.leaf, fontSize: 13, fontWeight: "900" },

  noticeText: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 4 },

  types: { gap: 9 },

  typeCard: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 17, padding: 12 },

  docIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.paleYellow, alignItems: "center", justifyContent: "center" },

  docIconReady: { backgroundColor: colors.mist },

  docCopy: { flex: 1 },

  docTitle: { color: colors.ink, fontSize: 12, fontWeight: "900" },

  docDetail: { color: colors.muted, fontSize: 10, marginTop: 3 },

  attachChip: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.mist, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },

  attachChipText: { color: colors.leaf, fontSize: 10, fontWeight: "800" },

  attachments: { gap: 8 },

  attachmentCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.mist, borderRadius: 14, padding: 11 },

  reviewCard: { gap: 10, padding: 15 },

  reviewTitle: { color: colors.ink, fontSize: 14, fontWeight: "900" },

  reviewText: { color: colors.muted, fontSize: 11, lineHeight: 16 },

});

