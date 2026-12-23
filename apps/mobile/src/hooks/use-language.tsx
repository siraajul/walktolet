import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

import { applyLanguage, getLanguage, type Language } from '@/lib/i18n';
import { readText, writeText } from '@/lib/storage';

const KEY = 'language';

function firstLanguage(): Language {
  const chosen = readText(KEY);
  if (chosen === 'en' || chosen === 'bn') return chosen;
  // Nobody has chosen yet, so follow the phone.
  return Intl.DateTimeFormat().resolvedOptions().locale.startsWith('bn') ? 'bn' : 'en';
}

// Before the first render, so no screen is ever drawn in the wrong language.
applyLanguage(firstLanguage());

const LanguageContext = createContext<{ language: Language; choose: (next: Language) => void }>({
  language: 'en',
  choose: () => {},
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(getLanguage);
  const value = useMemo(
    () => ({
      language,
      choose: (next: Language) => {
        applyLanguage(next);
        writeText(KEY, next);
        setLanguage(next);
      },
    }),
    [language]
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
