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

import {
  type Alert,
  alertNotificationBody,
  matchesAlert,
  notificationKey,
} from '@/lib/alerts';
import { listenForAuthLinks } from '@/lib/auth-callback';
import { useCommunity } from '@/lib/community';
import { readableError } from '@/lib/errors';
import { type Filters, matchesFilters, NO_FILTERS } from '@/lib/filters';
import { type Listing, LISTINGS, listingFromRow } from '@/lib/listings';
import { notifyNow } from '@/lib/notify';
import { placeName } from '@/lib/places';
import { reportedGone } from '@/lib/still-free';
import { readJson, writeJson } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { t } from '@/lib/i18n';

/**
 * App state, backed by Supabase.
 *
 * Screens call actions here and never touch the network directly, which is the
 * same seam the device-local version had — the actions changed, the surface
 * did not. Two things deliberately stay on the handset: whether onboarding has
 * been seen, and which alert has already told this device about which flat.
 * Neither is worth a round trip and neither means anything on another phone.
 */
export type Account = {
  id: string;
  name: string;
  /** Empty until they add one; a listing needs a number, browsing does not. */
  phone: string;
  email?: string;
  picture?: string;
  /**
   * How they signed in, straight from the auth record. Derived checks like
   * "has an email, therefore Google" were true only while phone accounts
   * existed; every account has an email now, so the label lied about all of
   * them.
   */
  provider: 'email' | 'google' | string;
  createdAt: string;
};

export type Result = {
  ok: boolean;
  error?: string;
  /**
   * Set when the account was created but no session came back, because the
   * project requires the address to be confirmed first. Without this the app
   * closes the form on success and drops the person back to a signed-out
   * screen with nothing to explain it.
   */
  needsConfirmation?: boolean;
};

/** R2 object keys for one photo — the list needs the small one, the hero the large. */
export type ListingPhoto = { full: string; thumb: string };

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
  /** First photo an owner uploaded for a listing, if any. */
  photoFor: (listingId: string) => ListingPhoto | null;
  isSaved: (listingId: string) => boolean;
  toggleSaved: (listingId: string) => Promise<void>;

  refresh: () => Promise<void>;
  completeOnboarding: () => void;

  filters: Filters;
  setFilters: (patch: Partial<Filters>) => void;

  signUp: (name: string, email: string, password: string) => Promise<Result>;
  signIn: (email: string, password: string) => Promise<Result>;
  signInWithGoogle: (profile: { name: string; email: string; picture?: string }) => Promise<Result>;
  signOut: () => Promise<void>;
  updateProfile: (patch: { name?: string; phone?: string }) => Promise<Result>;

  /** Creates the building pin if this is a new one, then the flat on it. */
  addListing: (
    draft: Omit<Listing, 'id' | 'ownerId' | 'status' | 'createdAt'>
  ) => Promise<Listing | null>;
  setListingStatus: (id: string, status: 'available' | 'rented') => Promise<void>;
  removeListing: (id: string) => Promise<void>;
  confirmStillAvailable: (id: string) => Promise<void>;

  focus: { label: string; lat: number; lng: number } | null;
  setFocus: (focus: { label: string; lat: number; lng: number } | null) => void;

  alerts: Alert[];
  addAlert: (alert: Omit<Alert, 'id' | 'userId' | 'createdAt' | 'notifiedIds'>) => Promise<Alert | null>;
  removeAlert: (id: string) => Promise<void>;
  matchesForAlert: (alert: Alert) => Listing[];
};

const StoreContext = createContext<StoreValue | null>(null);

