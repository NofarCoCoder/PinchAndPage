import { shareTokenFrom } from '../services/shareLinks';
import { rememberAfterSignIn, takeAfterSignIn } from '@/features/auth/pendingRedirect';

const token = 'a'.repeat(40);

describe('shareTokenFrom', () => {
  it('finds the token in a website link, a phone link, or a bare path', () => {
    expect(shareTokenFrom(`https://pinch-and-page.netlify.app/share/${token}`)).toBe(token);
    expect(shareTokenFrom(`pinchandpage://share/${token}`)).toBe(token);
    expect(shareTokenFrom(`  /share/${token}?ref=x `)).toBe(token);
  });
  it('ignores anything else', () => {
    expect(shareTokenFrom('https://example.com/recipe/123')).toBeNull();
    expect(shareTokenFrom('/share/not-a-token')).toBeNull();
    expect(shareTokenFrom(`https://evil.example/share/${token}x`)).toBeNull();
  });
});

describe('after sign-in', () => {
  it('comes back to a shared link once', () => {
    rememberAfterSignIn(`/share/${token}`);
    expect(takeAfterSignIn()).toBe(`/share/${token}`);
    expect(takeAfterSignIn()).toBeNull();
  });
  it('never remembers other addresses, so a crafted link cannot redirect elsewhere', () => {
    rememberAfterSignIn('https://evil.example');
    rememberAfterSignIn('/books/123');
    expect(takeAfterSignIn()).toBeNull();
  });
});
