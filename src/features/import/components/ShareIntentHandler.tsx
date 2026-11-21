import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { useAuth } from '@/features/auth';
import { importDraftStore } from '../services/importDraftStore';
import { MAX_IMPORT_PAGES } from '../services/importService';
import { findSharedUrl } from '../utils/sharedUrl';

/**
 * Opens the right import screen when a link or recipe photos are shared into the
 * app from another app (Safari, TikTok, Photos…). Waits until someone is signed in.
 * Renders nothing; it only reacts to the share.
 */
export function ShareIntentHandler() {
  const router = useRouter();
  const { session } = useAuth();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();

  useEffect(() => {
    if (!hasShareIntent || !session) return;

    const images = (shareIntent.files ?? []).filter((file) => file.mimeType?.startsWith('image/'));
    const url = findSharedUrl(shareIntent.webUrl, shareIntent.text);

    if (images.length > 0) {
      importDraftStore.setSharedPhotos(
        images.slice(0, MAX_IMPORT_PAGES).map((file) => ({
          uri: file.path,
          kind: 'image' as const,
          mimeType: file.mimeType,
        }))
      );
      router.push('/import/photo');
    } else if (url) {
      router.push({ pathname: '/import/link', params: { url } });
    }
    resetShareIntent();
  }, [hasShareIntent, shareIntent, session, router, resetShareIntent]);

  return null;
}
