import React, { useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui/Text";
import { MediaImage } from "@/features/media";
import { Colors, themedStyles } from "@/theme";
import type { Book } from "@/shared/types";
import { coverFontStyle, resolveCover } from "../utils/cover";
import { BookmarkRibbon } from "./Bookmark";

export interface BookCoverProps {
  book: Pick<Book, "id" | "title" | "coverImageUrl" | "coverStyle" | "bookmark"> & {
    isFavorite?: boolean;
  };
  style?: StyleProp<ViewStyle>;
  /** Show a small heart in the corner for favorite cookbooks. */
  showFavorite?: boolean;
  testID?: string;
}

/**
 * A cookbook cover as its owner designed it: cloth color, title font, a photo
 * across the whole cover, framed on the cloth or across the top, and a short
 * line of text. Lettering scales with the cover, so the same component draws
 * shelf covers, the cookbook header and the designer's preview.
 */
export function BookCover({
  book,
  style,
  showFavorite,
  testID,
}: BookCoverProps) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const cover = resolveCover(book);
  const onLayout = (event: LayoutChangeEvent) =>
    setWidth(Math.round(event.nativeEvent.layout.width));

  const titleSize = Math.max(11, Math.min(34, width * 0.1));
  const textSize = Math.max(8, Math.round(titleSize * 0.48));
  const titleStyle = [coverFontStyle(cover.font, titleSize), styles.title];
  const lineStyle = [
    coverFontStyle(
      cover.font === "handwritten" ? "handwritten" : "modern",
      textSize,
    ),
    styles.line,
  ];

  // Thumbnails (list rows) are too small to letter; their title sits beside them.
  const tiny = width > 0 && width < 80;
  const lettering = (ink: string, rules: boolean) =>
    tiny ? null : (
      <>
        {rules ? (
          <View style={[styles.rule, { backgroundColor: cover.trim }]} />
        ) : null}
        <Text
          style={[titleStyle, { color: ink }]}
          numberOfLines={4}
          testID={testID ? `${testID}-title` : undefined}
        >
          {book.title}
        </Text>
        {cover.text ? (
          <Text style={[lineStyle, { color: ink }]} numberOfLines={2}>
            {cover.text}
          </Text>
        ) : null}
        {rules ? (
          <View style={[styles.rule, { backgroundColor: cover.trim }]} />
        ) : null}
      </>
    );

  const photo = (photoStyle: StyleProp<ViewStyle>) => (
    <MediaImage
      url={book.coverImageUrl}
      style={photoStyle as never}
      contentFit="cover"
      accessibilityLabel={t("library.coverOf", { title: book.title })}
    />
  );

  return (
    <View
      style={[styles.cover, { backgroundColor: cover.color }, style]}
      onLayout={onLayout}
      testID={testID}
    >
      {cover.photo === "full" ? (
        <>
          {photo(StyleSheet.absoluteFill)}
          {cover.titleOnCover ? (
            <>
              {/* A soft dark fade at the bottom keeps the lettering readable on any photo. */}
              <View style={styles.scrim} pointerEvents="none">
                <View style={[styles.scrimBand, { opacity: 0.18 }]} />
                <View style={[styles.scrimBand, { opacity: 0.36 }]} />
                <View style={[styles.scrimBand, { flex: 2, opacity: 0.55 }]} />
              </View>
              <View style={styles.photoLettering}>
                {lettering(Colors.ivory, false)}
              </View>
            </>
          ) : null}
        </>
      ) : cover.photo === "top" ? (
        <>
          {photo(styles.topPhoto)}
          <View style={[styles.seam, { backgroundColor: cover.trim }]} />
          <View style={styles.bottomLettering}>
            {lettering(cover.ink, false)}
          </View>
        </>
      ) : (
        // Cloth: a frame, with the photo in a window when there is one.
        <View style={[styles.frame, { borderColor: cover.trim }]}>
          {cover.photo === "framed" ? (
            <View style={[styles.window, { borderColor: cover.trim }]}>
              {photo(StyleSheet.absoluteFill)}
            </View>
          ) : null}
          {lettering(cover.ink, cover.photo !== "framed")}
        </View>
      )}
      {/* A darker strip at the binding edge. */}
      <View style={styles.spine} pointerEvents="none" />
      {/* The owner's ribbon peeks out of the top of the book. */}
      {book.bookmark ? <BookmarkRibbon color={book.bookmark.color} size="cover" style={styles.ribbon} /> : null}
      {showFavorite && book.isFavorite ? (
        <View
          style={styles.heart}
          accessibilityLabel={t("library.favoriteBadge")}
          testID={testID ? `${testID}-favorite` : undefined}
        >
          <Ionicons name="heart" size={13} color={Colors.ivory} />
        </View>
      ) : null}
    </View>
  );
}

const styles = themedStyles((_colors, Shadows) => ({
  ribbon: {
    end: "22%",
  },
  cover: {
    width: "100%",
    aspectRatio: 3 / 4,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    overflow: "hidden",
    boxShadow: Shadows.book,
  },
  title: {
    textAlign: "center",
  },
  line: {
    textAlign: "center",
    opacity: 0.85,
  },
  rule: {
    width: 24,
    height: 1,
  },
  frame: {
    flex: 1,
    marginVertical: "7%",
    marginEnd: "7%",
    marginStart: "11%",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: "7%",
  },
  window: {
    width: "86%",
    aspectRatio: 1,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 2,
  },
  topPhoto: {
    width: "100%",
    height: "58%",
  },
  seam: {
    height: 2,
    width: "100%",
  },
  bottomLettering: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: "9%",
    paddingStart: "12%",
  },
  scrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "55%",
  },
  scrimBand: {
    flex: 1,
    backgroundColor: "#000000",
  },
  photoLettering: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    gap: 4,
    paddingHorizontal: "9%",
    paddingStart: "12%",
    paddingBottom: "10%",
  },
  spine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    start: 0,
    width: "3.5%",
    backgroundColor: "rgba(0, 0, 0, 0.18)",
  },
  heart: {
    position: "absolute",
    top: 8,
    end: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(23, 26, 38, 0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
}));
