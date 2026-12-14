import { createClient } from "@supabase/supabase-js";

const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const rawKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

const supabaseUrl = rawUrl.startsWith("http") ? rawUrl : "https://supabase.co";
const supabaseAnonKey = rawKey.length > 0 ? rawKey : "placeholder-anon-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface SlideSubItem {
  title: string;
  subtitle: string;
  note: string;
  imageUrl: string;
  youtubeUrl: string;
  startSeconds: number;
  durationSeconds: number;
}

export interface SlideRecord {
  id: string;
  sort_order: number;
  type: "intro" | "song" | "characters" | "carousel" | "outro";
  bg_gradient: string;
  tag: string;
  title: string;
  subtitle: string;
  image_url: string;
  youtube_url: string;
  start_seconds: number;
  duration_seconds: number;
  characters: any[];
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|v\/)|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

