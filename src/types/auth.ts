export type Membership = {
  id: number;
  club_id: number;
  club_name: string;
  club_slug: string;
  role: string;
  is_active: boolean;
};

export type AvailableClub = {
  id: number;
  slug: string;
  name: string;
  is_active: boolean;
  roles: string[];
  capabilities: string[];
};

export type MeResponse = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  memberships: Membership[];
  is_platform_admin: boolean;
  platform_capabilities: string[];
  available_clubs: AvailableClub[];
};

export type LoginResponse = {
  refresh: string;
  access: string;
};

export type RefreshResponse = {
    access: string;
    refresh?: string;
  };