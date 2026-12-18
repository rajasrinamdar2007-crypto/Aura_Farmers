import { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as FileSystemLegacy from "expo-file-system/legacy";

import { ActionButton, AnimatedEntrance, colors, Icon, LanguageButton, SectionCard, SectionTitle, TopBar } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";

const documentTypes = [
  { label: "Identity document", icon: "badge" as const },
  { label: "Farmer ID", icon: "agriculture" as const },
  { label: "Bank passbook", icon: "account-balance" as const },
  { label: "Land record · 7/12 or 8-A", icon: "description" as const },
  { label: "Photo", icon: "photo-camera" as const },
  { label: "Other proof", icon: "assignment" as const },
];

let nextDocumentId = 0;

function createDocumentId(category: string) {
  return `${Date.now()}-${nextDocumentId++}-${category}`;
}

export default function VaultScreen() {
  const { t, farmerDocuments, addFarmerDocument, removeFarmerDocument } = useApp();
  const router = useRouter();
  const [busyType, setBusyType] = useState<string | null>(null);

  const pickDocument = async (category: string) => {
    setBusyType(category);
    let failedStep = "open the document picker";
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
        // Android's picker cache is outside Expo Go's FileSystem read scope.
        copyToCacheDirectory: Platform.OS !== "android",
        multiple: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      failedStep = "prepare local storage";
      const documentDirectory = new Directory(Paths.document, "farmer-documents");
      documentDirectory.create({ idempotent: true, intermediates: true });
      const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const id = createDocumentId(category);
      const localFile = new File(documentDirectory, `${id}-${safeName}`);
      failedStep = "copy the selected file";
      if (Platform.OS === "android") {
        await FileSystemLegacy.copyAsync({
          from: asset.uri,
          to: localFile.uri,
        });
      } else {
        await new File(asset.uri).copy(localFile);
      }
      failedStep = "save the attachment";
      await addFarmerDocument({
        id,
        category,
        name: asset.name,
        uri: localFile.uri,
        mimeType: asset.mimeType ?? null,
        size: asset.size ?? null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[Vault] Failed to ${failedStep}`, error);
      Alert.alert(
        "Could not attach this file",
        `Could not ${failedStep}. ${message || "Please choose a PDF or image stored on this device and try again."}`,
      );
    } finally {
      setBusyType(null);
    }
  };

  const bytesLabel = (size: number | null) => size == null ? "" : size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance><TopBar title={t("vault")} subtitle="Attach documents from this device" right={<LanguageButton />} /></AnimatedEntrance>
        <AnimatedEntrance delay={70}><SectionCard style={styles.noticeCard}><View style={styles.noticeIcon}><Icon name="lock" size={21} color={colors.leaf} /></View><View style={styles.noticeCopy}><Text style={styles.noticeTitle}>Stored on this device</Text><Text style={styles.noticeText}>Files are attached from local storage and are not sent to a server. Expo Go does not provide document OCR, so enter and review details in your profile yourself.</Text></View></SectionCard></AnimatedEntrance>
        <AnimatedEntrance delay={120}><SectionTitle eyebrow="CORE FARMER DOCUMENTS" title="Attach a document" /><View style={styles.types}>{documentTypes.map((item) => {
          const attached = farmerDocuments.find((document) => document.category === item.label);
          return <Pressable key={item.label} disabled={busyType !== null} onPress={() => void pickDocument(item.label)} style={({ pressed }) => [styles.typeCard, pressed && styles.pressed]}>
            <View style={[styles.docIcon, attached && styles.docIconReady]}><Icon name={attached ? "check-circle" : item.icon} size={21} color={colors.leaf} /></View>
            <View style={styles.docCopy}><Text style={styles.docTitle}>{item.label}</Text><Text style={styles.docDetail}>{busyType === item.label ? "Opening files…" : attached ? attached.name : "Choose PDF or image"}</Text></View>
            <Icon name={attached ? "refresh" : "add-circle-outline"} size={22} color={colors.turmeric} />
          </Pressable>;
        })}</View></AnimatedEntrance>
        {farmerDocuments.length ? <AnimatedEntrance delay={160}><SectionTitle eyebrow="ATTACHED ON THIS DEVICE" title={`${farmerDocuments.length} ${farmerDocuments.length === 1 ? "file" : "files"}`} /><View style={styles.attachments}>{farmerDocuments.map((document) => <View key={document.id} style={styles.attachmentCard}><Icon name="description" size={19} color={colors.leaf} /><View style={styles.docCopy}><Text numberOfLines={1} style={styles.docTitle}>{document.category}</Text><Text numberOfLines={1} style={styles.docDetail}>{document.name}{document.size ? ` · ${bytesLabel(document.size)}` : ""}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Remove ${document.name}`} onPress={() => Alert.alert("Remove this local file?", "The attached file will be deleted from this device.", [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => void removeFarmerDocument(document.id) }])}><Icon name="close" size={20} color={colors.muted} /></Pressable></View>)}</View></AnimatedEntrance> : null}
        <AnimatedEntrance delay={190}><SectionCard style={styles.reviewCard}><Text style={styles.reviewTitle}>Review details before Autofill</Text><Text style={styles.reviewText}>Enter the details you want the app to use. Identity and bank values are saved in the device’s secure storage. Autofill will skip OTP, captcha, and password fields.</Text><ActionButton title="Review profile details" icon="edit" onPress={() => router.push("/login")} /></SectionCard></AnimatedEntrance>
        <View style={styles.footer}><Icon name="info-outline" size={17} color={colors.leaf} /><Text style={styles.footerText}>A file attachment does not submit an application. Review every value on the official form before continuing.</Text></View>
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
  attachments: { gap: 8 },
  attachmentCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.mist, borderRadius: 14, padding: 11 },
  reviewCard: { gap: 10, padding: 15 },
  reviewTitle: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  reviewText: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  footer: { flexDirection: "row", gap: 8, alignItems: "flex-start", paddingHorizontal: 3 },
  footerText: { flex: 1, color: colors.leaf, fontSize: 10, lineHeight: 15 },
  pressed: { opacity: 0.7 },
});
