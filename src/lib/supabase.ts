import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export interface CharacterItem {
  name: string;
  from: string;
  note: string;
  imageUrl: string;
  youtubeUrl: string;
  startSeconds: number;
  durationSeconds: number;
}

export interface SlideRecord {
  id: string;
  sort_order: number;
  type: "intro" | "song" | "characters" | "outro";
  bg_gradient: string;
  tag: string;
  title: string;
  subtitle: string;
  image_url: string;
  youtube_url: string;
  start_seconds: number;
  duration_seconds: number;
  characters: CharacterItem[];
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}
