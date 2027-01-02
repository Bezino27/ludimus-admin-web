export type PostCategory = {
  id: number;
  name: string;
  slug: string;
};

export type LudimusPerson = {
  name: string;
  role: "coach" | "mvp" | "player";
  category: string;
  status: "waiting" | "answered" | "expired" | "declined";
  deadline: string;
};

/** Priebeh článku, ktorý pripravuje Ludimus. Iba pri koncepte. */
export type LudimusProgress = {
  /** Starší server druh neposiela. */
  kind?: "match" | "roundup" | "double";
  status: "collecting" | "writing" | "ready" | "approved" | "cancelled";
  status_label: string;
  people: LudimusPerson[];
  notes: string[];
  new_text: { title: string; content: string } | null;
};

export type AdminPost = {
  id: number;
  club: number;
  club_name: string;
  club_slug: string;
  category: number | null;
  category_name: string | null;
  category_detail?: PostCategory | null;
  author: number | null;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featured_image: string | null;
  featured_image_url?: string | null;
  status: string;
  published_at: string | null;
  meta_title: string;
  meta_description: string;
  is_featured: boolean;
  external_source: string;
  external_id: string;
  source_url: string;
  ludimus?: LudimusProgress | null;
  created_at: string;
  updated_at: string;
};

export type PostFormValues = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featured_image: string | null;
  featured_image_path: string | null;
  status: string;
  meta_title: string;
  meta_description: string;
  is_featured: boolean;
  category: number | null;
  ludimus_text_used?: boolean;
};