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
  type Alert,
  alertNotificationBody,
  claimOrphanAlerts,
  matchesAlert,
} from '@/lib/alerts';
import { LISTINGS as SEED, type Listing } from '@/lib/listings';
import { notifyNow } from '@/lib/notify';
import { readJson, writeJson } from '@/lib/storage';

/**
 * App state: accounts, listings, saved flats, alerts and first-run status.
 *
 * Everything is device-local. That is a deliberate MVP boundary, not an
 * oversight — it makes the whole flow demonstrable today, and the screens talk
 * only to these actions, so swapping in a real backend later touches this file
 * rather than the UI.
 */

/**
 * One account covers both sides of the market. A person letting out the top
 * floor is usually renting somewhere themselves, and splitting them into two
 * account types would mean two sign-ups for one human.
 */
export type Account = {
  id: string;
  name: string;
  /** Empty for Google accounts until they add one to publish a listing. */
  phone: string;
  /** Present only for Google sign-in. */
  email?: string;
  picture?: string;
  createdAt: string;
};

/** A flat a renter starred, to compare later or walk past on the way home. */
export type SavedFlat = {
  userId: string;
  listingId: string;
  savedAt: string;
};

type Persisted = {
  onboarded: boolean;
  accounts: Account[];
  sessionId: string | null;
  listings: Listing[];
  /** Standing searches, one owner each — see the note on Alert.userId. */
  alerts: Alert[];
  saved: SavedFlat[];
};

const KEY = 'app-state';

