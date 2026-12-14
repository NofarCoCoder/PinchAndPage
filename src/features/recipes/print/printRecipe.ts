// Printing a recipe, or saving it as a PDF.
//  * iPhone/Android: expo-print opens the system print sheet, or writes a PDF
//    that the share sheet can save to Files, send, or open in another app.
//  * Web: the page is printed from a hidden frame; the browser's print dialog
//    also offers "Save as PDF".
// expo-print and expo-sharing are native modules: an older development build
// without them gets a clear message instead of a crash.
import { Platform } from 'react-native';
import { getFixedT } from 'i18next';
import { isVideoUrl } from '@/features/media';
import { parseStorageUrl, resolveMediaUrl } from '@/lib/supabase';
import type { Recipe } from '@/shared/types';
import { displayRecipeTime } from '@/lib/time';
import { tagLabel } from '../tags/TagList';
import { recipeDirection, recipeToHtml } from './recipeHtml';
import { hasNativeModule } from '@/lib/nativeModules';

export type ExportMode = 'print' | 'pdf';

export class PrintUnavailableError extends Error {}

/** Reads an image into a data: URL, so the page doesn't depend on loading it later. */
async function imageAsDataUrl(url: string): Promise<string | undefined> {
  try {
    const loadable = parseStorageUrl(url) ? await resolveMediaUrl(url) : url;
    const response = await fetch(loadable);
    if (!response.ok) return loadable;
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

/** The printable page, with labels in the recipe's own language (Hebrew recipe → Hebrew page). */
export async function buildRecipePage(recipe: Recipe, bookTitle?: string): Promise<string> {
  const direction = recipeDirection(recipe);
  const t = getFixedT(direction === 'rtl' ? 'he' : 'en');
  const time = displayRecipeTime(recipe.prepTime, t);
  const difficulty = recipe.difficulty ? t(`difficulty.${recipe.difficulty}`) : '';
  const photoUrl = recipe.mediaUrls?.find((url) => !isVideoUrl(url));
  return recipeToHtml(recipe, {
    direction,
    photo: photoUrl ? await imageAsDataUrl(photoUrl) : undefined,
    labels: {
      ingredients: t('reader.ingredients'),
      method: t('reader.method'),
      from: bookTitle ? t('print.from', { book: bookTitle }) : undefined,
      meta: [time, difficulty].filter(Boolean).join(', ') || undefined,
      tags: (recipe.tags ?? []).map((tag) => tagLabel(t, tag)),
    },
  });
}

/** A file name people recognise: "Shakshuka.pdf". */
export function pdfFileName(title: string): string {
  const clean = title.replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${clean || 'Recipe'}.pdf`;
}

function printOnWeb(html: string): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0;';
    frame.srcdoc = html;
    frame.onload = async () => {
      const win = frame.contentWindow;
      if (!win) return resolve();
      // Wait for the web fonts, or a second at most, so the page prints in the right typeface.
      await Promise.race([win.document.fonts?.ready, new Promise((r) => setTimeout(r, 1000))]);
      win.focus();
      win.print();
      setTimeout(() => {
        frame.remove();
        resolve();
      }, 500);
    };
    document.body.appendChild(frame);
  });
}

/** Opens the print sheet, or saves the recipe as a PDF and opens the share sheet. */
export async function exportRecipe(recipe: Recipe, mode: ExportMode, bookTitle?: string): Promise<void> {
  const html = await buildRecipePage(recipe, bookTitle);

  if (Platform.OS === 'web') {
    await printOnWeb(html);
    return;
  }

  if (!hasNativeModule('ExpoPrint') || !hasNativeModule('ExpoSharing')) {
    throw new PrintUnavailableError('expo-print or expo-sharing is not in this build');
  }
  let Print: typeof import('expo-print');
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- native module; may be missing in an old build
    Print = require('expo-print');
  } catch {
    throw new PrintUnavailableError('expo-print is not in this build');
  }

  // iPhone and iPad ignore the page's CSS margins, so the white border is given here
  // too (in points: 54 pt is about 19 mm, 64 pt about 23 mm), matching PRINT_MARGIN_MM.
  const margins = { top: 64, bottom: 64, left: 54, right: 54 };
  if (mode === 'print') {
    await Print.printAsync({ html, margins });
    return;
  }

  const { uri } = await Print.printToFileAsync({ html, margins });
  let fileUri = uri;
  try {
    // Give the PDF the recipe's name instead of a random one.
    if (!hasNativeModule('FileSystem')) throw new Error('expo-file-system is not in this build');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const named = new File(Paths.cache, pdfFileName(recipe.title));
    if (named.exists) named.delete();
    await new File(uri).move(named);
    fileUri = named.uri;
  } catch {
    // Keep the generated name.
  }

  let Sharing: typeof import('expo-sharing');
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Sharing = require('expo-sharing');
  } catch {
    throw new PrintUnavailableError('expo-sharing is not in this build');
  }
  await Sharing.shareAsync(fileUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: recipe.title });
}
