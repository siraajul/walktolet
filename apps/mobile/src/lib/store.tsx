import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Alert as Dialog } from 'react-native';

import type { Change, Flat, Mine, NewFlat, Person, SavedSearch, Session } from '@walktolet/core/api';

import {
  type Alert,
  alertNotificationBody,
  matchesAlert,
  notificationKey,
} from '@/lib/alerts';
import { currentSession, keepSession, Refused, request } from '@/lib/api';
import { useCommunity } from '@/lib/community';
import { readableError } from '@/lib/errors';
import { type Filters, matchesFilters, NO_FILTERS } from '@/lib/filters';
import { type Listing, LISTINGS } from '@/lib/listings';
import { notifyNow } from '@/lib/notify';
import { placeName } from '@/lib/places';
import { reportedGone } from '@/lib/still-free';
import { readJson, writeJson } from '@/lib/storage';
import { t } from '@/lib/i18n';

/**
 * App state, backed by our own API.
 *
 * Screens call actions here and never touch the network directly. Two things
 * deliberately stay on the handset: whether onboarding has been seen, and
 * which alert has already told this device about which flat. Neither is worth
 * a round trip and neither means anything on another phone.
 */
export type Account = Person;

export type Result = { ok: boolean; error?: string };

const DEVICE_KEY = 'device';

type DeviceState = {
  onboarded: boolean;
  /** `${alertId}:${listingId}` pairs already surfaced on this handset. */
  notified: string[];
  filters: Filters;
};

function initialDevice(): DeviceState {
  return { onboarded: false, notified: [], filters: NO_FILTERS };
}

function hydrateDevice(stored: Partial<DeviceState>): DeviceState {
  const defaults = initialDevice();
  return {
    onboarded: stored.onboarded ?? defaults.onboarded,
    notified: stored.notified ?? defaults.notified,
    // Spread so a filter added in a later version starts at its default.
    filters: { ...defaults.filters, ...stored.filters },
  };
}

type StoreValue = {
  ready: boolean;
  onboarded: boolean;
  account: Account | null;
  /** True while a network read is in flight, for pull-to-refresh affordances. */
  loading: boolean;
  /** Last network failure, so a screen can say so instead of showing nothing. */
  error: string | null;

  listings: Listing[];
  availableListings: Listing[];
  /** Available flats that pass the renter's filters — what the map shows. */
  matchingListings: Listing[];
  /** Development only: the server is unreachable and these are the sample flats. */
  usingSamples: boolean;
  myListings: Listing[];
  savedListings: Listing[];
  isSaved: (listingId: string) => boolean;
  toggleSaved: (listingId: string) => Promise<void>;

  refresh: () => Promise<void>;
  completeOnboarding: () => void;

  filters: Filters;
  setFilters: (patch: Partial<Filters>) => void;

  signUp: (name: string, email: string, password: string) => Promise<Result>;
  signIn: (email: string, password: string) => Promise<Result>;
  /** Takes Google's token, not a profile: the server asks Google whose it is. */
  signInWithGoogle: (accessToken: string) => Promise<Result>;
  signOut: () => Promise<void>;
  updateProfile: (patch: { name?: string; phone?: string }) => Promise<Result>;

  /** Creates the building pin if this is a new one, then the flat on it. */
  addListing: (draft: NewFlat) => Promise<{ id: string } | null>;
  setListingStatus: (id: string, status: 'available' | 'rented') => Promise<void>;
  removeListing: (id: string) => Promise<void>;
  confirmStillAvailable: (id: string) => Promise<void>;

  focus: { label: string; lat: number; lng: number } | null;
  setFocus: (focus: { label: string; lat: number; lng: number } | null) => void;

  alerts: Alert[];
  addAlert: (alert: Omit<SavedSearch, 'id' | 'createdAt'>) => Promise<Alert | null>;
  removeAlert: (id: string) => Promise<void>;
  matchesForAlert: (alert: Alert) => Listing[];
};

const StoreContext = createContext<StoreValue | null>(null);

