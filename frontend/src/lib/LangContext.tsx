import { createContext, useContext, useState, ReactNode } from 'react';
import { TRANSLATIONS, LangCode } from '@/lib/translations';

interface LangContextType {
  lang: LangCode;
  setLang: (l: LangCode) => void;
  t: (key: string) => any;
}

const LangContext = createContext<LangContextType>({
  lang: 'en',
  setLang: () => {},
  t: (key: string) => key,
});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<LangCode>('en');

  const t = (key: string): any => {
    return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS['en']?.[key] ?? key;
  };

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export const useLang = () => useContext(LangContext);
