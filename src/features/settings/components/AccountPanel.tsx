import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Colors } from '@/theme';
import { authService, useAuth } from '@/features/auth';
import { useBooks } from '@/features/books';
import { recipeService, recipeCountQueryKey } from '@/features/recipes';
import { confirmAction } from '@/lib/dialogs';

import { styles } from './AccountPanel.styles';
/** The person's display name, falling back to their email name. */
export function useDisplayName(): string {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  return profile?.username || user?.user_metadata?.full_name || user?.email?.split('@')[0] || t('library.defaultName');
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** The side menu's top: the person's monogram, name, email and library counts, on sapphire. */
export function ProfileHeader() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const displayName = useDisplayName();
  const { books, isLoading: isBooksLoading } = useBooks();
  const { data: totalRecipes } = useQuery({
    queryKey: recipeCountQueryKey(user?.id),
    queryFn: () => recipeService.countTotalRecipes(),
    enabled: !!user,
  });
  return (
    <View style={styles.header} testID="profile-bookplate">
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
      </View>
      <Text variant="h2" style={styles.headerName} numberOfLines={2} testID="profile-name">
        {displayName}
      </Text>
      <Text variant="bodySmall" style={styles.headerEmail} numberOfLines={1}>
        {user?.email}
      </Text>
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{isBooksLoading ? '–' : books.length}</Text>
          <Text variant="caption" style={styles.statLabel}>
            {t('library.statBooks')}
          </Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{totalRecipes ?? '–'}</Text>
          <Text variant="caption" style={styles.statLabel}>
            {t('library.statRecipes')}
          </Text>
        </View>
      </View>
    </View>
  );
}

function RowIcon({ name }: { name: IconName }) {
  return (
    <View style={styles.rowIcon}>
      <Ionicons name={name} size={18} color={Colors.accent} />
    </View>
  );
}

/**
 * The side menu's rows: profile (name, email), app settings, sign out, and
 * delete account at the very bottom behind an explicit second step.
 */
export function AccountPanel({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { t } = useTranslation();
  const { user, signOut, deleteAccount, refreshProfile, isLoading } = useAuth();
  const displayName = useDisplayName();
  const { i18n } = useTranslation();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [savingName, setSavingName] = useState(false);

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>();

  const startEditing = () => {
    setNameDraft(displayName);
    setNameError(undefined);
    setEditingName(true);
  };

  const saveName = async () => {
    const name = nameDraft.trim();
    if (!name) {
      setNameError(t('profile.nameRequired'));
      return;
    }
    if (!user) return;
    setSavingName(true);
    const { error } = await authService.updateProfile(user.id, { username: name });
    setSavingName(false);
    if (error) {
      setNameError(t('profile.nameSaveFailed'));
      return;
    }
    await refreshProfile();
    setEditingName(false);
  };

  const handleSignOut = async () => {
    const confirmed = await confirmAction({
      title: t('profile.signOutTitle'),
      message: t('profile.signOutMessage'),
      confirmLabel: t('profile.signOut'),
      destructive: true,
    });
    if (confirmed) await signOut();
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(undefined);
    const { error } = await deleteAccount();
    setDeleting(false);
    if (error) setDeleteError(error.message);
  };

  return (
    <View>
      {/* Profile */}
      <Text variant="bodySmall" style={styles.sectionTitle} accessibilityRole="header">
        {t('profile.profileSection')}
      </Text>
      <View style={styles.group}>
        {editingName ? (
          <View style={styles.editRow}>
            <TextField
              label={t('profile.nameLabel')}
              placeholder={t('profile.namePlaceholder')}
              value={nameDraft}
              onChangeText={setNameDraft}
              onSubmitEditing={saveName}
              autoCapitalize="words"
              error={nameError}
              testID="profile-name-input"
            />
            <View style={styles.editActions}>
              <Button label={t('common.cancel')} variant="ghost" onPress={() => setEditingName(false)} />
              <Button
                label={t('profile.saveName')}
                variant="primary"
                onPress={saveName}
                isLoading={savingName}
                testID="profile-name-save"
              />
            </View>
          </View>
        ) : (
          <Pressable
            onPress={startEditing}
            accessibilityRole="button"
            accessibilityLabel={t('profile.editName')}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            testID="profile-edit-name"
          >
            <RowIcon name="person-outline" />
            <Text variant="bodyMedium" style={styles.rowLabel}>
              {t('profile.nameLabel')}
            </Text>
            <Text variant="bodyMedium" style={styles.rowValue} numberOfLines={1}>
              {displayName}
            </Text>
            <Ionicons name="pencil" size={16} color={Colors.accent} />
          </Pressable>
        )}
        <View style={styles.separator} />
        <View style={styles.row}>
          <RowIcon name="mail-outline" />
          <Text variant="bodyMedium" style={styles.rowLabel}>
            {t('profile.emailLabel')}
          </Text>
          <Text variant="bodyMedium" style={styles.rowValue} numberOfLines={1}>
            {user?.email}
          </Text>
        </View>
      </View>

      {/* App */}
      <Text variant="bodySmall" style={[styles.sectionTitle, styles.sectionGap]} accessibilityRole="header">
        {t('menu.appSection')}
      </Text>
      <View style={styles.group}>
        <Pressable
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel={t('settings.open')}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          testID="menu-settings"
        >
          <RowIcon name="color-palette-outline" />
          <Text variant="bodyMedium" style={styles.rowLabel}>
            {t('settings.title')}
          </Text>
          <Text variant="bodyMedium" style={styles.rowValue} numberOfLines={1}>
            {t('settings.summary')}
          </Text>
          <Ionicons name={i18n.language.startsWith('he') ? 'chevron-back' : 'chevron-forward'} size={18} color={Colors.muted} />
        </Pressable>
      </View>

      {/* Account actions */}
      <View style={[styles.group, styles.sectionGap]}>
        <Pressable
          onPress={handleSignOut}
          disabled={isLoading}
          accessibilityRole="button"
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          testID="profile-sign-out"
        >
          <RowIcon name="log-out-outline" />
          <Text variant="bodyMedium" style={[styles.rowLabel, styles.signOutText]}>
            {t('profile.signOut')}
          </Text>
        </Pressable>
      </View>

      {confirmingDelete ? (
        <View style={styles.dangerBox} testID="profile-delete-confirm">
          <Text variant="bodySmall" style={styles.dangerText}>
            {t('profile.deleteWarning')}
          </Text>
          {deleteError ? (
            <Text variant="bodySmall" style={styles.errorText}>
              {deleteError}
            </Text>
          ) : null}
          <View style={styles.editActions}>
            <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirmingDelete(false)} />
            <Pressable
              onPress={handleDelete}
              disabled={deleting}
              accessibilityRole="button"
              style={({ pressed }) => [styles.dangerButton, (pressed || deleting) && styles.rowPressedDanger]}
              testID="profile-delete-final"
            >
              <Text variant="bodyMedium" style={styles.dangerButtonText}>
                {deleting ? t('common.loading') : t('profile.deleteConfirm')}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={() => setConfirmingDelete(true)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.deleteLink, pressed && styles.rowPressed]}
          testID="profile-delete-account"
        >
          <Ionicons name="trash-outline" size={16} color={Colors.error} />
          <Text variant="bodySmall" style={styles.deleteLinkText}>
            {t('profile.deleteAccount')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
