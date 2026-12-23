import { Directory, File, Paths } from 'expo-file-system';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { type BuildingReport, reportsFor } from '@/lib/buildings';
import type { Flatmate } from '@/lib/flatmates';
import type { Place } from '@/lib/listings';
import type { Sign } from '@/lib/signs';
import { readJson, writeJson } from '@/lib/storage';

/**
 * What people add beyond their own listings: signs they walked past, flats
 * they found gone, what a building is like, and who they want to live with.
 *
 * It all lives on this phone until there is a server. Screens only call the
 * actions below, so connecting one means changing their bodies and turning
 * `SHARED` on, which removes the "only on this phone" notes.
 */
export const SHARED = false;

const KEY = 'community';

type Community = {
  signs: Sign[];
  /** When this person called about a listing and found it taken, by id. */
  gone: Record<string, string>;
  reports: BuildingReport[];
  /** Where they travel to most days. */
  anchor: Place | null;
  /** Their own flatmate post. One each: it describes a person. */
  me: Flatmate | null;
};

const EMPTY: Community = { signs: [], gone: {}, reports: [], anchor: null, me: null };

type Actions = {
  addSign: (sign: Omit<Sign, 'id' | 'photo' | 'spottedAt'>, photoUri: string) => Promise<Sign>;
  removeSign: (id: string) => void;
  setGone: (listingId: string, gone: boolean) => void;
  addReport: (report: Omit<BuildingReport, 'id' | 'createdAt'>) => void;
  setAnchor: (anchor: Place | null) => void;
  setMe: (me: Omit<Flatmate, 'id' | 'createdAt'> | null) => void;
};

const CommunityContext = createContext<(Community & Actions) | null>(null);

const PHOTOS = new Directory(Paths.document, 'signs');

/** Only the name is stored: iOS moves the app's folder on every update. */
export function signPhotoUri(sign: Sign): string {
  return new File(PHOTOS, sign.photo).uri;
}

const newId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function CommunityProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Community>(() => ({
    ...EMPTY,
    ...readJson<Partial<Community>>(KEY, {}),
  }));

  const firstWrite = useRef(true);
  useEffect(() => {
    if (firstWrite.current) {
      firstWrite.current = false;
      return;
    }
    writeJson(KEY, state);
  }, [state]);

  const actions = useMemo<Actions>(
    () => ({
      addSign: async (draft, photoUri) => {
        const id = newId('sign');
        const photo = `${id}.jpg`;
        if (!PHOTOS.exists) PHOTOS.create({ intermediates: true });
        // The camera's own file sits in a cache the system may empty.
        await new File(photoUri).copy(new File(PHOTOS, photo));
        const sign: Sign = { ...draft, id, photo, spottedAt: new Date().toISOString() };
        setState((prev) => ({ ...prev, signs: [sign, ...prev.signs] }));
        return sign;
      },
      removeSign: (id) => {
        const file = new File(PHOTOS, `${id}.jpg`);
        if (file.exists) file.delete();
        setState((prev) => ({ ...prev, signs: prev.signs.filter((sign) => sign.id !== id) }));
      },
      setGone: (listingId, gone) =>
        setState((prev) => {
          const { [listingId]: _, ...others } = prev.gone;
          return {
            ...prev,
            gone: gone ? { ...others, [listingId]: new Date().toISOString() } : others,
          };
        }),
      addReport: (report) =>
        setState((prev) => ({
          ...prev,
          // Everything here is this person's own, so a second go replaces the first.
          reports: [
            { ...report, id: newId('report'), createdAt: new Date().toISOString() },
            ...prev.reports.filter((mine) => !reportsFor([mine], report).length),
          ],
        })),
      setAnchor: (anchor) => setState((prev) => ({ ...prev, anchor })),
      setMe: (me) =>
        setState((prev) => ({
          ...prev,
          me: me && { ...me, id: prev.me?.id ?? newId('mate'), createdAt: new Date().toISOString() },
        })),
    }),
    []
  );

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  return <CommunityContext.Provider value={value}>{children}</CommunityContext.Provider>;
}

export function useCommunity() {
  const value = useContext(CommunityContext);
  if (!value) throw new Error('useCommunity must be used inside <CommunityProvider>');
  return value;
}
