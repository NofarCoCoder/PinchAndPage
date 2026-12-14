import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ShelfSort, ShelfView } from '../utils/shelf';

const STORAGE_KEY = 'pinchandpage.shelf';

export interface ShelfPrefs {
  sort: ShelfSort;
  view: ShelfView;
}

const DEFAULTS: ShelfPrefs = { sort: 'mine', view: 'grid' };

/** How the person likes their shelf (sort and view), remembered on the device. */
export function useShelfPrefs(): [ShelfPrefs, (changes: Partial<ShelfPrefs>) => void] {
  const [prefs, setPrefs] = useState<ShelfPrefs>(DEFAULTS);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const saved = JSON.parse(raw) as Partial<ShelfPrefs>;
        setPrefs((current) => ({
          sort: saved.sort === 'mine' || saved.sort === 'newest' || saved.sort === 'title' ? saved.sort : current.sort,
          view: saved.view === 'grid' || saved.view === 'list' ? saved.view : current.view,
        }));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const update = (changes: Partial<ShelfPrefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...changes };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  };

  return [prefs, update];
}

export type RecipeView = 'list' | 'contents' | 'squares';
const RECIPE_VIEW_KEY = 'pinchandpage.recipeView';

/** How a cookbook shows its recipes (list, contents page or squares), remembered on the device. */
export function useRecipeView(): [RecipeView, (view: RecipeView) => void] {
  const [view, setView] = useState<RecipeView>('list');
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(RECIPE_VIEW_KEY)
      .then((saved) => {
        if (active && (saved === 'list' || saved === 'contents' || saved === 'squares')) setView(saved);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const update = (next: RecipeView) => {
    setView(next);
    AsyncStorage.setItem(RECIPE_VIEW_KEY, next).catch(() => undefined);
  };
  return [view, update];
}
