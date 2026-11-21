import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useQuery } from '@tanstack/react-query';
import { Colors, Typography } from '@/theme';
import { useAuth } from '@/features/auth';
import { useBooks, BookFormModal, type BookFormValues } from '@/features/books';
import { recipeService, recipeCountQueryKey } from '@/features/recipes';
import { MediaImage } from '@/features/media';
import { OfflineBanner } from '@/features/cooking';
import { Book } from '@/shared/types';

export default function HomeScreen() {
  const router = useRouter();
  const { user, profile, signOut, isLoading: isAuthLoading } = useAuth();
  const { books, isLoading: isBooksLoading, createBook } = useBooks();

  const [isBookFormVisible, setIsBookFormVisible] = useState(false);

  const displayName =
    profile?.username || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Curator';

  const { data: totalRecipes = 0 } = useQuery({
    queryKey: recipeCountQueryKey(user?.id),
    queryFn: () => recipeService.countTotalRecipes(),
    enabled: !!user,
  });

  const handleCreateBook = useCallback(
    async (values: BookFormValues) => {
      const result = await createBook({
        title: values.title,
        description: values.description,
        coverImageUrl: values.coverImageUrl,
      });
      return { error: result.error };
    },
    [createBook]
  );

  const { width } = useWindowDimensions();
  // Phone: two covers per row; tablet / wide web: three or four.
  const columns = width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const tileWidth = `${100 / columns}%` as const;

  const renderBookItem = (item: Book) => (
    <View key={item.id} style={[styles.bookCell, { width: tileWidth }]}>
      <Pressable
        onPress={() => router.push(`/books/${item.id}` as any)}
        style={({ pressed }) => [styles.bookTile, pressed && styles.bookPressed]}
        accessibilityRole="button"
        accessibilityLabel={`Open cookbook ${item.title}`}
        testID={`book-tile-${item.id}`}
      >
        {item.coverImageUrl ? (
          <MediaImage
            url={item.coverImageUrl}
            style={styles.bookCover}
            contentFit="cover"
            accessibilityLabel={`Cover of ${item.title}`}
          />
        ) : (
          <View style={[styles.bookCover, styles.bookCoverBlank]}>
            <View style={styles.bookSpine} />
            <Text variant="h3" style={styles.bookCoverTitle} numberOfLines={4}>
              {item.title}
            </Text>
          </View>
        )}
        <Text variant="bodyMedium" style={styles.bookTitle} numberOfLines={2}>
          {item.title}
        </Text>
        {item.description ? (
          <Text variant="caption" style={styles.bookDescription} numberOfLines={1}>
            {item.description}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <OfflineBanner message="Offline — showing your saved shelves. Changes need a connection." />
        <View style={styles.header}>
          <Text variant="caption" style={styles.kicker}>{"THE LIBRARIAN'S DESK"}</Text>
          <Text variant="h1" style={styles.title}>Pinch & Page</Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            Your preserved culinary archive.
          </Text>
        </View>

        <Card style={styles.curatorCard}>
          <View style={styles.profileHeader}>
            <View style={styles.avatar}>
              <Text variant="h2" style={styles.avatarText}>
                {displayName.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.profileDetails}>
              <Text variant="caption" style={styles.profileRole}>CHIEF CURATOR</Text>
              <Text variant="h3" style={styles.profileName}>{displayName}</Text>
              <Text variant="bodySmall" style={styles.profileEmail}>{user?.email}</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text variant="h2" style={styles.statNumber}>
                {isBooksLoading ? '...' : books.length}
              </Text>
              <Text variant="caption" style={styles.statLabel}>COOKBOOKS</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text variant="h2" style={styles.statNumber}>
                {totalRecipes}
              </Text>
              <Text variant="caption" style={styles.statLabel}>RECIPES</Text>
            </View>
          </View>
        </Card>

        <Card style={styles.importCard}>
          <View style={styles.importText}>
            <Text variant="h3" style={styles.shelfTitle}>Add a recipe</Text>
            <Text variant="bodySmall" style={styles.shelfSubtitle}>
              From a website, a TikTok, a photo of a page, or typed in.
            </Text>
          </View>
          <Button
            label="+ Add Recipe"
            variant="primary"
            onPress={() => router.push('/import')}
            style={styles.newBookButton}
            testID="library-add-recipe"
          />
        </Card>

        <View style={styles.shelfHeader}>
          <View>
            <Text variant="h2" style={styles.shelfTitle}>The Library Shelves</Text>
            <Text variant="bodySmall" style={styles.shelfSubtitle}>
              Curated collections of recipes
            </Text>
          </View>
          <Button
            label="+ New Book"
            variant="primary"
            onPress={() => setIsBookFormVisible(true)}
            style={styles.newBookButton}
          />
        </View>

        {isBooksLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text variant="bodySmall" style={styles.loadingText}>Retrieving catalog...</Text>
          </View>
        ) : books.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <Text variant="h3" style={styles.emptyTitle}>Your Shelves Are Empty</Text>
            <Text variant="bodyMedium" style={styles.emptySubtitle}>
              Create your first cookbook to begin archiving heirloom recipes and personal favorites.
            </Text>
            <Button
              label="Bind Your First Book"
              variant="outline"
              onPress={() => setIsBookFormVisible(true)}
              style={styles.emptyActionButton}
            />
          </Card>
        ) : (
          <View style={styles.booksGrid} testID="books-grid">
            {books.map(renderBookItem)}
          </View>
        )}

        <View style={styles.actionsContainer}>
          <Button
            label="Sign Out"
            variant="ghost"
            onPress={signOut}
            isLoading={isAuthLoading}
            style={styles.signOutButton}
          />
        </View>
      </ScrollView>

      <BookFormModal
        visible={isBookFormVisible}
        mode="create"
        onClose={() => setIsBookFormVisible(false)}
        onSubmit={handleCreateBook}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
  },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.xl,
  },
  kicker: {
    color: Colors.accent,
    letterSpacing: 2,
    fontWeight: '700',
    marginBottom: Typography.spacing.xs,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
    marginBottom: Typography.spacing.xs,
  },
  subtitle: {
    color: Colors.muted,
    textAlign: 'center',
  },
  curatorCard: {
    marginBottom: Typography.spacing.xl,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    marginBottom: Typography.spacing.lg,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Colors.paper,
  },
  profileDetails: {
    flex: 1,
  },
  profileRole: {
    color: Colors.accent,
    fontWeight: '700',
    letterSpacing: 1,
  },
  profileName: {
    color: Colors.ink,
  },
  profileEmail: {
    color: Colors.muted,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Typography.spacing.md,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    color: Colors.ink,
  },
  statLabel: {
    color: Colors.muted,
    letterSpacing: 1,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: Colors.border,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Typography.spacing.md,
  },
  shelfTitle: {
    color: Colors.ink,
  },
  shelfSubtitle: {
    color: Colors.muted,
  },
  importCard: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Typography.spacing.md,
    padding: Typography.spacing.lg,
    marginBottom: Typography.spacing.xl,
  },
  importText: {
    flex: 1,
    minWidth: 200,
  },
  newBookButton: {
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.md,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.xl,
    gap: Typography.spacing.sm,
  },
  loadingText: {
    color: Colors.muted,
  },
  emptyStateCard: {
    alignItems: 'center',
    textAlign: 'center',
    paddingVertical: Typography.spacing.xl,
    marginBottom: Typography.spacing.xl,
  },
  emptyTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
  },
  emptySubtitle: {
    color: Colors.muted,
    textAlign: 'center',
    marginBottom: Typography.spacing.lg,
  },
  emptyActionButton: {
    minWidth: 180,
  },
  booksGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -Typography.spacing.sm,
    marginBottom: Typography.spacing.xl,
  },
  bookCell: {
    padding: Typography.spacing.sm,
  },
  bookTile: {
    borderRadius: 10,
  },
  bookPressed: {
    opacity: 0.85,
  },
  bookCover: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  bookCoverBlank: {
    backgroundColor: Colors.buttonSecondary,
    justifyContent: 'center',
    paddingLeft: Typography.spacing.lg,
    paddingRight: Typography.spacing.sm,
  },
  bookSpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 10,
    backgroundColor: Colors.accent,
  },
  bookCoverTitle: {
    color: Colors.ink,
  },
  bookTitle: {
    color: Colors.ink,
    fontWeight: '600',
    marginTop: Typography.spacing.sm,
  },
  bookDescription: {
    color: Colors.muted,
    marginTop: 2,
  },
  actionsContainer: {
    marginTop: Typography.spacing.md,
    alignItems: 'center',
  },
  signOutButton: {
    minWidth: 140,
  },
});
