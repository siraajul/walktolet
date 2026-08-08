import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

/**
 * Colour scheme on web.
 *
 * Static rendering has no window, so the server pass cannot know the visitor's
 * preference and must commit to one. Reading it before hydration would produce
 * markup that disagrees with the client and React would discard the tree, so
 * the first paint is deliberately light and the real value arrives after.
 */
export function useColorScheme() {
  const colorScheme = useRNColorScheme();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Subscribing to "the client is now running" — one transition, not a
    // cascade, and the only way to tell the two passes apart.
    const frame = requestAnimationFrame(() => setHydrated(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return hydrated ? colorScheme : 'light';
}
