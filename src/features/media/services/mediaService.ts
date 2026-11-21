import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert, Linking, Platform } from 'react-native';
import { uploadMedia } from '@/lib/supabase';
import { MEDIA_LIMITS, checkVideoLimits, formatFileSize } from '../constants';

export type MediaKind = 'image' | 'video';

export interface PickedMedia {
  uri: string;
  kind: MediaKind;
  /** MIME type reported by the picker (important on web, where URIs are blob:). */
  mimeType?: string | null;
}

const IMAGE_TYPES: ImagePicker.MediaType[] = ['images'];
const VIDEO_TYPES: ImagePicker.MediaType[] = ['videos'];

function askToContinue(title: string, message: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Continue', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}

function showSettingsAlert(title: string, message: string) {
  Alert.alert(title, message, [
    { text: 'Not now', style: 'cancel' },
    {
      text: 'Open Settings',
      onPress: () => {
        Linking.openSettings().catch(() => {});
      },
    },
  ]);
}

async function ensureLibraryPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  const current = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (current.granted) return true;

  if (!current.canAskAgain) {
    showSettingsAlert(
      'Photo access is off',
      'Open Settings and allow photo access so you can attach pictures to recipes and cookbooks.'
    );
    return false;
  }

  const proceed = await askToContinue(
    'Allow photo access?',
    'Pinch & Page needs your photo library so you can attach pictures to recipes and cookbook covers. You pick one photo at a time and nothing else is read.'
  );
  if (!proceed) return false;

  const requested = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return requested.granted;
}

async function ensureCameraPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  const current = await ImagePicker.getCameraPermissionsAsync();
  if (current.granted) return true;

  if (!current.canAskAgain) {
    showSettingsAlert(
      'Camera access is off',
      'Open Settings and allow camera access to photograph recipes and cookbook covers.'
    );
    return false;
  }

  const proceed = await askToContinue(
    'Allow camera access?',
    'Pinch & Page uses the camera only when you choose to photograph a recipe or cookbook cover. Photos stay in your own library.'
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
      `That photo is ${formatFileSize(asset.fileSize)}. Choose one under ${formatFileSize(MEDIA_LIMITS.imageMaxSourceBytes)}.`
    );
  }

  return { uri: asset.uri, kind: 'image', mimeType: asset.mimeType };
}

/** Lets the person choose several photos at once (for example the pages of one recipe). */
export async function pickImagesFromLibrary(limit: number): Promise<PickedMedia[]> {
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
    (asset) => asset.fileSize && asset.fileSize > MEDIA_LIMITS.imageMaxSourceBytes
  );
  if (tooLarge?.fileSize) {
    throw new Error(
      `One photo is ${formatFileSize(tooLarge.fileSize)}. Choose photos under ${formatFileSize(MEDIA_LIMITS.imageMaxSourceBytes)}.`
    );
  }
  return result.assets.slice(0, limit).map((asset) => ({
    uri: asset.uri,
    kind: 'image' as const,
    mimeType: asset.mimeType,
  }));
}

export async function takePhotoWithCamera(): Promise<PickedMedia | null> {
  if (!(await ensureCameraPermission())) return null;

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: IMAGE_TYPES,
    allowsEditing: false,
    quality: 1,
  });
  if (result.canceled || !result.assets[0]) return null;

  return { uri: result.assets[0].uri, kind: 'image', mimeType: result.assets[0].mimeType };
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
  const tooLong = checkVideoLimits({ durationMs: asset.duration, bytes: asset.fileSize });
  if (tooLong) throw new Error(tooLong);
  return { uri: asset.uri, kind: 'video', mimeType: asset.mimeType };
}

/**
 * Resizes and re-compresses a photo before upload. Falls back to the original
 * file if the platform cannot manipulate the image.
 */
export async function compressImage(
  uri: string,
  maxDimension: number = MEDIA_LIMITS.imageMaxDimension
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
  onProgress?: (fraction: number) => void
): Promise<string> {
  if (media.kind === 'image') {
    const compressed = await compressImage(media.uri);
    const wasCompressed = compressed !== media.uri;
    return uploadMedia(compressed, 'image', folder, {
      onProgress,
      mimeType: wasCompressed ? 'image/jpeg' : media.mimeType,
    });
  }
  return uploadMedia(media.uri, 'video', folder, { onProgress, mimeType: media.mimeType });
}
