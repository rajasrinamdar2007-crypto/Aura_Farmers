import { useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { EncodingType, readAsStringAsync } from "expo-file-system/legacy";
import { useLocalSearchParams, useRouter } from "expo-router";

import { colors, Icon } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { localizeUiText } from "@/constants/localization";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";

const MAX_FILE_BYTES = 12 * 1024 * 1024;

async function fileOrUriToDataUrl(
  params: { uri: string; file?: File; mimeType: string; size?: number },
): Promise<{ dataUrl: string; mimeType: string }> {
  if (params.size && params.size > MAX_FILE_BYTES) {
    throw new Error("Document is too large to scan. Please use a file under 12 MB.");
  }
  if (params.uri.startsWith("data:")) {
    return { dataUrl: params.uri, mimeType: params.mimeType };
  }
  if (params.file) {
    if (params.file.size > MAX_FILE_BYTES) {
      throw new Error("Document is too large to scan. Please use a file under 12 MB.");
    }
    const mimeType = params.file.type || params.mimeType;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(params.file!);
    });
    return { dataUrl, mimeType };
  }
  if (Platform.OS !== "web") {
    // React Native's fetch() cannot reliably read file:// or content:// picker URIs.
    const base64 = await readAsStringAsync(params.uri, { encoding: EncodingType.Base64 });
    return { dataUrl: `data:${params.mimeType};base64,${base64}`, mimeType: params.mimeType };
  }
  const response = await fetch(params.uri);
  const blob = await response.blob();
  if (blob.size > MAX_FILE_BYTES) {
    throw new Error("Document is too large to scan. Please use a file under 12 MB.");
  }
  const mimeType = blob.type || params.mimeType;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(blob);
  });
  return { dataUrl, mimeType };
}

export default function OcrScreen() {
  const { language } = useApp();
  const router = useRouter();
  const params = useLocalSearchParams<{ scheme?: string }>();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    uri: string;
    mimeType: string;
    size?: number;
    file?: File;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const extractMut = trpc.ocr.extractForm.useMutation();

  const chooseFile = (file: { name: string; uri: string; mimeType: string; size?: number; file?: File }) => {
    if (typeof file.size === "number" && file.size > MAX_FILE_BYTES) {
      setErrorMsg("Document is too large to scan. Please use a file under 12 MB.");
      return;
    }
    setErrorMsg(null);
    setSelectedFile(file);
  };

  const handlePickFromDevice = async () => {
    setErrorMsg(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/*", "application/pdf"],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        chooseFile({
          name: asset.name,
          uri: asset.uri,
          mimeType: asset.mimeType || "image/jpeg",
          size: asset.size,
          file: (asset as { file?: File }).file,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not open the document picker.");
    }
  };

  const handleOpenCamera = async () => {
    setErrorMsg(null);
    if (Platform.OS === "web" && cameraInputRef.current) {
      cameraInputRef.current.click();
      return;
    }
    await handlePickFromDevice();
  };

  const handleWebCameraChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const uri = URL.createObjectURL(file);
      chooseFile({
        name: file.name,
        uri,
        mimeType: file.type || "image/jpeg",
        size: file.size,
        file,
      });
    }
  };

  const handleExtractAndAutofill = async () => {
    if (!selectedFile) return;
    setErrorMsg(null);
    try {
      const { dataUrl, mimeType } = await fileOrUriToDataUrl(selectedFile);
      const extracted = await extractMut.mutateAsync({
        dataUrl,
        mimeType,
        fileName: selectedFile.name,
      });
      router.replace({
        pathname: "/(tabs)/autofill",
        params: {
          ...(params.scheme ? { scheme: params.scheme } : {}),
          ocrData: JSON.stringify(extracted),
        },
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "OCR extraction failed. Please try again.");
    }
  };

  const processing = extractMut.isPending;

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={10}>
            <Icon name="arrow-back" size={22} color={colors.ink} />
          </Pressable>
          <Text style={styles.headerTitle}>{localizeUiText("Scan Document", language)}</Text>
          <View style={styles.backButton} />
        </View>

        <View style={styles.body}>
          <View style={styles.iconBadge}>
            <Icon name="document-scanner" size={32} color={colors.leaf} />
          </View>
          <Text style={styles.title}>{localizeUiText("Add Document for Autofill", language)}</Text>
          <Text style={styles.subtitle}>
            {localizeUiText("Choose a document from your device or take a photo with your camera.", language)}
          </Text>

          <View style={styles.actions}>
            <Pressable onPress={handlePickFromDevice} style={styles.optionCard}>
              <View style={styles.optionIcon}>
                <Icon name="upload-file" size={24} color={colors.leaf} />
              </View>
              <View style={styles.optionTextWrap}>
                <Text style={styles.optionTitle}>{localizeUiText("Upload from Device", language)}</Text>
                <Text style={styles.optionDesc}>{localizeUiText("Select an image or PDF", language)}</Text>
              </View>
              <Icon name="chevron-right" size={20} color={colors.muted} />
            </Pressable>

            <Pressable onPress={handleOpenCamera} style={styles.optionCard}>
              <View style={styles.optionIcon}>
                <Icon name="photo-camera" size={24} color={colors.leaf} />
              </View>
              <View style={styles.optionTextWrap}>
                <Text style={styles.optionTitle}>{localizeUiText("Open Camera", language)}</Text>
                <Text style={styles.optionDesc}>{localizeUiText("Take a clear photo of your document", language)}</Text>
              </View>
              <Icon name="chevron-right" size={20} color={colors.muted} />
            </Pressable>
          </View>

          {Platform.OS === "web" ? (
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleWebCameraChange}
              style={{ display: "none" }}
            />
          ) : null}

          {selectedFile ? (
            <View style={styles.fileBanner}>
              <Icon name="check-circle" size={18} color={colors.leaf} />
              <Text style={styles.fileName} numberOfLines={1}>
                {selectedFile.name}
              </Text>
            </View>
          ) : null}

          {processing ? (
            <Text style={styles.statusText}>
              {localizeUiText("Reading document and extracting fields...", language)}
            </Text>
          ) : null}

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <Pressable
            onPress={handleExtractAndAutofill}
            disabled={!selectedFile || processing}
            style={[
              styles.primaryButton,
              (!selectedFile || processing) && styles.primaryButtonDisabled,
            ]}
          >
            {processing ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {localizeUiText("Extract & Autofill", language)}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.ink,
  },
  body: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.mist,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.ink,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    color: colors.muted,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 24,
    lineHeight: 19,
  },
  actions: {
    width: "100%",
    gap: 12,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8DF",
    gap: 12,
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.ink,
  },
  optionDesc: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  fileBanner: {
    marginTop: 18,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F2F8F3",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#CFE6D4",
  },
  fileName: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
  },
  statusText: {
    marginTop: 12,
    fontSize: 12,
    fontWeight: "600",
    color: colors.leaf,
    textAlign: "center",
  },
  errorText: {
    marginTop: 10,
    fontSize: 12,
    color: "#B42318",
    textAlign: "center",
  },
  primaryButton: {
    marginTop: 20,
    width: "100%",
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.leaf,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonDisabled: {
    opacity: 0.45,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
