import { Outlet } from "react-router-dom";
import { useClub } from "../../context/ClubContext";
import AdminCard from "./AdminCard";
import AdminPage from "./AdminPage";

export default function ClubSectionRoute({ capability }: { capability: string }) {
  const { activeClub, clubs, hasCapability, permissionsReady } = useClub();
  if (!permissionsReady) {
    return <AdminPage title="Oprávnenia"><AdminCard>Oprávnenia sa nepodarilo načítať.</AdminCard></AdminPage>;
  }
  if (!activeClub) {
    return (
      <AdminPage title="Klub">
        <AdminCard>{clubs.length ? "Vyber klub v bočnom menu." : "Nemáš dostupný klub."}</AdminCard>
      </AdminPage>
    );
  }
  if (!hasCapability(capability)) {
    return <AdminPage title="Prístup zamietnutý"><AdminCard>V tomto klube nemáš prístup k tejto sekcii.</AdminCard></AdminPage>;
  }
  return <Outlet />;
}
