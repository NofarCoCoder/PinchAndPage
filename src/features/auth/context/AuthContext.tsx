import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { queryClient } from '@/lib/queryClient';
import { authService, AuthCredentials, OAuthProvider, SignUpCredentials } from '../services/authService';
import { Profile } from '@/shared/types';

export interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  isInitialized: boolean;
  signIn: (credentials: AuthCredentials) => Promise<{ error: Error | null }>;
  signUp: (credentials: SignUpCredentials) => Promise<{ error: Error | null; needsConfirmation?: boolean }>;
  signInWithOAuth: (provider: OAuthProvider) => Promise<{ error: Error | null }>;
  signOut: () => Promise<{ error: Error | null }>;
  deleteAccount: () => Promise<{ error: Error | null }>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const previousUserId = useRef<string | null>(null);
  const userId = user?.id;

  // Never let one account's cached books and recipes leak into the next session.
  useEffect(() => {
    const currentUserId = userId ?? null;
    if (previousUserId.current && previousUserId.current !== currentUserId) {
      queryClient.clear();
    }
    previousUserId.current = currentUserId;
  }, [userId]);

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const userProfile = await authService.getProfile(userId);
      setProfile(userProfile);
    } catch (err) {
      console.warn('Failed to fetch profile in AuthProvider:', err);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (userId) {
      await fetchProfile(userId);
    }
  }, [userId, fetchProfile]);

  useEffect(() => {
    let isMounted = true;

    // 1. Initial session retrieval
    authService.getSession().then((initialSession) => {
      if (!isMounted) return;
      setSession(initialSession);
      setUser(initialSession?.user ?? null);
      if (initialSession?.user) {
        fetchProfile(initialSession.user.id).finally(() => {
          if (isMounted) {
            setIsLoading(false);
            setIsInitialized(true);
          }
        });
      } else {
        setIsLoading(false);
        setIsInitialized(true);
      }
    }).catch(() => {
      if (isMounted) {
        setIsLoading(false);
        setIsInitialized(true);
      }
    });

    // 2. Listen for auth state transitions
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      if (!isMounted) return;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        fetchProfile(currentSession.user.id);
      } else {
        setProfile(null);
      }
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = useCallback(async (credentials: AuthCredentials) => {
    setIsLoading(true);
    const result = await authService.signIn(credentials);
    if (!result.error && result.session) {
      setSession(result.session);
      setUser(result.user);
      if (result.user) {
        await fetchProfile(result.user.id);
      }
    }
    setIsLoading(false);
    return { error: result.error };
  }, [fetchProfile]);

  const signUp = useCallback(async (credentials: SignUpCredentials) => {
    setIsLoading(true);
    const result = await authService.signUp(credentials);
    if (!result.error && result.session) {
      setSession(result.session);
      setUser(result.user);
      if (result.user) {
        await fetchProfile(result.user.id);
      }
    }
    setIsLoading(false);
    return { error: result.error, needsConfirmation: result.needsConfirmation };
  }, [fetchProfile]);

  const signInWithOAuth = useCallback(async (provider: OAuthProvider) => {
    setIsLoading(true);
    const result = await authService.signInWithOAuth(provider);
    if (!result.error && result.session) {
      setSession(result.session);
      setUser(result.user);
      if (result.user) {
        await fetchProfile(result.user.id);
      }
    }
    setIsLoading(false);
    return { error: result.error };
  }, [fetchProfile]);

  const signOut = useCallback(async () => {
    setIsLoading(true);
    const result = await authService.signOut();
    if (!result.error) {
      setSession(null);
      setUser(null);
      setProfile(null);
    }
    setIsLoading(false);
    return result;
  }, []);

  const deleteAccount = useCallback(async () => {
    setIsLoading(true);
    const result = await authService.deleteAccount();
    if (!result.error) {
      setSession(null);
      setUser(null);
      setProfile(null);
      queryClient.clear();
    }
    setIsLoading(false);
    return result;
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      session,
      user,
      profile,
      isLoading,
      isInitialized,
      signIn,
      signUp,
      signInWithOAuth,
      signOut,
      deleteAccount,
      refreshProfile,
    }),
    [
      session,
      user,
      profile,
      isLoading,
      isInitialized,
      signIn,
      signUp,
      signInWithOAuth,
      signOut,
      deleteAccount,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
