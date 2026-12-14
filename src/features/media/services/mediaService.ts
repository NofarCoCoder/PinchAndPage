import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Alert, Linking, Platform } from "react-native";
import { uploadMedia } from "@/lib/supabase";
import i18n from "@/i18n";
import { MEDIA_LIMITS, checkVideoLimits, formatFileSize } from "../constants";

export type MediaKind = "image" | "video";

export interface PickedMedia {
  uri: string;
  kind: MediaKind;
  /** MIME type reported by the picker (important on web, where URIs are blob:). */
  mimeType?: string | null;
}

const IMAGE_TYPES: ImagePicker.MediaType[] = ["images"];
const VIDEO_TYPES: ImagePicker.MediaType[] = ["videos"];

/**
 * Web only: opens the phone's camera (or a file chooser on desktop) through a correctly
 * configured file input. expo-image-picker's web camera builds accept=",image/*" and
 * capture="camera" (neither valid), which can freeze the iPhone Safari camera in video
 * mode. Must be called straight from a tap so the browser allows the camera to open.
 */
export function captureWithWebCamera(
  kind: MediaKind,
): Promise<(PickedMedia & { fileSize?: number }) | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = kind === "image" ? "image/*" : "video/*";
    input.setAttribute("capture", "environment");
    input.style.position = "fixed";
    input.style.opacity = "0";
    input.style.pointerEvents = "none";
    input.style.width = "1px";
    input.style.height = "1px";
    document.body.appendChild(input);

    let settled = false;
    const finish = (value: (PickedMedia & { fileSize?: number }) | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(value);
    };
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      finish(
        file
          ? {
              uri: URL.createObjectURL(file),
              kind,
              mimeType: file.type || null,
              fileSize: file.size,
            }
          : null,
      );
    });
    input.addEventListener("cancel", () => finish(null));
    input.click();
  });
}

function askToContinue(title: string, message: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: i18n.t("media.notNow"), style: "cancel", onPress: () => resolve(false) },
        { text: i18n.t("media.continue"), onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

function showSettingsAlert(title: string, message: string) {
  Alert.alert(title, message, [
    { text: i18n.t("media.notNow"), style: "cancel" },
    {
      text: i18n.t("media.openSettings"),
      onPress: () => {
        Linking.openSettings().catch(() => {});
      },
    },
  ]);
}

async function ensureLibraryPermission(): Promise<boolean> {
  if (Platform.OS === "web") return true;

  const current = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (current.granted) return true;

  if (!current.canAskAgain) {
    showSettingsAlert(
      i18n.t("media.photoOffTitle"),
      i18n.t("media.photoOffText"),
    );
    return false;
  }

  const proceed = await askToContinue(
    i18n.t("media.photoAskTitle"),
    i18n.t("media.photoAskText"),
  );
  if (!proceed) return false;

  const requested = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return requested.granted;
}

async function ensureCameraPermission(): Promise<boolean> {
  if (Platform.OS === "web") return true;

  const current = await ImagePicker.getCameraPermissionsAsync();
  if (current.granted) return true;

  if (!current.canAskAgain) {
    showSettingsAlert(
      i18n.t("media.cameraOffTitle"),
      i18n.t("media.cameraOffText"),
    );
    return false;
  }

  const proceed = await askToContinue(
    i18n.t("media.cameraAskTitle"),
    i18n.t("media.cameraAskText"),
  );
  if (!proceed) return false;

  const requested = await ImagePicker.requestCameraPermissionsAsync();
  return requested.granted;
}

export async function pickImageFromLibrary(): Promise<PickedMedia | null> {
  if (!(await ensureLibraryPermission())) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: IMAGE_TYPES,
    allowsEditing: false,
    quality: 1,
  });
  if (result.canceled || !result.assets[0]) return null;

  const asset = result.assets[0];
  if (asset.fileSize && asset.fileSize > MEDIA_LIMITS.imageMaxSourceBytes) {
    throw new Error(
      i18n.t("media.photoTooBig", {
        size: formatFileSize(asset.fileSize),
        max: formatFileSize(MEDIA_LIMITS.imageMaxSourceBytes),
      }),
    );
  }

  return { uri: asset.uri, kind: "image", mimeType: asset.mimeType };
}