/** Postgres speaks snake_case; the app speaks camelCase. One place to disagree. */
function alertFromRow(row: {
  id: string;
  user_id: string;
  label: string;
  lat: number;
  lng: number;
  radius_m: number;
  max_rent: number | null;
  min_beds: number | null;
  tenant_type: 'family' | 'bachelor' | 'any' | null;
  created_at: string;
}): Alert {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    lat: row.lat,
    lng: row.lng,
    radiusM: row.radius_m,
    maxRent: row.max_rent ?? undefined,
    minBeds: row.min_beds ?? undefined,
    tenantType: row.tenant_type ?? undefined,
    createdAt: row.created_at,
  };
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
  const [account, setAccount] = useState<Account | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [photos, setPhotos] = useState<Record<string, ListingPhoto>>({});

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

  const loadProfile = useCallback(async (userId: string, fallbackEmail?: string, provider = 'email') => {
    const { data } = await supabase
      .from('profiles')
      .select('id, name, phone, email, picture_url, created_at')
      .eq('id', userId)
      .maybeSingle();

    setAccount(
      data
        ? {
            id: data.id,
            name: data.name,
            phone: data.phone ?? '',
            email: data.email ?? fallbackEmail,
            picture: data.picture_url ?? undefined,
            provider,
            createdAt: data.created_at,
          }
        : null
    );
  }, []);

  /**
   * One read for the map. `listings_public` returns open flats to anyone and
   * additionally the caller's own rented ones, because that rule lives in the
   * row-level policy rather than in a filter here that could drift from it.
   */
  const loadListings = useCallback(async () => {
    const { data, error: failure } = await supabase
      .from('listings_public')
      .select('*')
      .order('confirmed_at', { ascending: false });

    if (failure) throw new Error(failure.message);
    setListings((data ?? []).map(listingFromRow));
    setUsingSamples(false);
  }, []);

  /**
   * One row per listing is enough for every screen that exists: the card and
   * the hero both show a single image. Pulling the whole gallery would be a
   * bigger response for a feature nothing renders yet.
   */
  const loadPhotos = useCallback(async () => {
    const { data } = await supabase
      .from('listing_photos')
      .select('listing_id, object_key, thumb_key')
      .order('sort', { ascending: true });

    const first: Record<string, ListingPhoto> = {};
    for (const row of data ?? []) {
      if (first[row.listing_id]) continue;
      first[row.listing_id] = { full: row.object_key, thumb: row.thumb_key ?? row.object_key };
    }
    setPhotos(first);
  }, []);

  const loadMine = useCallback(async (userId: string | null) => {
    if (!userId) {
      setSaved([]);
      setAlerts([]);
      return;
    }

    const [savedResult, alertResult] = await Promise.all([
      supabase.from('saved_listings').select('listing_id').order('saved_at', { ascending: false }),
      supabase.from('alerts').select('*').order('created_at', { ascending: false }),
    ]);

    setSaved((savedResult.data ?? []).map((row) => row.listing_id));
    setAlerts((alertResult.data ?? []).map(alertFromRow));
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id ?? null;

      await Promise.all([loadListings(), loadPhotos(), loadMine(userId)]);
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
  }, [loadListings, loadPhotos, loadMine]);

  // Session first, then everything that depends on who is signed in.
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;

      if (!cancelled && user)
        await loadProfile(user.id, user.email ?? undefined, user.app_metadata?.provider);
      if (!cancelled) await refresh();
      if (!cancelled) setReady(true);
    };

    boot();

    // A confirmation or magic link opens the app with the session in the URL.
    const stopLinkListener = listenForAuthLinks();

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const user = session?.user;

      if (user) {
        await loadProfile(user.id, user.email ?? undefined, user.app_metadata?.provider);
      } else {
        setAccount(null);
      }

      await refresh();
    });

    return () => {
      cancelled = true;
      stopLinkListener();
      subscription.subscription.unsubscribe();
    };
    // Deliberately once: refresh and loadProfile are stable, and re-subscribing
    // on every render would leak auth listeners.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const signUp = useCallback<StoreValue['signUp']>(async (name, email, password) => {
    const { data, error: failure } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { name: name.trim() },
        emailRedirectTo: 'walktolet://auth-callback',
      },
    });

    if (failure) return { ok: false, error: readableError(failure) };

    // Supabase returns a user but no session when confirmation is required.
    return { ok: true, needsConfirmation: !data.session };
  }, []);

  const signIn = useCallback<StoreValue['signIn']>(async (email, password) => {
    const { error: failure } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (failure) return { ok: false, error: readableError(failure) };
    return { ok: true };
  }, []);

  /**
   * Google returns a profile, not a Supabase session, so the account is keyed
   * by the Google address with a derived password the user never types. It
   * keeps one account per person whichever button they press.
   */
  const signInWithGoogle = useCallback<StoreValue['signInWithGoogle']>(async (profile) => {
    const email = profile.email.toLowerCase();
    const password = `google:${email}:walktolet`;

    const existing = await supabase.auth.signInWithPassword({ email, password });
    if (!existing.error) return { ok: true };

    const created = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: profile.name, avatar_url: profile.picture } },
    });

    if (created.error) return { ok: false, error: readableError(created.error) };
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const updateProfile = useCallback<StoreValue['updateProfile']>(
    async (patch) => {
      if (!account) return { ok: false, error: t('Sign in first.') };

      const { error: failure } = await supabase
        .from('profiles')
        .update({ name: patch.name ?? account.name, phone: patch.phone ?? account.phone })
        .eq('id', account.id);

      if (failure) return { ok: false, error: readableError(failure) };

      setAccount({ ...account, ...patch });
      return { ok: true };
    },
    [account]
  );

  const addListing = useCallback<StoreValue['addListing']>(
    async (draft) => {
      if (!account) return null;

      try {
        // Same gate, another flat: reuse the pin if this owner already has a
        // building within a few metres rather than stacking duplicate markers.
        const { data: near } = await supabase
          .from('buildings')
          .select('id, lat, lng')
          .eq('owner_id', account.id);

        const existing = (near ?? []).find(
          (building) =>
            Math.abs(building.lat - draft.lat) < 0.00005 &&
            Math.abs(building.lng - draft.lng) < 0.00005
        );

        let buildingId = existing?.id;

        if (!buildingId) {
          const { data: created, error: failure } = await supabase
            .from('buildings')
            .insert({ owner_id: account.id, area: draft.area, lat: draft.lat, lng: draft.lng })
            .select('id')
            .single();

          if (failure) throw new Error(failure.message);
          buildingId = created.id;
        }

        const { data: row, error: listingFailure } = await supabase
          .from('listings')
          .insert({
            building_id: buildingId,
            owner_id: account.id,
            title: draft.title,
            rent: draft.rent,
            beds: draft.beds,
            baths: draft.baths,
            size_sqft: draft.sizeSqft || null,
            tenant_type: draft.tenantType,
            advance_months: draft.advanceMonths ?? 0,
            service_charge: draft.serviceCharge ?? 0,
            floor: draft.floor ?? null,
            contact: draft.contact,
            available_from: draft.availableFrom || null,
          })
          .select('id')
          .single();

        if (listingFailure) throw new Error(listingFailure.message);

        await refresh();
        return { ...draft, id: row.id, ownerId: account.id, status: 'available' };
      } catch (failure) {
        setError(readableError(failure, t('Could not publish the listing.')));
        return null;
      }
    },
    [account, refresh]
  );

  const setListingStatus = useCallback<StoreValue['setListingStatus']>(
    async (id, status) => {
      await supabase.from('listings').update({ status }).eq('id', id);
      await refresh();
    },
    [refresh]
  );

  const confirmStillAvailable = useCallback(
    async (id: string) => {
      await supabase
        .from('listings')
        .update({ confirmed_at: new Date().toISOString(), status: 'available' })
        .eq('id', id);
      await refresh();
    },
    [refresh]
  );

  const removeListing = useCallback(
    async (id: string) => {
      await supabase.from('listings').delete().eq('id', id);
      await refresh();
    },
    [refresh]
  );

  const toggleSaved = useCallback(
    async (listingId: string) => {
      if (!account) return;

      const already = saved.includes(listingId);

      // Move the star immediately; a shortlist toggle that waits on a round
      // trip feels broken on a slow connection.
      setSaved((prev) => (already ? prev.filter((id) => id !== listingId) : [listingId, ...prev]));

      const { error: failure } = already
        ? await supabase
            .from('saved_listings')
            .delete()
            .eq('listing_id', listingId)
            .eq('user_id', account.id)
        : await supabase
            .from('saved_listings')
            .insert({ listing_id: listingId, user_id: account.id });

      if (failure) {
        setSaved((prev) =>
          already ? [listingId, ...prev] : prev.filter((id) => id !== listingId)
        );
        setError(readableError(failure));
      }
    },
    [account, saved]
  );

  const addAlert = useCallback<StoreValue['addAlert']>(
    async (draft) => {
      if (!account) return null;

      const { data, error: failure } = await supabase
        .from('alerts')
        .insert({
          user_id: account.id,
          label: draft.label,
          lat: draft.lat,
          lng: draft.lng,
          radius_m: draft.radiusM,
          max_rent: draft.maxRent ?? null,
          min_beds: draft.minBeds ?? null,
          tenant_type: draft.tenantType ?? null,
        })
        .select('*')
        .single();

      if (failure || !data) {
        setError(readableError(failure, t('Could not save the alert.')));
        return null;
      }

      const alert = alertFromRow(data);
      setAlerts((prev) => [alert, ...prev]);
      return alert;
    },
    [account]
  );

  const removeAlert = useCallback(async (id: string) => {
    setAlerts((prev) => prev.filter((alert) => alert.id !== id));
    await supabase.from('alerts').delete().eq('id', id);
  }, []);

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
      photoFor: (listingId: string) => photos[listingId] ?? null,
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
      photos,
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