/** Null once the server no longer knows this phone, so it can ask to sign in. */
async function loadMine(): Promise<Mine | null> {
  if (!currentSession()) return null;
  try {
    return await request<Mine>('GET', '/me');
  } catch (failure) {
    if (failure instanceof Refused && failure.status === 401) return null;
    throw failure;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  /**
   * Read on first render rather than in an effect. The file read is
   * synchronous, so an effect only bought a second render pass on every cold
   * start — and a frame in which the app believes nobody has onboarded.
   */
  const [device, setDevice] = useState<DeviceState>(() =>
    hydrateDevice(readJson<Partial<DeviceState>>(DEVICE_KEY, {}))
  );
  const { anchor, gone } = useCommunity();
  const [account, setAccount] = useState<Account | null>(() => currentSession()?.account ?? null);
  const [listings, setListings] = useState<Flat[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usingSamples, setUsingSamples] = useState(false);
  const [focus, setFocus] = useState<{ label: string; lat: number; lng: number } | null>(null);

  // Persisting is a write to an external system, which is what effects are
  // for. Skipped on the first pass: it would rewrite what was just read.
  const firstWrite = useRef(true);

  useEffect(() => {
    if (firstWrite.current) {
      firstWrite.current = false;
      return;
    }
    writeJson(DEVICE_KEY, device);
  }, [device]);

  const forget = useCallback(() => {
    keepSession(null);
    setAccount(null);
    setSaved([]);
    setAlerts([]);
  }, []);

  const refresh = useCallback(async () => {
    const asked = currentSession();
    setLoading(true);
    try {
      const [open, mine] = await Promise.all([request<Flat[]>('GET', '/flats'), loadMine()]);
      // Someone signed in or out meanwhile, and that started its own refresh.
      if (currentSession()?.token !== asked?.token) return;

      if (asked && mine) {
        keepSession({ token: asked.token, account: mine.account });
        setAccount(mine.account);
        setSaved(mine.saved);
        setAlerts(mine.alerts);
      } else if (asked) {
        forget();
      }

      // The map's list holds only open flats. An owner also needs their rented ones.
      const shown = new Set(open.map((flat) => flat.id));
      setListings([...open, ...(mine?.flats ?? []).filter((flat) => !shown.has(flat.id))]);
      setUsingSamples(false);
      setError(null);
    } catch (failure) {
      // Keep whatever was already on screen: a stale map beats a blank one to
      // someone standing on a road with one bar of signal.
      setError(readableError(failure, t('Could not reach the server.')));

      // With no server there is nothing to design or test against, so a
      // development build falls back to the fixture. Never in a release: a
      // renter must not be sent across the city to a flat that is not real.
      if (__DEV__) {
        setListings((prev) => {
          if (prev.length) return prev;
          setUsingSamples(true);
          return LISTINGS;
        });
      }
    } finally {
      setLoading(false);
    }
  }, [forget]);

  useEffect(() => {
    // Asking the server is the work, and the state it sets comes after it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh().then(() => setReady(true));
  }, [refresh]);

  /**
   * Tells the renter about flats that match a standing alert.
   *
   * This runs on the client because nothing sends push yet. It is still an
   * improvement on the device-local version: the listings being matched now
   * come from every owner, not only ones posted on this handset.
   */
  useEffect(() => {
    if (!ready || !alerts.length) return;

    const fresh: string[] = [];

    for (const alert of alerts) {
      for (const listing of listings) {
        const key = notificationKey(alert.id, listing.id);
        if (device.notified.includes(key) || fresh.includes(key)) continue;
        if (!matchesAlert(alert, listing)) continue;

        fresh.push(key);
        notifyNow(t('New to-let near {area}', { area: placeName(alert.label) }), alertNotificationBody(alert, listing), {
          listingId: listing.id,
        }).catch(() => {
          // A missing notification permission must never break the screen.
        });
      }
    }

    if (!fresh.length) return;

    // Queued rather than set inline: this effect reacts to listings arriving,
    // and writing state straight from its body cascades a render for every
    // batch of matches.
    const timer = setTimeout(
      () => setDevice((prev) => ({ ...prev, notified: [...prev.notified, ...fresh] })),
      0
    );
    return () => clearTimeout(timer);
  }, [ready, alerts, listings, device.notified]);

  const completeOnboarding = useCallback(() => {
    setDevice((prev) => ({ ...prev, onboarded: true }));
  }, []);

  const setFilters = useCallback((patch: Partial<Filters>) => {
    setDevice((prev) => ({ ...prev, filters: { ...prev.filters, ...patch } }));
  }, []);

  const enter = useCallback(
    async (path: string, form: object): Promise<Result> => {
      try {
        const session = await request<Session>('POST', path, form);
        keepSession(session);
        setAccount(session.account);
        void refresh();
        return { ok: true };
      } catch (failure) {
        return { ok: false, error: readableError(failure) };
      }
    },
    [refresh]
  );

  const signUp = useCallback<StoreValue['signUp']>(
    (name, email, password) => enter('/auth/sign-up', { name, email, password }),
    [enter]
  );
  const signIn = useCallback<StoreValue['signIn']>(
    (email, password) => enter('/auth/sign-in', { email, password }),
    [enter]
  );
  const signInWithGoogle = useCallback<StoreValue['signInWithGoogle']>(
    (accessToken) => enter('/auth/google', { accessToken }),
    [enter]
  );

  const signOut = useCallback(async () => {
    // Sent with the session this phone is about to drop. Without a signal it
    // is still dropped here, and expires on the server by itself.
    void request('POST', '/auth/sign-out').catch(() => {});
    forget();
    await refresh();
  }, [forget, refresh]);

  const updateProfile = useCallback<StoreValue['updateProfile']>(async (patch) => {
    try {
      setAccount(await request<Person>('PATCH', '/me', patch));
      return { ok: true };
    } catch (failure) {
      return { ok: false, error: readableError(failure) };
    }
  }, []);

  const addListing = useCallback<StoreValue['addListing']>(
    async (draft) => {
      try {
        const added = await request<{ id: string }>('POST', '/flats', draft);
        await refresh();
        return added;
      } catch (failure) {
        setError(readableError(failure, t('Could not publish the listing.')));
        return null;
      }
    },
    [refresh]
  );

  /** Said out loud when it fails: the owner believes the flat is off the map. */
  const change = useCallback(
    async (work: Promise<void>) => {
      try {
        await work;
      } catch (failure) {
        Dialog.alert(t('That didn’t save'), readableError(failure));
      }
      await refresh();
    },
    [refresh]
  );

  const setListingStatus = useCallback<StoreValue['setListingStatus']>(
    (id, status) => change(request('PATCH', `/flats/${id}`, { change: status satisfies Change })),
    [change]
  );
  const confirmStillAvailable = useCallback(
    (id: string) => change(request('PATCH', `/flats/${id}`, { change: 'confirmed' satisfies Change })),
    [change]
  );
  const removeListing = useCallback((id: string) => change(request('DELETE', `/flats/${id}`)), [change]);

  const toggleSaved = useCallback(
    async (listingId: string) => {
      if (!account) return;

      const already = saved.includes(listingId);

      // Move the star immediately; a shortlist toggle that waits on a round
      // trip feels broken on a slow connection.
      setSaved((prev) => (already ? prev.filter((id) => id !== listingId) : [listingId, ...prev]));

      try {
        await request(already ? 'DELETE' : 'PUT', `/me/saved/${listingId}`);
      } catch (failure) {
        setSaved((prev) => (already ? [listingId, ...prev] : prev.filter((id) => id !== listingId)));
        setError(readableError(failure));
      }
    },
    [account, saved]
  );

  const addAlert = useCallback<StoreValue['addAlert']>(async (draft) => {
    try {
      const alert = await request<SavedSearch>('POST', '/me/alerts', draft);
      setAlerts((prev) => [alert, ...prev]);
      return alert;
    } catch (failure) {
      setError(readableError(failure, t('Could not save the alert.')));
      return null;
    }
  }, []);

  const removeAlert = useCallback(
    async (id: string) => {
      setAlerts((prev) => prev.filter((alert) => alert.id !== id));
      await change(request('DELETE', `/me/alerts/${id}`));
    },
    [change]
  );

  const savedListings = useMemo(
    () =>
      saved
        .map((id) => listings.find((listing) => listing.id === id))
        .filter((listing): listing is Listing => Boolean(listing)),
    [saved, listings]
  );

  const availableListings = useMemo(
    () => listings.filter((listing) => listing.status !== 'rented' && !reportedGone(listing, gone)),
    [listings, gone]
  );

  const matchingListings = useMemo(
    () => availableListings.filter((listing) => matchesFilters(listing, device.filters, anchor)),
    [availableListings, device.filters, anchor]
  );

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      onboarded: device.onboarded,
      account,
      loading,
      error,

      listings,
      availableListings,
      matchingListings,
      usingSamples,
      myListings: account ? listings.filter((listing) => listing.ownerId === account.id) : [],
      savedListings,
      isSaved: (listingId: string) => saved.includes(listingId),
      toggleSaved,

      refresh,
      completeOnboarding,

      filters: device.filters,
      setFilters,

      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      updateProfile,

      addListing,
      setListingStatus,
      removeListing,
      confirmStillAvailable,

      focus,
      setFocus,

      alerts,
      addAlert,
      removeAlert,
      matchesForAlert: (alert: Alert) =>
        listings.filter((listing) => matchesAlert(alert, listing)),
    }),
    [
      ready,
      device.onboarded,
      device.filters,
      setFilters,
      availableListings,
      matchingListings,
      usingSamples,
      account,
      loading,
      error,
      listings,
      savedListings,
      saved,
      toggleSaved,
      refresh,
      completeOnboarding,
      signUp,
      signIn,
      signInWithGoogle,
      signOut,
      updateProfile,
      addListing,
      setListingStatus,
      removeListing,
      confirmStillAvailable,
      focus,
      alerts,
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
