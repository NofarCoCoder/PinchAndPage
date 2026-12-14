import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Share } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Colors, themedStyles } from '@/theme';
import { tapFeedback } from '@/lib/haptics';
import { showMessage } from '@/lib/dialogs';
import { shareService, type ShareKind } from '../services/shareService';
import { shareUrl } from '../services/shareLinks';

/** Copies text on the website; true when it worked. */
async function copyOnWeb(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * A round share button: makes (or reuses) the link for this cookbook or recipe
 * and opens the phone's share sheet. On a computer the link is copied.
 */
export function ShareButton({ kind, targetId, title, tone = 'plain' }: { kind: ShareKind; targetId: string; title: string; tone?: 'plain' | 'onPhoto' }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const share = async () => {
    tapFeedback();
    setBusy(true);
    try {
      const url = shareUrl(await shareService.linkFor(kind, targetId));
      const message = t(kind === 'book' ? 'share.messageBook' : 'share.messageRecipe', { title, url });
      if (Platform.OS !== 'web') {
        await Share.share({ message, url });
      } else if (typeof navigator !== 'undefined' && 'share' in navigator) {
        await navigator.share({ title, text: message, url }).catch(() => undefined);
      } else {
        showMessage(t('share.copiedTitle'), (await copyOnWeb(url)) ? t('share.copiedText') : url);
      }
    } catch {
      showMessage(t('share.failedTitle'), t('share.failedText'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable
      onPress={share}
      disabled={busy}
      style={({ pressed }) => [styles.button, tone === 'onPhoto' && styles.onPhoto, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={t(kind === 'book' ? 'share.shareBook' : 'share.shareRecipe')}
      hitSlop={6}
      testID={`share-${kind}`}
    >
      {busy ? (
        <ActivityIndicator size="small" color={Colors.accent} />
      ) : (
        <Ionicons name={Platform.OS === 'ios' ? 'share-outline' : 'share-social-outline'} size={20} color={Colors.accent} />
      )}
    </Pressable>
  );
}

const styles = themedStyles((Colors) => ({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.fill,
  },
  onPhoto: {
    backgroundColor: Colors.glassStrong,
  },
  pressed: {
    opacity: 0.6,
  },
}));
