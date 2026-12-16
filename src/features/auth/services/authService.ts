import { supabase } from '@/lib/supabase';
import { Profile } from '@/shared/types';
import { FunctionsHttpError, Session, User } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { siteOrigin } from '@/lib/site';
import i18n, { translateMessage } from '@/i18n';

/** Must be listed exactly in Supabase → Authentication → URL Configuration → Redirect URLs. */
export const OAUTH_NATIVE_REDIRECT = 'pinchandpage://auth-callback';

WebBrowser.maybeCompleteAuthSession();

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface SignUpCredentials extends AuthCredentials {
  username?: string;
  fullName?: string;
}

export type OAuthProvider = 'google';

export interface AuthResponse {
  user: User | null;
  session: Session | null;
  error: Error | null;
  /** Signed up, but the email address must be confirmed before signing in. */
  needsConfirmation?: boolean;
}

/** `error.name` when someone signs in before confirming their email. */
export const EMAIL_NOT_CONFIRMED = 'EmailNotConfirmed';

/** Where the link in the confirmation email sends people: the sign-in page, which signs them in. */
function confirmationRedirect(): string {
  return `${siteOrigin()}/sign-in`;
}

const supabaseHost = (process.env.EXPO_PUBLIC_SUPABASE_URL || '')
  .replace(/^https?:\/\//, '')
  .replace(/\/.*$/, '');

function connectionError(): Error {
  // Developer detail goes to the console; people get a plain message in their language.
  console.warn(
    `Can't reach Supabase${supabaseHost ? ` at ${supabaseHost}` : ''}. ` +
      'Check EXPO_PUBLIC_SUPABASE_URL in .env and make sure the project is active.'
  );
  return new Error(i18n.t('auth.errors.connection'));
}

/** Supabase Auth answers in English; turn the common ones into the app's language. */
const KNOWN_AUTH_MESSAGES: [RegExp, string][] = [
  [/invalid login credentials/i, 'auth.errors.invalidCredentials'],
  [/email not confirmed/i, 'auth.errors.emailNotConfirmed'],
  [/email rate limit exceeded/i, 'auth.errors.emailLimit'],
  [/already (been )?registered|already exists/i, 'auth.errors.alreadyRegistered'],
  [/password should be at least/i, 'auth.errors.passwordShort'],
  [/unable to validate email|invalid email/i, 'auth.errors.emailInvalid'],
];

function localizeAuthError(error: Error): Error {
  // "For security purposes, you can only request this after 39 seconds."
  const wait = error.message.match(/only request this after (\d+) seconds?/i);
  if (wait) return new Error(i18n.t('auth.errors.waitSeconds', { count: Number(wait[1]) }));
  const match = KNOWN_AUTH_MESSAGES.find(([pattern]) => pattern.test(error.message));
  if (!match) return error;
  const localized = new Error(i18n.t(match[1]));
  if (match[1] === 'auth.errors.emailNotConfirmed') localized.name = EMAIL_NOT_CONFIRMED;
  return localized;
}

function toAuthError(error: unknown, fallback: string): Error {
  if (error instanceof Error) {
    if (
      error.name === 'AuthRetryableFetchError' ||
      /network request failed|failed to fetch|fetch failed|load failed|networkerror/i.test(error.message)
    ) {
      return connectionError();
    }
    return localizeAuthError(error);
  }
  return new Error(fallback);
}

function parseOAuthRedirect(url: string): URLSearchParams {
  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  const start = hashIndex !== -1 ? hashIndex : queryIndex;
  return new URLSearchParams(start === -1 ? '' : url.substring(start + 1));
}

export function mapDbProfile(data: Record<string, any>): Profile {
  return {
    id: data.id,
    username: data.username || 'Reader',
    profilePicture: data.profile_picture || undefined,
    createdAt: data.updated_at ? new Date(data.updated_at) : new Date(),
  };
}

export const authService = {
  /**
   * Signs in with email and password.
   */
  async signIn({ email, password }: AuthCredentials): Promise<AuthResponse> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { user: null, session: null, error: toAuthError(error, 'Unable to sign in') };
      }

      return { user: data.user, session: data.session, error: null };
    } catch (err) {
      return {
        user: null,
        session: null,
        error: toAuthError(err, 'An unexpected error occurred during sign in'),
      };
    }
  },

  /**
   * Registers a new account with email and password.
   */
  async signUp({ email, password, username, fullName }: SignUpCredentials): Promise<AuthResponse> {
    try {
      const trimmedEmail = email.trim();
      const derivedUsername = username?.trim() || fullName?.trim() || trimmedEmail.split('@')[0];

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: confirmationRedirect(),
          data: {
            username: derivedUsername,
            full_name: fullName?.trim() || derivedUsername,
          },
        },
      });

      if (error) {
        return { user: null, session: null, error: toAuthError(error, 'Unable to create your account') };
      }

      if (data.user) {
        try {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            username: derivedUsername,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {
          // Handled by trigger
        }
      }

      // No session means Supabase sent a confirmation email first.
      return { user: data.user, session: data.session, error: null, needsConfirmation: !data.session };
    } catch (err) {
      return {
        user: null,
        session: null,
        error: toAuthError(err, 'An unexpected error occurred during sign up'),
      };
    }
  },

  /**
   * Sends the confirmation email again (for someone who never got it, or lost it).
   */
  async resendConfirmation(email: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: confirmationRedirect() },
      });
      return { error: error ? toAuthError(error, 'Unable to send the email') : null };
    } catch (err) {
      return { error: toAuthError(err, 'Unable to send the email') };
    }
  },

  /**
   * Social OAuth login (Google).
   */
  async signInWithOAuth(provider: OAuthProvider): Promise<AuthResponse> {
    const fail = (error: Error): AuthResponse => ({ user: null, session: null, error });
    // Native: a fixed deep link, so it matches Supabase's Redirect URLs exactly. (In a
    // development build Linking.createURL adds the dev server's address, which changes
    // with the network and then fails the allow list, sending people to the Site URL.)
    // Web: come back to the page the app is served from. Built by hand because
    // Linking.createURL('/') drops the trailing slash ("http://host:8081"), which does not
    // match a "http://host:8081/**" Redirect URL and also falls back to the Site URL.
    const redirectUrl =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}/`
        : OAUTH_NATIVE_REDIRECT;

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: Platform.OS !== 'web',
        },
      });

      if (error) {
        return fail(toAuthError(error, `Failed to sign in with ${provider}`));
      }

      if (Platform.OS === 'web') {
        // supabase-js redirected the browser and will pick up the returned
        // tokens itself (detectSessionInUrl) once we land back on the app.
        return { user: null, session: null, error: null };
      }

      if (!data?.url) {
        return fail(
          new Error(
            `Supabase returned no ${provider} authorization URL. Enable the ${provider} provider in Supabase → Authentication → Providers.`
          )
        );
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
      if (result.type !== 'success' || !result.url) {
        // User dismissed the browser sheet.
        return { user: null, session: null, error: null };
      }

      const params = parseOAuthRedirect(result.url);
      const providerError = params.get('error_description') || params.get('error');
      if (providerError) {
        return fail(new Error(providerError));
      }

      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      if (!accessToken || !refreshToken) {
        return fail(
          new Error(
            `Sign-in finished without a session. Add ${redirectUrl} to Supabase → Authentication → URL Configuration → Redirect URLs.`
          )
        );
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (sessionError) {
        return fail(toAuthError(sessionError, `Failed to sign in with ${provider}`));
      }

      return { user: sessionData.user, session: sessionData.session, error: null };
    } catch (err) {
      return fail(toAuthError(err, `Failed to sign in with ${provider}`));
    }
  },

  /**
   * Signs out the current user session.
   */
  async signOut(): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase.auth.signOut();
      return { error: error ? toAuthError(error, 'Unable to sign out') : null };
    } catch (err) {
      return {
        error: toAuthError(err, 'An unexpected error occurred during sign out'),
      };
    }
  },

  /**
   * Permanently deletes the signed-in account: the delete-account Edge Function
   * removes the user's files and the user (the database cascades the rest).
   * Afterwards the local session is dropped, since the server no longer knows it.
   */
  async deleteAccount(): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: true } });
      if (error) {
        let message = i18n.t('profile.deleteFailed');
        if (error instanceof FunctionsHttpError) {
          try {
            const body = await (error.context as Response).json();
            if (body?.error?.message) message = translateMessage(body.error.message);
          } catch {
            // Not JSON; keep the general message.
          }
        }
        return { error: new Error(message) };
      }
      await supabase.auth.signOut({ scope: 'local' });
      return { error: null };
    } catch {
      return { error: new Error(i18n.t('profile.deleteFailed')) };
    }
  },

  /**
   * Fetches the current session.
   */
  async getSession(): Promise<Session | null> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session;
    } catch {
      return null;
    }
  },

  /**
   * Fetches the profile associated with the user ID.
   */
  async getProfile(userId: string): Promise<Profile | null> {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('Error fetching profile:', error.message);
        return null;
      }

      if (!data) return null;
      return mapDbProfile(data);
    } catch (err) {
      console.warn('Error getting profile:', err);
      return null;
    }
  },

  /**
   * Updates profile fields for the authenticated user.
   */
  async updateProfile(userId: string, updates: Partial<Profile>): Promise<{ profile: Profile | null; error: Error | null }> {
    try {
      const dbUpdates: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (updates.username !== undefined) dbUpdates.username = updates.username;
      if (updates.profilePicture !== undefined) dbUpdates.profile_picture = updates.profilePicture;

      const { data, error } = await supabase
        .from('profiles')
        .update(dbUpdates)
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        return { profile: null, error };
      }

      return { profile: mapDbProfile(data), error: null };
    } catch (err) {
      return {
        profile: null,
        error: err instanceof Error ? err : new Error('Failed to update profile'),
      };
    }
  },
};
