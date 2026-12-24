import { useState, type ReactNode } from "react";
import { ClubContext } from "./ClubContext";
import { useAuth } from "./useAuth";
import { resolveClubAccess } from "./clubAccess";

export default function ClubProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const [selection, setSelection] = useState<{ userId: number; clubId: number }>();
  const access = resolveClubAccess(user, selection);

  function selectClub(id: number) {
    if (user && access.clubs.some((club) => club.id === id)) {
      setSelection({ userId: user.id, clubId: id });
    }
  }

  return (
    <ClubContext.Provider value={{ ...access, permissionsReady: !isLoading && access.permissionsReady, selectClub }}>
      {children}
    </ClubContext.Provider>
  );
}