/** Lets the person choose several photos at once (for example the pages of one recipe). */
export async function pickImagesFromLibrary(
  limit: number,
): Promise<PickedMedia[]> {
  if (!(await ensureLibraryPermission())) return [];

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: IMAGE_TYPES,
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
    quality: 1,
  });
  if (result.canceled) return [];

  const tooLarge = result.assets.find(
    (asset) =>
      asset.fileSize && asset.fileSize > MEDIA_LIMITS.imageMaxSourceBytes,
  );
  if (tooLarge?.fileSize) {
    throw new Error(
      i18n.t("media.photosTooBig", {
        size: formatFileSize(tooLarge.fileSize),
        max: formatFileSize(MEDIA_LIMITS.imageMaxSourceBytes),
      }),
    );
  }
  return result.assets.slice(0, limit).map((asset) => ({
    uri: asset.uri,
    kind: "image" as const,
    mimeType: asset.mimeType,
  }));
}

export async function takePhotoWithCamera(): Promise<PickedMedia | null> {
  if (Platform.OS === "web") {
    const photo = await captureWithWebCamera("image");
    return photo
      ? { uri: photo.uri, kind: "image", mimeType: photo.mimeType }
      : null;
  }
  if (!(await ensureCameraPermission())) return null;

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: IMAGE_TYPES,
    allowsEditing: false,
    quality: 1,
  });
  if (result.canceled || !result.assets[0]) return null;

  return {
    uri: result.assets[0].uri,
    kind: "image",
    mimeType: result.assets[0].mimeType,
  };
}

export async function pickVideoFromLibrary(): Promise<PickedMedia | null> {
  if (!(await ensureLibraryPermission())) return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: VIDEO_TYPES,
    allowsEditing: false,
  });
  if (result.canceled || !result.assets[0]) return null;

  const asset = result.assets[0];

  return validateVideo(asset);
}

/**
 * Records a short clip with the camera. Recording stops automatically at the
 * length limit, so the size check is a safety net for very high bitrates.
 */
export async function recordVideoWithCamera(): Promise<PickedMedia | null> {
  if (Platform.OS === "web") {
    const clip = await captureWithWebCamera("video");
    if (!clip) return null;
    return validateVideo({
      uri: clip.uri,
      mimeType: clip.mimeType,
      fileSize: clip.fileSize,
    } as ImagePicker.ImagePickerAsset);
  }
  if (!(await ensureCameraPermission())) return null;

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: VIDEO_TYPES,
    allowsEditing: false,
    videoMaxDuration: Math.floor(MEDIA_LIMITS.videoMaxDurationMs / 1000),
    videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
  });
  if (result.canceled || !result.assets[0]) return null;

  return validateVideo(result.assets[0]);
}

function validateVideo(asset: ImagePicker.ImagePickerAsset): PickedMedia {
  const tooLong = checkVideoLimits({
    durationMs: asset.duration,
    bytes: asset.fileSize,
  });
  if (tooLong) throw new Error(tooLong);
  return { uri: asset.uri, kind: "video", mimeType: asset.mimeType };
}

/**
 * Resizes and re-compresses a photo before upload. Falls back to the original
 * file if the platform cannot manipulate the image.
 */
export async function compressImage(
  uri: string,
  maxDimension: number = MEDIA_LIMITS.imageMaxDimension,
): Promise<string> {
  try {
    const context = ImageManipulator.manipulate(uri, {
      maxWidth: maxDimension,
      maxHeight: maxDimension,
    });
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({
      compress: MEDIA_LIMITS.imageCompressQuality,
      format: SaveFormat.JPEG,
    });
    return saved.uri;
  } catch {
    return uri;
  }
}

/**
 * Compresses (images only) and uploads a picked file, returning its stored URL.
 */
export async function prepareAndUpload(
  media: PickedMedia,
  folder: string,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  if (media.kind === "image") {
    const compressed = await compressImage(media.uri);
    const wasCompressed = compressed !== media.uri;
    return uploadMedia(compressed, "image", folder, {
      onProgress,
      mimeType: wasCompressed ? "image/jpeg" : media.mimeType,
    });
  }
  return uploadMedia(media.uri, "video", folder, {
    onProgress,
    mimeType: media.mimeType,
  });
}
