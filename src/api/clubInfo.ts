import { withClub } from "./clubScope";
import api from "./axios";
import { ADMIN_API_PREFIX } from "./config";
import type {
  ClubDocument,
  ClubDocumentPayload,
  ClubInfoOverview,
  ClubLink,
  ClubLinkPayload,
  ContactInfo,
  ContactInfoPayload,
} from "../types/clubInfo";

const BASE_URL = `${ADMIN_API_PREFIX}/club-info`;

export async function getClubInfoOverview(clubSlug: string) {
  const response = await api.get<ClubInfoOverview>(withClub(`${BASE_URL}/overview/`, clubSlug));
  return response.data;
}

export async function getContactInfo(clubSlug: string) {
  const response = await api.get<ContactInfo | null>(withClub(`${BASE_URL}/contact/`, clubSlug));
  return response.data;
}

export async function saveContactInfo(payload: ContactInfoPayload, clubSlug: string) {
  const response = await api.put<ContactInfo>(withClub(`${BASE_URL}/contact/`, clubSlug), payload);
  return response.data;
}

export async function getClubDocuments(clubSlug: string) {
  const response = await api.get<ClubDocument[]>(withClub(`${BASE_URL}/documents/`, clubSlug));
  return response.data;
}

export async function createClubDocument(payload: ClubDocumentPayload, clubSlug: string) {
  const formData = buildDocumentFormData(payload);
  const response = await api.post<ClubDocument>(withClub(`${BASE_URL}/documents/`, clubSlug), formData);
  return response.data;
}

export async function updateClubDocument(id: number, payload: ClubDocumentPayload, clubSlug: string) {
  const formData = buildDocumentFormData(payload);
  const response = await api.patch<ClubDocument>(withClub(`${BASE_URL}/documents/${encodeURIComponent(id)}/`, clubSlug), formData);
  return response.data;
}

export async function deleteClubDocument(id: number, clubSlug: string) {
  await api.delete(withClub(`${BASE_URL}/documents/${encodeURIComponent(id)}/`, clubSlug));
}

export async function getClubLinks(clubSlug: string) {
  const response = await api.get<ClubLink[]>(withClub(`${BASE_URL}/links/`, clubSlug));
  return response.data;
}

export async function createClubLink(payload: ClubLinkPayload, clubSlug: string) {
  const formData = buildLinkFormData(payload);
  const response = await api.post<ClubLink>(withClub(`${BASE_URL}/links/`, clubSlug), formData);
  return response.data;
}

export async function updateClubLink(id: number, payload: ClubLinkPayload, clubSlug: string) {
  const formData = buildLinkFormData(payload);
  const response = await api.patch<ClubLink>(withClub(`${BASE_URL}/links/${encodeURIComponent(id)}/`, clubSlug), formData);
  return response.data;
}

export async function deleteClubLink(id: number, clubSlug: string) {
  await api.delete(withClub(`${BASE_URL}/links/${encodeURIComponent(id)}/`, clubSlug));
}

function buildDocumentFormData(payload: ClubDocumentPayload) {
  const formData = new FormData();

  formData.append("title", payload.title);
  formData.append("order", String(payload.order));
  formData.append("is_active", String(payload.is_active));

  if (payload.file) {
    formData.append("file", payload.file);
  }

  return formData;
}

function buildLinkFormData(payload: ClubLinkPayload) {
  const formData = new FormData();

  formData.append("title", payload.title);
  formData.append("url", payload.url);
  formData.append("icon_type", payload.icon_type);
  formData.append("order", String(payload.order));
  formData.append("is_active", String(payload.is_active));

  if (payload.logo) {
    formData.append("logo", payload.logo);
  }

  return formData;
}