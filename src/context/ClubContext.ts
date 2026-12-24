import { createContext, useContext } from "react";
import type { AvailableClub } from "../types/auth";

type ClubContextValue = {
  clubs: AvailableClub[];
  activeClub: AvailableClub | undefined;
  selectClub: (id: number) => void;
  permissionsReady: boolean;
  isPlatformAdmin: boolean;
  hasCapability: (capability: string) => boolean;
};

export const ClubContext = createContext<ClubContextValue | null>(null);

export function useClub() {
  const context = useContext(ClubContext);
  if (!context) throw new Error("ClubProvider is required");
  return context;
}
