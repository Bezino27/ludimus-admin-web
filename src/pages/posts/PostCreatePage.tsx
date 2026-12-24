import { useNavigate } from "react-router-dom";
import { AxiosError } from "axios";
import { createPost } from "../../api/posts";
import PostForm from "../../components/PostForm";
import AdminPage from "../../components/layout/AdminPage";
import AdminCard from "../../components/layout/AdminCard";
import { useClub } from "../../context/ClubContext";
import type { PostFormValues } from "../../types/post";

type ApiErrorResponse = {
  detail?: string;
  [key: string]: unknown;
};

export default function PostCreatePage() {
  const navigate = useNavigate();
  const { activeClub: selectedClub } = useClub();


  const handleSubmit = async (values: PostFormValues) => {
    if (!selectedClub) {
      alert("Nie je dostupný klub.");
      return;
    }

    try {
      await createPost({
        club: selectedClub.id,
        category: values.category,
        title: values.title,
        slug: values.slug,
        excerpt: values.excerpt,
        content: values.content,
        featured_image_path: values.featured_image_path,
        status: values.status,
        meta_title: values.meta_title,
        meta_description: values.meta_description,
        is_featured: values.is_featured,
      }, selectedClub?.slug ?? "");

      navigate("/posts");
    } catch (error: unknown) {
      const axiosError = error as AxiosError<ApiErrorResponse>;

      console.error(
        "CREATE POST ERROR:",
        axiosError.response?.data || axiosError.message || error
      );

      alert(
        JSON.stringify(
          axiosError.response?.data || { detail: "Vytvorenie článku zlyhalo." },
          null,
          2
        )
      );
    }
  };

  if (!selectedClub) {
    return (
      <AdminPage title="Nový článok" subtitle="Nie je dostupný klub.">
        <AdminCard>Nie je dostupný klub.</AdminCard>
      </AdminPage>
    );
  }

  return (
    <AdminPage title="Nový článok" clubName={selectedClub.name}>
      <AdminCard>
        <PostForm
          onSubmit={handleSubmit}
          submitLabel="Vytvoriť článok"
          clubId={selectedClub.id}
          clubSlug={selectedClub.slug}
        />
      </AdminCard>
    </AdminPage>
  );
}
