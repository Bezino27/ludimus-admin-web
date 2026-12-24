import { withClub } from "./clubScope";
import api from "./axios";
import { ADMIN_API_PREFIX } from "./config";
import type {
  AdminClubSeason,
  AdminPage,
  AdminPagePayload,
  AdminPageSection,
  AdminPageSectionContactItem,
  AdminPageSectionItem,
  AdminTeamCategory,
  AdminTeamCategoryPayload,
  CreateAdminPagePayload,
  CreatePageSectionContactItemPayload,
  CreatePageSectionItemPayload,
  CreatePageSectionPayload,
  PageSectionItemReorderItem,
  PageSectionReorderItem,
  SectionOptionsResponse,
  UpdateAdminClubSeasonPayload,
  UpdatePageSectionContactItemPayload,
  UpdatePageSectionItemPayload,
  UpdatePageSectionPayload,
} from "../types/page";

type PaginatedPagesResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: AdminPage[];
};

type PaginatedSectionsResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: AdminPageSection[];
};

type PaginatedSectionItemsResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: AdminPageSectionItem[];
};

type PaginatedContactItemsResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: AdminPageSectionContactItem[];
};

function normalizeList<T>(data: T[] | { results?: T[] }): T[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

function hasFile(value: unknown): value is File {
  return typeof File !== "undefined" && value instanceof File;
}

function buildSectionFormData(payload: UpdatePageSectionPayload) {
  const formData = new FormData();

  if (payload.section_type) {
    formData.append("section_type", payload.section_type);
  }

  formData.append("pre_title", payload.pre_title);
  formData.append("title", payload.title);
  formData.append("content", payload.content ?? "");
  formData.append("url", payload.url ?? "");
  formData.append("is_active", String(payload.is_active));
  formData.append("hide_when_empty", String(payload.hide_when_empty));

  if (hasFile(payload.image)) formData.append("image", payload.image);
  if (hasFile(payload.file)) formData.append("file", payload.file);

  return formData;
}

function buildSectionItemFormData(
  payload: CreatePageSectionItemPayload | UpdatePageSectionItemPayload
) {
  const formData = new FormData();

  if ("section" in payload) {
    formData.append("section", String(payload.section));
  }

  formData.append("title", payload.title);
  formData.append("url", payload.url ?? "");
  formData.append("order", String(payload.order));
  formData.append("is_active", String(payload.is_active));

  if (hasFile(payload.file)) {
    formData.append("file", payload.file);
  }

  return formData;
}

function buildCategoryFormData(payload: AdminTeamCategoryPayload) {
  const formData = new FormData();

  formData.append("club", String(payload.club));
  formData.append("name", payload.name);
  formData.append("slug", payload.slug);
  formData.append("season", payload.season);
  formData.append("birth_year_from", String(payload.birth_year_from));
  formData.append("birth_year_to", String(payload.birth_year_to));
  formData.append("category_subname", payload.category_subname);
  formData.append("league_name", payload.league_name);
  formData.append("description", payload.description);
  formData.append("coach_name", payload.coach_name);
  formData.append("coach_email", payload.coach_email);
  formData.append("coach_phone", payload.coach_phone);
  formData.append("order", String(payload.order));
  formData.append("is_active", String(payload.is_active));
  formData.append(
    "szfb_team_watch",
    payload.szfb_team_watch ? String(payload.szfb_team_watch) : ""
  );

  if (hasFile(payload.hero_image)) {
    formData.append("hero_image", payload.hero_image);
  }

  return formData;
}

export const getPages = async (clubSlug: string): Promise<AdminPage[]> => {
  const response = await api.get<AdminPage[] | PaginatedPagesResponse>(
    withClub(`${ADMIN_API_PREFIX}/pages/`, clubSlug)
  );

  return normalizeList(response.data);
};

export const getPage = async (id: number | string, clubSlug: string): Promise<AdminPage> => {
  const response = await api.get<AdminPage>(withClub(`${ADMIN_API_PREFIX}/pages/${encodeURIComponent(id)}/`, clubSlug));
  return response.data;
};

export const getTeamCategories = async (clubSlug: string): Promise<AdminTeamCategory[]> => {
  const response = await api.get<
    AdminTeamCategory[] | { results?: AdminTeamCategory[] }
  >(withClub(`${ADMIN_API_PREFIX}/teams/categories/`, clubSlug));

  return normalizeList(response.data);
};

export const getTeamCategoriesByClub = async (
  clubSlug: string,
  season?: string
): Promise<AdminTeamCategory[]> => {
  const params = new URLSearchParams();

  params.set("club", clubSlug);

  if (season) {
    params.set("season", season);
  }

  const response = await api.get<
    AdminTeamCategory[] | { results?: AdminTeamCategory[] }
  >(`${ADMIN_API_PREFIX}/teams/categories/?${params.toString()}`);

  return normalizeList(response.data);
};

export const createTeamCategory = async (
  payload: AdminTeamCategoryPayload, clubSlug: string
): Promise<AdminTeamCategory> => {
  if (hasFile(payload.hero_image)) {
    const response = await api.post<AdminTeamCategory>(
      withClub(`${ADMIN_API_PREFIX}/teams/categories/`, clubSlug),
      buildCategoryFormData(payload)
    );

    return response.data;
  }

  const response = await api.post<AdminTeamCategory>(
    withClub(`${ADMIN_API_PREFIX}/teams/categories/`, clubSlug),
    {
      ...payload,
      hero_image: undefined,
    }
  );

  return response.data;
};

export const updateTeamCategory = async (
  id: number | string,
  payload: AdminTeamCategoryPayload, clubSlug: string
): Promise<AdminTeamCategory> => {
  if (hasFile(payload.hero_image)) {
    const response = await api.patch<AdminTeamCategory>(
      withClub(`${ADMIN_API_PREFIX}/teams/categories/${encodeURIComponent(id)}/`, clubSlug),
      buildCategoryFormData(payload)
    );

    return response.data;
  }

  const response = await api.patch<AdminTeamCategory>(
    withClub(`${ADMIN_API_PREFIX}/teams/categories/${encodeURIComponent(id)}/`, clubSlug),
    {
      ...payload,
      hero_image: undefined,
    }
  );

  return response.data;
};

export const deleteTeamCategory = async (id: number | string, clubSlug: string) => {
  await api.delete(withClub(`${ADMIN_API_PREFIX}/teams/categories/${encodeURIComponent(id)}/`, clubSlug));
};

export const getCurrentClubSeason = async (
  clubSlug: string
): Promise<AdminClubSeason> => {
  const response = await api.get<AdminClubSeason>(
    `${ADMIN_API_PREFIX}/teams/club-seasons/current/?club=${encodeURIComponent(
      clubSlug
    )}`
  );

  return response.data;
};

export const updateCurrentClubSeason = async (
  clubSlug: string,
  payload: UpdateAdminClubSeasonPayload
): Promise<AdminClubSeason> => {
  const response = await api.patch<AdminClubSeason>(
    `${ADMIN_API_PREFIX}/teams/club-seasons/current/?club=${encodeURIComponent(
      clubSlug
    )}`,
    payload
  );

  return response.data;
};

export const createPage = async (
  payload: CreateAdminPagePayload, clubSlug: string
): Promise<AdminPage> => {
  const response = await api.post<AdminPage>(
    withClub(`${ADMIN_API_PREFIX}/pages/`, clubSlug),
    payload
  );
  return response.data;
};

export const updatePage = async (
  id: number | string,
  payload: AdminPagePayload, clubSlug: string
): Promise<AdminPage> => {
  const response = await api.patch<AdminPage>(
    withClub(`${ADMIN_API_PREFIX}/pages/${encodeURIComponent(id)}/`, clubSlug),
    payload
  );
  return response.data;
};

export const deletePage = async (id: number | string, clubSlug: string) => {
  await api.delete(withClub(`${ADMIN_API_PREFIX}/pages/${encodeURIComponent(id)}/`, clubSlug));
};

export const getPageSections = async (
  pageId: number | string, clubSlug: string
): Promise<AdminPageSection[]> => {
  const response = await api.get<AdminPageSection[] | PaginatedSectionsResponse>(
    withClub(`${ADMIN_API_PREFIX}/pages/sections/?page=${encodeURIComponent(pageId)}`, clubSlug)
  );

  return normalizeList(response.data).sort((a, b) => a.order - b.order);
};

export const getPageSectionOptions = async (
  pageId: number | string, clubSlug: string
): Promise<SectionOptionsResponse> => {
  const response = await api.get<SectionOptionsResponse>(
    withClub(`${ADMIN_API_PREFIX}/pages/section-options/?page=${encodeURIComponent(pageId)}`, clubSlug)
  );
  return response.data;
};

export const createPageSection = async (
  payload: CreatePageSectionPayload, clubSlug: string
): Promise<AdminPageSection> => {
  const response = await api.post<AdminPageSection>(
    withClub(`${ADMIN_API_PREFIX}/pages/sections/`, clubSlug),
    payload
  );
  return response.data;
};

export const updatePageSection = async (
  id: number | string,
  payload: UpdatePageSectionPayload, clubSlug: string
): Promise<AdminPageSection> => {
  const hasUpload = hasFile(payload.image) || hasFile(payload.file);

  if (hasUpload) {
    const response = await api.patch<AdminPageSection>(
      withClub(`${ADMIN_API_PREFIX}/pages/sections/${encodeURIComponent(id)}/`, clubSlug),
      buildSectionFormData(payload)
    );
    return response.data;
  }

  const response = await api.patch<AdminPageSection>(
    withClub(`${ADMIN_API_PREFIX}/pages/sections/${encodeURIComponent(id)}/`, clubSlug),
    {
      section_type: payload.section_type,
      pre_title: payload.pre_title,
      title: payload.title,
      content: payload.content ?? "",
      url: payload.url ?? "",
      is_active: payload.is_active,
      hide_when_empty: payload.hide_when_empty,
    }
  );

  return response.data;
};

export const deletePageSection = async (id: number | string, clubSlug: string) => {
  await api.delete(withClub(`${ADMIN_API_PREFIX}/pages/sections/${encodeURIComponent(id)}/`, clubSlug));
};

export const reorderPageSections = async (
  items: PageSectionReorderItem[], clubSlug: string
): Promise<AdminPageSection[]> => {
  const response = await api.patch<AdminPageSection[] | PaginatedSectionsResponse>(
    withClub(`${ADMIN_API_PREFIX}/pages/sections/reorder/`, clubSlug),
    { items }
  );

  return normalizeList(response.data).sort((a, b) => a.order - b.order);
};

export const getPageSectionItems = async (
  sectionId: number | string, clubSlug: string
): Promise<AdminPageSectionItem[]> => {
  const response = await api.get<
    AdminPageSectionItem[] | PaginatedSectionItemsResponse
  >(withClub(`${ADMIN_API_PREFIX}/pages/section-items/?section=${encodeURIComponent(sectionId)}`, clubSlug));

  return normalizeList(response.data).sort((a, b) => a.order - b.order);
};

export const createPageSectionItem = async (
  payload: CreatePageSectionItemPayload, clubSlug: string
): Promise<AdminPageSectionItem> => {
  if (hasFile(payload.file)) {
    const response = await api.post<AdminPageSectionItem>(
      withClub(`${ADMIN_API_PREFIX}/pages/section-items/`, clubSlug),
      buildSectionItemFormData(payload)
    );
    return response.data;
  }

  const response = await api.post<AdminPageSectionItem>(
    withClub(`${ADMIN_API_PREFIX}/pages/section-items/`, clubSlug),
    payload
  );
  return response.data;
};

export const updatePageSectionItem = async (
  id: number | string,
  payload: UpdatePageSectionItemPayload, clubSlug: string
): Promise<AdminPageSectionItem> => {
  if (hasFile(payload.file)) {
    const response = await api.patch<AdminPageSectionItem>(
      withClub(`${ADMIN_API_PREFIX}/pages/section-items/${encodeURIComponent(id)}/`, clubSlug),
      buildSectionItemFormData(payload)
    );
    return response.data;
  }

  const response = await api.patch<AdminPageSectionItem>(
    withClub(`${ADMIN_API_PREFIX}/pages/section-items/${encodeURIComponent(id)}/`, clubSlug),
    {
      title: payload.title,
      url: payload.url ?? "",
      order: payload.order,
      is_active: payload.is_active,
    }
  );

  return response.data;
};

export const deletePageSectionItem = async (id: number | string, clubSlug: string) => {
  await api.delete(withClub(`${ADMIN_API_PREFIX}/pages/section-items/${encodeURIComponent(id)}/`, clubSlug));
};

export const reorderPageSectionItems = async (
  items: PageSectionItemReorderItem[], clubSlug: string
): Promise<AdminPageSectionItem[]> => {
  const response = await api.patch<
    AdminPageSectionItem[] | PaginatedSectionItemsResponse
  >(withClub(`${ADMIN_API_PREFIX}/pages/section-items/reorder/`, clubSlug), { items });

  return normalizeList(response.data).sort((a, b) => a.order - b.order);
};

export const getPageSectionContactItems = async (
  sectionId: number | string, clubSlug: string
): Promise<AdminPageSectionContactItem[]> => {
  const response = await api.get<
    AdminPageSectionContactItem[] | PaginatedContactItemsResponse
  >(withClub(`${ADMIN_API_PREFIX}/pages/section-contact-items/?section=${encodeURIComponent(sectionId)}`, clubSlug));

  return normalizeList(response.data).sort((a, b) => a.order - b.order);
};

export const createPageSectionContactItem = async (
  payload: CreatePageSectionContactItemPayload, clubSlug: string
): Promise<AdminPageSectionContactItem> => {
  const response = await api.post<AdminPageSectionContactItem>(
    withClub(`${ADMIN_API_PREFIX}/pages/section-contact-items/`, clubSlug),
    payload
  );
  return response.data;
};

export const updatePageSectionContactItem = async (
  id: number | string,
  payload: UpdatePageSectionContactItemPayload, clubSlug: string
): Promise<AdminPageSectionContactItem> => {
  const response = await api.patch<AdminPageSectionContactItem>(
    withClub(`${ADMIN_API_PREFIX}/pages/section-contact-items/${encodeURIComponent(id)}/`, clubSlug),
    payload
  );
  return response.data;
};

export const deletePageSectionContactItem = async (id: number | string, clubSlug: string) => {
  await api.delete(withClub(`${ADMIN_API_PREFIX}/pages/section-contact-items/${encodeURIComponent(id)}/`, clubSlug));
};

// # TRAINING LOCATIONS
export const getTrainingLocations = async (
  clubSlug: string
): Promise<import("../types/page").AdminTrainingLocation[]> => {
  const response = await api.get<
    import("../types/page").AdminTrainingLocation[] | {
      results?: import("../types/page").AdminTrainingLocation[];
    }
  >(`${ADMIN_API_PREFIX}/teams/training-locations/?club=${encodeURIComponent(clubSlug)}`);
  return normalizeList(response.data);
};

export const createTrainingLocation = async (
  payload: import("../types/page").AdminTrainingLocationPayload, clubSlug: string
) => {
  const response = await api.post<import("../types/page").AdminTrainingLocation>(
    withClub(`${ADMIN_API_PREFIX}/teams/training-locations/`, clubSlug),
    payload
  );
  return response.data;
};

export const updateTrainingLocation = async (
  id: number,
  payload: import("../types/page").AdminTrainingLocationPayload, clubSlug: string
) => {
  const response = await api.patch<import("../types/page").AdminTrainingLocation>(
    withClub(`${ADMIN_API_PREFIX}/teams/training-locations/${encodeURIComponent(id)}/`, clubSlug),
    payload
  );
  return response.data;
};

export const deleteTrainingLocation = async (id: number, clubSlug: string) => {
  await api.delete(withClub(`${ADMIN_API_PREFIX}/teams/training-locations/${encodeURIComponent(id)}/`, clubSlug));
};

// # CATEGORY TRAININGS
export const getCategoryTrainings = async (categoryId: number) => {
  const response = await api.get<
    import("../types/page").AdminCategoryTraining[] | {
      results?: import("../types/page").AdminCategoryTraining[];
    }
  >(`${ADMIN_API_PREFIX}/teams/category-trainings/?category=${categoryId}`);
  return normalizeList(response.data);
};

export const createCategoryTraining = async (
  payload: import("../types/page").AdminCategoryTrainingPayload
) => {
  const response = await api.post<import("../types/page").AdminCategoryTraining>(
    `${ADMIN_API_PREFIX}/teams/category-trainings/`,
    payload
  );
  return response.data;
};

export const updateCategoryTraining = async (
  id: number,
  payload: import("../types/page").AdminCategoryTrainingPayload
) => {
  const response = await api.patch<import("../types/page").AdminCategoryTraining>(
    `${ADMIN_API_PREFIX}/teams/category-trainings/${id}/`,
    payload
  );
  return response.data;
};

export const deleteCategoryTraining = async (id: number) => {
  await api.delete(`${ADMIN_API_PREFIX}/teams/category-trainings/${id}/`);
};

// # CATEGORY LINKS
export const getCategoryLinks = async (categoryId: number) => {
  const response = await api.get<
    import("../types/page").AdminCategoryLink[] | {
      results?: import("../types/page").AdminCategoryLink[];
    }
  >(`${ADMIN_API_PREFIX}/teams/category-links/?category=${categoryId}`);
  return normalizeList(response.data);
};

export const createCategoryLink = async (
  payload: import("../types/page").AdminCategoryLinkPayload
) => {
  const response = await api.post<import("../types/page").AdminCategoryLink>(
    `${ADMIN_API_PREFIX}/teams/category-links/`,
    payload
  );
  return response.data;
};

export const updateCategoryLink = async (
  id: number,
  payload: import("../types/page").AdminCategoryLinkPayload
) => {
  const response = await api.patch<import("../types/page").AdminCategoryLink>(
    `${ADMIN_API_PREFIX}/teams/category-links/${id}/`,
    payload
  );
  return response.data;
};

export const deleteCategoryLink = async (id: number) => {
  await api.delete(`${ADMIN_API_PREFIX}/teams/category-links/${id}/`);
};
