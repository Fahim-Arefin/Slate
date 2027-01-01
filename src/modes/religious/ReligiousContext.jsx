import { createContext, useContext } from 'react';
import { useReligiousData } from './useReligiousData';

const ReligiousContext = createContext(null);

export function ReligiousProvider({ userId, isEnabled, showToast, children }) {
  const value = useReligiousData({ userId, isEnabled, showToast });
  return <ReligiousContext.Provider value={value}>{children}</ReligiousContext.Provider>;
}

export function useReligious() {
  return useContext(ReligiousContext);
}
