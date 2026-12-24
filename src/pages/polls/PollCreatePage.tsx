import { useNavigate } from "react-router-dom";
import { AxiosError } from "axios";
import { createPoll } from "../../api/polls";
import PollForm from "../../components/PollForm";
import AdminCard from "../../components/layout/AdminCard";
import AdminPage from "../../components/layout/AdminPage";
import { useClub } from "../../context/ClubContext";
import type { PollPayload } from "../../types/poll";

type ApiErrorResponse = {
  detail?: string;
  [key: string]: unknown;
};

export default function PollCreatePage() {
  const navigate = useNavigate();
  const { activeClub: selectedClub } = useClub();

  const handleSubmit = async (payload: PollPayload) => {
    if (!selectedClub) {
      alert("Nie je dostupný klub.");
      return;
    }

    try {
      await createPoll({
        ...payload,
        club: selectedClub.id,
      }, selectedClub?.slug ?? "");

      navigate("/polls");
    } catch (error: unknown) {
      const axiosError = error as AxiosError<ApiErrorResponse>;

      console.error(
        "CREATE POLL ERROR:",
        axiosError.response?.data || axiosError.message || error
      );

      alert(
        JSON.stringify(
          axiosError.response?.data || { detail: "Vytvorenie ankety zlyhalo." },
          null,
          2
        )
      );

      throw error;
    }
  };

  if (!selectedClub) {
    return (
      <AdminPage title="Nová anketa" subtitle="Nie je dostupný klub.">
        <AdminCard>Nie je dostupný klub.</AdminCard>
      </AdminPage>
    );
  }

  return (
    <AdminPage title="Nová anketa" clubName={selectedClub.name}>
      <AdminCard>
        <PollForm
          onSubmit={handleSubmit}
          submitLabel="Vytvoriť anketu"
          clubId={selectedClub.id}
        />
      </AdminCard>
    </AdminPage>
  );
}
