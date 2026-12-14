import { mapDbBook } from '../services/bookService';
import { BookFormSchema } from '../components/BookFormModal';
import { mapDbProfile } from '@/features/auth/services/authService';

describe('mapDbBook', () => {
  it('maps snake_case columns and nulls', () => {
    expect(
      mapDbBook({
        id: 'b1',
        title: 'Desserts',
        description: null,
        cover_image_url: 'https://x/c.jpg',
        owner_id: 'u1',
        created_at: '2026-11-01T00:00:00Z',
      })
    ).toEqual({
      id: 'b1',
      title: 'Desserts',
      description: undefined,
      coverImageUrl: 'https://x/c.jpg',
      coverStyle: undefined,
      isFavorite: false,
      position: undefined,
      ownerId: 'u1',
      createdAt: new Date('2026-11-01T00:00:00Z'),
    });
  });

  it('reads favorites, order and the cover design, dropping fields it does not understand', () => {
    const book = mapDbBook({
      id: 'b2',
      title: 'Soups',
      owner_id: 'u1',
      is_favorite: true,
      position: 3,
      cover_style: { color: '#263B73', font: 'handwritten', photo: 'sideways', text: 'Winter' },
    });
    expect(book.isFavorite).toBe(true);
    expect(book.position).toBe(3);
    expect(book.coverStyle).toEqual({ color: '#263B73', font: 'handwritten', text: 'Winter' });
  });
});

describe('BookFormSchema', () => {
  it('requires a title with a friendly message', () => {
    const result = BookFormSchema.safeParse({ title: '   ' });
    expect(result.success).toBe(false);
    expect(result.success ? '' : result.error.issues[0].message).toBe('Give this cookbook a title.');
  });

  it('accepts a title with optional description and cover', () => {
    expect(BookFormSchema.safeParse({ title: "Grandpa's Traditional" }).success).toBe(true);
    expect(
      BookFormSchema.safeParse({ title: 'Desserts', description: 'Sweet things', coverImageUrl: 'https://x/c.jpg' })
        .success
    ).toBe(true);
  });
});

describe('mapDbProfile', () => {
  it('falls back to a friendly name when the username is empty', () => {
    expect(mapDbProfile({ id: 'u1', username: null }).username).toBe('Reader');
    expect(mapDbProfile({ id: 'u1', username: 'nofar', profile_picture: 'p.jpg' })).toMatchObject({
      username: 'nofar',
      profilePicture: 'p.jpg',
    });
  });
});
