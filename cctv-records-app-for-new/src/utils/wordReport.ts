import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { API_BASE_URL } from "../api/apiClient";

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const safeFileName = (siteName?: string): string => {
  const base = (siteName || "Site")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${base || "Site"}_IC_Checklist.docx`;
};

export interface WordDownloadResult {
  success: boolean;
  message?: string;
  uri?: string;
}

/**
 * Downloads the site's Word document checklist (.docx) and hands it to the
 * OS share sheet, so the user can open it in Microsoft Word, save to Files, or share it.
 */
export const downloadSiteWordReport = async (
  siteId: string,
  siteName?: string,
): Promise<WordDownloadResult> => {
  try {
    const token = await AsyncStorage.getItem("access_token");
    if (!token) {
      return { success: false, message: "You are not signed in." };
    }

    const dir = FileSystem.cacheDirectory;
    if (!dir) {
      return { success: false, message: "No writable storage available." };
    }

    const url = `${API_BASE_URL.replace(/\/$/, "")}/reports/sites/${siteId}/word`;
    const target = `${dir}${safeFileName(siteName)}`;

    const result = await FileSystem.downloadAsync(url, target, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (result.status === 401 || result.status === 403) {
      await FileSystem.deleteAsync(target, { idempotent: true });
      return {
        success: false,
        message: "You do not have permission to download this report.",
      };
    }
    if (result.status !== 200) {
      await FileSystem.deleteAsync(target, { idempotent: true });
      return {
        success: false,
        message: `Word report request failed (HTTP ${result.status}).`,
      };
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(result.uri, {
        mimeType: DOCX_MIME,
        dialogTitle: "Share Word Checklist",
        UTI: "org.openxmlformats.wordprocessingml.document",
      });
      return { success: true, uri: result.uri };
    }

    return {
      success: true,
      uri: result.uri,
      message: "Word checklist saved to the app's files.",
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message ?? "Could not download the Word checklist.",
    };
  }
};
