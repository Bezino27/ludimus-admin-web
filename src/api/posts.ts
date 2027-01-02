import { withClub } from "./clubScope";
import api from "./axios";
import type { AdminPost, PostCategory } from "../types/post";

export type PostPayload = {
  club: number;
  category: number | null;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featured_image_path?: string | null;
  status: string;
  meta_title: string;
  meta_description: string;
  is_featured: boolean;
  ludimus_text_used?: boolean;
};

export type PaginatedPostsResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: AdminPost[];
};

type GetPostsParams = {
  clubSlug: string;
  page?: number;
};

export const getPosts = async ({
  clubSlug,
  page = 1,
}: GetPostsParams): Promise<PaginatedPostsResponse> => {

  const response = await api.get<AdminPost[] | PaginatedPostsResponse>(
    withClub(`/api/admin/posts/?page=${page}`, clubSlug)
  );

  const data = response.data;

  if (Array.isArray(data)) {
    const sorted = [...data].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    return {
      count: sorted.length,
      next: null,
      previous: null,
      results: sorted,
    };
  }

  if (data && Array.isArray(data.results)) {
    return {
      ...data,
      results: [...data.results].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    };
  }

  return {
    count: 0,
    next: null,
    previous: null,
    results: [],
  };
};

export const getAdminPosts = async (
  clubSlug: string,
  page = 1
): Promise<PaginatedPostsResponse> => {
  return getPosts({ clubSlug, page });
};

export const getPostDetail = async (id: string | number, clubSlug: string) => {
  const response = await api.get<AdminPost>(withClub(`/api/admin/posts/${encodeURIComponent(id)}/`, clubSlug));
  return response.data;
};

export const createPost = async (payload: PostPayload, clubSlug: string) => {
  const response = await api.post<AdminPost>(withClub("/api/admin/posts/", clubSlug), payload);
  return response.data;
};

export const updatePost = async (id: string | number, payload: PostPayload, clubSlug: string) => {
  const response = await api.put<AdminPost>(withClub(`/api/admin/posts/${encodeURIComponent(id)}/`, clubSlug), payload);
  return response.data;
};

export const deletePost = async (id: string | number, clubSlug: string) => {
  await api.delete(withClub(`/api/admin/posts/${encodeURIComponent(id)}/`, clubSlug));
};

/** Ludibot spojí články zápasov do jedného. Pôvodné ostanú, spojený príde o pár minút ako nový koncept. */
export const combinePosts = async (kind: "roundup" | "double", posts: number[], club: number, clubSlug: string) => {
  await api.post(withClub("/api/admin/posts/ludimus/combine/", clubSlug), { club, kind, posts });
};

export const getPostCategories = async (clubSlug: string) => {
  const response = await api.get<PostCategory[]>(
    withClub("/api/admin/posts/categories/", clubSlug)
  );
  return response.data;
};