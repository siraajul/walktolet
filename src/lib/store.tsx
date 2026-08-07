import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { type Alert, alertNotificationBody, matchesAlert } from '@/lib/alerts';
import { LISTINGS as SEED, type Listing } from '@/lib/listings';
import { notifyNow } from '@/lib/notify';
import { readJson, writeJson } from '@/lib/storage';

/**
 * App state: owner accounts, their listings, and first-run status.
 *
 * Everything is device-local. That is a deliberate MVP boundary, not an
 * oversight — it makes the whole owner flow demonstrable today, and the
 * screens talk only to these actions, so swapping in a real backend later
 * touches this file rather than the UI.
 */
export type Owner = {
  id: string;
  name: string;
  /** Empty for Google accounts until the owner adds one for listings. */
  phone: string;
  /** Present only for Google sign-in. */
  email?: string;
  picture?: string;
  createdAt: string;
};

type Persisted = {
  onboarded: boolean;
  owners: Owner[];
  sessionId: string | null;
  listings: Listing[];
  /** Tenant standing searches. Deliberately not tied to an account — a renter
   *  should be able to watch an area without signing up for anything. */
  alerts: Alert[];
};

const KEY = 'app-state';

function initial(): Persisted {
  return {
    onboarded: false,
    owners: [],
    sessionId: null,
    listings: SEED.map((listing) => ({
      ...listing,
      status: 'available' as const,
      createdAt: '2026-08-01T00:00:00.000Z',
    })),
    alerts: [],
  };
}

/**
 * Fills in anything missing from a previously persisted state.
 *
 * State written by an older build will not have fields added since — `alerts`
 * did not exist until standing searches shipped — and reading those straight
 * back would hand components `undefined` where they expect an array. Every new
 * top-level field must get a default here.
 */
function hydrate(stored: Partial<Persisted>): Persisted {
  const defaults = initial();

  return {
    onboarded: stored.onboarded ?? defaults.onboarded,
    owners: stored.owners ?? defaults.owners,
    sessionId: stored.sessionId ?? defaults.sessionId,
    listings: stored.listings ?? defaults.listings,
    alerts: stored.alerts ?? defaults.alerts,
  };
}

type StoreValue = {
  ready: boolean;
  onboarded: boolean;
  owner: Owner | null;
  listings: Listing[];
  /** Only listings still on the market — what renters should ever see. */
  availableListings: Listing[];
  myListings: Listing[];

  completeOnboarding: () => void;
  signUp: (name: string, phone: string) => { ok: boolean; error?: string };
  signIn: (phone: string) => { ok: boolean; error?: string };
  /** Creates or restores an account from a Google profile, then signs in. */
  signInWithGoogle: (profile: { name: string; email: string; picture?: string }) => void;
  signOut: () => void;
  addListing: (listing: Omit<Listing, 'id' | 'ownerId' | 'status' | 'createdAt'>) => Listing | null;
  setListingStatus: (id: string, status: 'available' | 'rented') => void;
  removeListing: (id: string) => void;
  /** Owner re-affirms the flat is still free, resetting its staleness clock. */
  confirmStillAvailable: (id: string) => void;

  /** Where the map should fly next, set by search. Transient, never persisted. */
  focus: { label: string; lat: number; lng: number } | null;
  setFocus: (focus: { label: string; lat: number; lng: number } | null) => void;

  alerts: Alert[];
  addAlert: (alert: Omit<Alert, 'id' | 'createdAt' | 'notifiedIds'>) => Alert;
  removeAlert: (id: string) => void;
  /** Listings matching an alert that the tenant has not been shown yet. */
  matchesForAlert: (alert: Alert) => Listing[];
};

const StoreContext = createContext<StoreValue | null>(null);

