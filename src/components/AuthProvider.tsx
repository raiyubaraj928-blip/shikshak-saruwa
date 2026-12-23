import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ADMIN_EMAILS, auth, googleProvider, testConnection } from '../lib/firebase';
import { isInQuotaCooldown } from '../utils/cache';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  signingIn: boolean;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    try {
      const checkedKey = 'shikshak_db_checked_ts_v2';
      const lastChecked = Number(window.localStorage.getItem(checkedKey) || '0');
      const dayMs = 24 * 60 * 60 * 1000;
      if (!isInQuotaCooldown() && Date.now() - lastChecked > dayMs) {
        window.localStorage.setItem(checkedKey, String(Date.now()));
        void testConnection();
      }
    } catch {
      // Ignore storage access errors
    }
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'लगइन विन्डो बन्द गरियो।'
          : 'Google लगइन गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।';
      return { ok: false, error: msg };
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified || !user.email) return false;
    return ADMIN_EMAILS.includes(user.email.toLowerCase());
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      isAdmin,
      signingIn,
      signInWithGoogle,
      signOutUser,
    }),
    [user, authReady, isAdmin, signingIn, signInWithGoogle, signOutUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
