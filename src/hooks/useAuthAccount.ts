import {useCallback, useEffect, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  auth,
  formatFirebaseAuthError,
  getFirebaseErrorCode,
  googleProvider,
} from '../lib/firebase';
import {markPresenceOffline} from '../lib/cloudSync';

export type AccountSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface AuthAccountController {
  user: User | null;
  authLoading: boolean;
  authBusy: boolean;
  authError: string | null;
  syncStatus: AccountSyncStatus;
  guestDismissedPrompt: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  continueAsGuest: () => void;
  clearAuthError: () => void;
  setSyncStatus: (status: AccountSyncStatus) => void;
}

export function useAuthAccount(): AuthAccountController {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<AccountSyncStatus>('idle');
  const [guestDismissedPrompt, setGuestDismissedPrompt] = useState(false);

  useEffect(() => {
    let active = true;

    // Handle returning mobile redirect login if popup was blocked
    getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const code = getFirebaseErrorCode(err);
      if (code && code !== 'auth/no-auth-event') {
        setAuthError(formatFirebaseAuthError(err));
      }
    });

    const unsub = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        if (!active) return;
        setUser(firebaseUser);
        setAuthLoading(false);
        if (!firebaseUser) {
          setSyncStatus('idle');
        }
      },
      () => {
        if (!active) return;
        setAuthLoading(false);
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAuthError(
        'Sem conexão para entrar com Google agora. Continue jogando offline como convidado.'
      );
      return;
    }

    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setGuestDismissedPrompt(false);
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          setAuthError(formatFirebaseAuthError(err));
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatFirebaseAuthError(redirectErr));
        }
      } else {
        setAuthError(formatFirebaseAuthError(err));
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (auth.currentUser) {
        await markPresenceOffline(auth.currentUser.uid);
      }
      await signOut(auth);
      setSyncStatus('idle');
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const continueAsGuest = useCallback(() => {
    setAuthError(null);
    setGuestDismissedPrompt(true);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return {
    user,
    authLoading,
    authBusy,
    authError,
    syncStatus,
    guestDismissedPrompt,
    signInWithGoogle,
    signOutAccount,
    continueAsGuest,
    clearAuthError,
    setSyncStatus,
  };
}
