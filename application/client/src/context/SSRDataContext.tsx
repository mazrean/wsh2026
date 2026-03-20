import { createContext, useContext } from "react";

export type SSRData = Record<string, unknown>;

const SSRDataContext = createContext<SSRData>({});

export const SSRDataProvider = SSRDataContext.Provider;

export function useSSRData<T>(apiPath: string): T | undefined {
  const data = useContext(SSRDataContext);
  return data[apiPath] as T | undefined;
}