function initial(): Persisted {
  return {
    onboarded: false,
    accounts: [],
    sessionId: null,
    listings: SEED.map((listing) => ({
      ...listing,
      status: 'available' as const,
      createdAt: '2026-08-01T00:00:00.000Z',
    })),
    alerts: [],
    saved: [],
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
function hydrate(stored: Legacy): Persisted {
  const defaults = initial();

  return {
    onboarded: stored.onboarded ?? defaults.onboarded,
    // `owners` was the field name while only landlords had accounts. Testers
    // are already carrying state written under it, so read it as a fallback
    // rather than silently signing them out.
    accounts: stored.accounts ?? stored.owners ?? defaults.accounts,
    sessionId: stored.sessionId ?? defaults.sessionId,
    listings: stored.listings ?? defaults.listings,
    alerts: stored.alerts ?? defaults.alerts,
    saved: stored.saved ?? defaults.saved,
  };
}

/** Shapes written by earlier builds, kept only so hydrate can read them. */
type Legacy = Partial<Persisted> & { owners?: Account[] };

type StoreValue = {
  ready: boolean;
  onboarded: boolean;
  account: Account | null;
  listings: Listing[];
  /** Only listings still on the market — what renters should ever see. */
  availableListings: Listing[];
  myListings: Listing[];
  /** Flats the signed-in renter starred, newest first. */
  savedListings: Listing[];
  isSaved: (listingId: string) => boolean;
  /** Stars or unstars a flat. No-op when signed out. */
  toggleSaved: (listingId: string) => void;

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

  /** The signed-in renter's standing searches. Empty when signed out. */
  alerts: Alert[];
  /** Null when signed out — an alert has to belong to someone to be delivered. */
  addAlert: (alert: Omit<Alert, 'id' | 'userId' | 'createdAt' | 'notifiedIds'>) => Alert | null;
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

  const account = useMemo(
    () => state.accounts.find((candidate) => candidate.id === state.sessionId) ?? null,
    [state.accounts, state.sessionId]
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
      if (prev.accounts.some((candidate) => normalisePhone(candidate.phone) === digits)) {
        error = 'That number already has an account. Sign in instead.';
        return prev;
      }

      const created: Account = {
        id: `u_${digits}`,
        name: trimmedName,
        phone: digits,
        createdAt: new Date().toISOString(),
      };

      return {
        ...prev,
        accounts: [...prev.accounts, created],
        sessionId: created.id,
        alerts: claimOrphanAlerts(prev.alerts, created.id),
      };
    });

    return error ? { ok: false, error } : { ok: true };
  }, []);

  const signIn = useCallback((phone: string) => {
    const digits = normalisePhone(phone);
    let error: string | undefined;

    setState((prev) => {
      const found = prev.accounts.find(
        (candidate) => normalisePhone(candidate.phone) === digits
      );

      if (!found) {
        error = 'No account for that number yet.';
        return prev;
      }

      return {
        ...prev,
        sessionId: found.id,
        alerts: claimOrphanAlerts(prev.alerts, found.id),
      };
    });

    return error ? { ok: false, error } : { ok: true };
  }, []);

  const signInWithGoogle = useCallback<StoreValue['signInWithGoogle']>((profile) => {
    const id = `g_${profile.email.toLowerCase()}`;

    setState((prev) => {
      const alerts = claimOrphanAlerts(prev.alerts, id);
      const existing = prev.accounts.find((candidate) => candidate.id === id);
      if (existing) return { ...prev, sessionId: id, alerts };

      const created: Account = {
        id,
        name: profile.name,
        phone: '',
        email: profile.email,
        picture: profile.picture,
        createdAt: new Date().toISOString(),
      };

      return { ...prev, accounts: [...prev.accounts, created], sessionId: id, alerts };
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

  const addAlert = useCallback<StoreValue['addAlert']>(
    (draft) => {
      if (!state.sessionId) return null;

      const alert: Alert = {
        ...draft,
        id: `a_${Date.now()}`,
        userId: state.sessionId,
        createdAt: new Date().toISOString(),
        notifiedIds: [],
      };

      setState((prev) => ({ ...prev, alerts: [alert, ...prev.alerts] }));
      return alert;
    },
    [state.sessionId]
  );

  const removeAlert = useCallback((id: string) => {
    setState((prev) => ({ ...prev, alerts: prev.alerts.filter((alert) => alert.id !== id) }));
  }, []);

  const removeListing = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.filter((listing) => listing.id !== id),
      // A star pointing at a deleted flat would render as a blank row.
      saved: prev.saved.filter((entry) => entry.listingId !== id),
    }));
  }, []);

  const toggleSaved = useCallback(
    (listingId: string) => {
      if (!state.sessionId) return;
      const userId = state.sessionId;

      setState((prev) => {
        const already = prev.saved.some(
          (entry) => entry.userId === userId && entry.listingId === listingId
        );

        return {
          ...prev,
          saved: already
            ? prev.saved.filter(
                (entry) => !(entry.userId === userId && entry.listingId === listingId)
              )
            : [{ userId, listingId, savedAt: new Date().toISOString() }, ...prev.saved],
        };
      });
    },
    [state.sessionId]
  );

  const mySaved = useMemo(
    () => (account ? state.saved.filter((entry) => entry.userId === account.id) : []),
    [state.saved, account]
  );

  // Newest star first, and a flat the owner has since deleted simply drops out.
  const savedListings = useMemo(
    () =>
      mySaved
        .map((entry) => state.listings.find((listing) => listing.id === entry.listingId))
        .filter((listing): listing is Listing => Boolean(listing)),
    [mySaved, state.listings]
  );

  const myAlerts = useMemo(
    () => (account ? state.alerts.filter((alert) => alert.userId === account.id) : []),
    [state.alerts, account]
  );

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      onboarded: state.onboarded,
      account,
      listings: state.listings,
      availableListings: state.listings.filter((listing) => listing.status !== 'rented'),
      myListings: account
        ? state.listings.filter((listing) => listing.ownerId === account.id)
        : [],
      savedListings,
      isSaved: (listingId: string) => mySaved.some((entry) => entry.listingId === listingId),
      toggleSaved,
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
      alerts: myAlerts,
      addAlert,
      removeAlert,
      matchesForAlert: (alert: Alert) =>
        state.listings.filter((listing) => matchesAlert(alert, listing)),
    }),
    [
      ready,
      state.onboarded,
      state.listings,
      account,
      savedListings,
      mySaved,
      toggleSaved,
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
      myAlerts,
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
