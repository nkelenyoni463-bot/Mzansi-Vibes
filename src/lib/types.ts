export type UserRole = "vibe_seeker" | "club_owner" | "admin";
export type ClubStatus = "pending_payment" | "active" | "suspended" | "canceled";
export type SubscriptionStatus = "active" | "paused" | "canceled" | "lapsed";
export type PaymentStatus = "pending" | "complete" | "failed" | "refunded";

export type Profile = {
  id: string;
  role: UserRole;
  first_name: string | null;
  last_name: string | null;
  profile_image_url: string | null;
  email: string;
  popia_consent: boolean;
  popia_consented_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Club = {
  id: string;
  owner_id: string;
  company_name: string;
  slug: string | null;
  description: string | null;
  address: string;
  city: string;
  province: string;
  phone: string | null;
  email: string | null;
  working_hours: Record<string, string>;
  capacity: number | null;
  dress_code: string | null;
  vip_available: boolean;
  vip_price: number | null;
  music_types: string[];
  artist_lineup: string | null;
  cover_image_url: string | null;
  food_cover_image_url?: string | null;
  social_links: { instagram?: string; facebook?: string; tiktok?: string; website?: string };
  status: ClubStatus;
  is_featured: boolean;
  grace_until: string | null;
  created_at: string;
  updated_at: string;
  view_count?: number;
  like_count?: number;
};

export type Subscription = {
  id: string;
  club_id: string;
  payfast_token: string | null;
  status: SubscriptionStatus;
  amount: number;
  next_billing_date: string | null;
  created_at: string;
  updated_at: string;
};

export type Payment = {
  id: string;
  club_id: string;
  payfast_reference: string | null;
  amount: number;
  status: PaymentStatus;
  payment_date: string | null;
  raw_itn_data: Record<string, string> | null;
  created_at: string;
};

export type FoodMenuItem = {
  id: string;
  club_id: string;
  name: string;
  description: string | null;
  price: number;
  sort_order: number;
};

export type DrinkCategory =
  | "Beer"
  | "Cider"
  | "Wine"
  | "Champagne and sparkling wine"
  | "Whisky"
  | "Vodka"
  | "Gin"
  | "Rum"
  | "Brandy"
  | "Tequila"
  | "Other spirits"
  | "Cocktails"
  | "Shooters"
  | "Soft drinks"
  | "Water"
  | "Energy drinks"
  | "Juices"
  | "Mixers"
  | "Non-alcoholic drinks"
  | "Other"
  | "Ready-to-drink beverages"
  | "Cognac"
  | "Champagne"
  | "Soft Drinks and Mixers"
  | "Non-alcoholic beverages";

export type VenueDrink = {
  id: string;
  club_id: string;
  brand: string;
  name: string;
  category: DrinkCategory;
  package_size: string;
  volume_ml: number | null;
  description: string | null;
  image_url: string | null;
  price: number;
  availability: boolean;
  created_at: string;
  updated_at: string;
  clubs?: Pick<Club, "id" | "company_name" | "city">;
};

export type GalleryImage = {
  id: string;
  club_id: string;
  image_url: string;
  caption: string | null;
  sort_order: number;
};

export type ClubEvent = {
  id: string;
  club_id: string;
  created_by: string;
  title: string;
  description: string | null;
  event_date: string;
  event_time: string | null;
  poster_url: string | null;
  created_at: string;
};

export type PublicClubEvent = Omit<ClubEvent, "created_by"> & {
  venue_name: string;
  venue_city: string;
  venue_province: string;
  venue_slug: string | null;
};

export type LiveBroadcastType = "VENUE_CAMERA" | "DJ_PERFORMANCE";
export type LiveBroadcastStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "PREPARING"
  | "READY"
  | "LIVE"
  | "RECONNECTING"
  | "ENDED"
  | "FAILED"
  | "CANCELLED"
  | "SUSPENDED";

export type LiveBroadcast = {
  id: string;
  club_id: string;
  created_by: string;
  type: LiveBroadcastType;
  title: string;
  description: string | null;
  performer_name: string | null;
  event_name: string | null;
  poster_url: string | null;
  status: LiveBroadcastStatus;
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  provider: string;
  provider_input_id: string | null;
  provider_playback_id: string | null;
  failure_reason: string | null;
  rights_acknowledged: boolean;
  privacy_acknowledged: boolean;
  created_at: string;
  updated_at: string;
};

export type PublicLiveBroadcast = Pick<
  LiveBroadcast,
  | "id"
  | "club_id"
  | "type"
  | "title"
  | "description"
  | "performer_name"
  | "event_name"
  | "poster_url"
  | "status"
  | "scheduled_start_at"
  | "scheduled_end_at"
  | "started_at"
  | "ended_at"
  | "provider_playback_id"
  | "created_at"
> & {
  club_name: string;
  city: string;
  province: string;
  address: string;
  club_cover_image_url: string | null;
  club_slug: string | null;
};

export type ClubWithRelations = Club & {
  food_menu_items?: FoodMenuItem[];
  club_gallery?: GalleryImage[];
  subscriptions?: Subscription[];
};