function normalisePhone(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(initial);
  const [ready, setReady] = useState(false);
  const [focus, setFocus] = useState<{ label: string; lat: number; lng: number } | null>(null);

  // Hydrate once on mount. Reading is synchronous, but doing it in an effect
  // keeps the first render from blocking on disk.
  useEffect(() => {
    setState(hydrate(readJson<Partial<Persisted>>(KEY, {})));
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) writeJson(KEY, state);
  }, [ready, state]);

  const owner = useMemo(
    () => state.owners.find((candidate) => candidate.id === state.sessionId) ?? null,
    [state.owners, state.sessionId]
  );

  const completeOnboarding = useCallback(() => {
    setState((prev) => ({ ...prev, onboarded: true }));
  }, []);

  const signUp = useCallback((name: string, phone: string) => {
    const trimmedName = name.trim();
    const digits = normalisePhone(phone);

    if (trimmedName.length < 2) return { ok: false, error: 'Enter your name.' };
    if (digits.length < 11) return { ok: false, error: 'Enter an 11-digit mobile number.' };

    let error: string | undefined;

    setState((prev) => {
      if (prev.owners.some((candidate) => normalisePhone(candidate.phone) === digits)) {
        error = 'That number already has an account. Sign in instead.';
        return prev;
      }

      const account: Owner = {
        id: `o_${digits}`,
        name: trimmedName,
        phone: digits,
        createdAt: new Date().toISOString(),
      };

      return { ...prev, owners: [...prev.owners, account], sessionId: account.id };
    });

    return error ? { ok: false, error } : { ok: true };
  }, []);

  const signIn = useCallback((phone: string) => {
    const digits = normalisePhone(phone);
    let error: string | undefined;

    setState((prev) => {
      const account = prev.owners.find(
        (candidate) => normalisePhone(candidate.phone) === digits
      );

      if (!account) {
        error = 'No account for that number yet.';
        return prev;
      }

      return { ...prev, sessionId: account.id };
    });

    return error ? { ok: false, error } : { ok: true };
  }, []);

  const signInWithGoogle = useCallback<StoreValue['signInWithGoogle']>((profile) => {
    const id = `g_${profile.email.toLowerCase()}`;

    setState((prev) => {
      const existing = prev.owners.find((candidate) => candidate.id === id);
      if (existing) return { ...prev, sessionId: id };

      const account: Owner = {
        id,
        name: profile.name,
        phone: '',
        email: profile.email,
        picture: profile.picture,
        createdAt: new Date().toISOString(),
      };

      return { ...prev, owners: [...prev.owners, account], sessionId: id };
    });
  }, []);

  const signOut = useCallback(() => {
    setState((prev) => ({ ...prev, sessionId: null }));
  }, []);

  const addListing = useCallback<StoreValue['addListing']>(
    (draft) => {
      if (!state.sessionId) return null;

      const listing: Listing = {
        ...draft,
        id: `l_${Date.now()}`,
        ownerId: state.sessionId,
        status: 'available',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => {
        // Fire every matching tenant alert as the listing goes live. Doing it
        // here rather than in the screen means any future posting path (import,
        // bulk upload, backend sync) notifies too.
        const hits = prev.alerts.filter(
          (alert) => matchesAlert(alert, listing) && !alert.notifiedIds.includes(listing.id)
        );

        hits.forEach((alert) => {
          notifyNow(`New to-let near ${alert.label}`, alertNotificationBody(alert, listing), {
            listingId: listing.id,
          }).catch(() => {
            // A missing notification permission must never block publishing.
          });
        });

        return {
          ...prev,
          listings: [listing, ...prev.listings],
          alerts: prev.alerts.map((alert) =>
            hits.some((hit) => hit.id === alert.id)
              ? { ...alert, notifiedIds: [...alert.notifiedIds, listing.id] }
              : alert
          ),
        };
      });

      return listing;
    },
    [state.sessionId]
  );

  const setListingStatus = useCallback<StoreValue['setListingStatus']>((id, status) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((listing) =>
        listing.id === id ? { ...listing, status } : listing
      ),
    }));
  }, []);

  const confirmStillAvailable = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((listing) =>
        listing.id === id
          ? { ...listing, confirmedAt: new Date().toISOString(), status: 'available' as const }
          : listing
      ),
    }));
  }, []);

  const addAlert = useCallback<StoreValue['addAlert']>((draft) => {
    const alert: Alert = {
      ...draft,
      id: `a_${Date.now()}`,
      createdAt: new Date().toISOString(),
      notifiedIds: [],
    };

    setState((prev) => ({ ...prev, alerts: [alert, ...prev.alerts] }));
    return alert;
  }, []);

  const removeAlert = useCallback((id: string) => {
    setState((prev) => ({ ...prev, alerts: prev.alerts.filter((alert) => alert.id !== id) }));
  }, []);

  const removeListing = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.filter((listing) => listing.id !== id),
    }));
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      onboarded: state.onboarded,
      owner,
      listings: state.listings,
      availableListings: state.listings.filter((listing) => listing.status !== 'rented'),
      myListings: owner
        ? state.listings.filter((listing) => listing.ownerId === owner.id)
        : [],
      completeOnboarding,
      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      addListing,
      setListingStatus,
      removeListing,
      confirmStillAvailable,
      focus,
      setFocus,
      alerts: state.alerts,
      addAlert,
      removeAlert,
      matchesForAlert: (alert: Alert) =>
        state.listings.filter((listing) => matchesAlert(alert, listing)),
    }),
    [
      ready,
      state.onboarded,
      state.listings,
      owner,
      completeOnboarding,
      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      addListing,
      setListingStatus,
      removeListing,
      confirmStillAvailable,
      focus,
      state.alerts,
      addAlert,
      removeAlert,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside <StoreProvider>');
  return value;
}
