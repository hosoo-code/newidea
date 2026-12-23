import { supabasePublic, supabaseAdmin } from "./supabase";

export interface Episode {
  season: number;
  episode: number;
  url: string;
}

export interface LocalMovie {
  episodes?: Episode[] | null;
  id: number;
  title: string;
  original_title: string | null;
  overview: string | null;
  poster_url: string | null;
  backdrop_url: string | null;
  release_year: number | null;
  rating: number | null;
  runtime: number | null;
  genres: string[] | null;
  category_ids: number[] | null;
  video_url: string | null;
  trailer_url: string | null;
  tmdb_id: number | null;
  published: boolean;
  created_at: string;
}

export async function getLocalMovies(limit?: number): Promise<LocalMovie[]> {
  try {
    let q = supabasePublic()
      .from("movies")
      .select("*")
      .eq("published", true)
      .order("created_at", { ascending: false });
    if (limit) q = q.limit(limit);
    const { data, error } = await q;
    if (error) throw error;
    return (data as LocalMovie[]) ?? [];
  } catch (e) {
    console.error("[movies] getLocalMovies failed:", e);
    return [];
  }
}

export interface MovieFilters {
  categoryId?: number;
  genre?: string;
  year?: number;
}

export async function getLocalMoviesPage(
  page = 1,
  pageSize = 24,
  filters: MovieFilters = {}
): Promise<{ movies: LocalMovie[]; total: number }> {
  try {
    const from = (Math.max(1, page) - 1) * pageSize;
    let q = supabasePublic()
      .from("movies")
      .select("*", { count: "exact" })
      .eq("published", true);
    if (filters.categoryId) q = q.contains("category_ids", [filters.categoryId]);
    if (filters.genre) q = q.contains("genres", [filters.genre]);
    if (filters.year) q = q.eq("release_year", filters.year);
    const { data, error, count } = await q
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    return { movies: (data as LocalMovie[]) ?? [], total: count ?? 0 };
  } catch (e) {
    console.error("[movies] getLocalMoviesPage failed:", e);
    return { movies: [], total: 0 };
  }
}

// "Төрөл" ба "Он" шүүлтүүрийн сонголтууд (нийтлэгдсэн киноноос)
export async function getFilterOptions(): Promise<{ genres: string[]; years: number[] }> {
  try {
    const { data, error } = await supabasePublic()
      .from("movies")
      .select("genres,release_year")
      .eq("published", true);
    if (error) throw error;
    const genres = new Set<string>();
    const years = new Set<number>();
    for (const m of data ?? []) {
      (m.genres ?? []).forEach((g: string) => genres.add(g));
      if (m.release_year) years.add(m.release_year);
    }
    return {
      genres: [...genres].sort((a, b) => a.localeCompare(b)),
      years: [...years].sort((a, b) => b - a),
    };
  } catch (e) {
    console.error("[movies] getFilterOptions failed:", e);
    return { genres: [], years: [] };
  }
}

export async function getLocalMovie(id: number): Promise<LocalMovie | null> {
  try {
    const { data, error } = await supabasePublic()
      .from("movies")
      .select("*")
      .eq("id", id)
      .eq("published", true)
      .maybeSingle();
    if (error) throw error;
    return (data as LocalMovie) ?? null;
  } catch (e) {
    console.error("[movies] getLocalMovie failed:", e);
    return null;
  }
}

// Admin: draft-уудыг оролцуулан бүгдийг авна
export async function adminListMovies(): Promise<LocalMovie[]> {
  const { data, error } = await supabaseAdmin()
    .from("movies")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as LocalMovie[]) ?? [];
}

export async function adminGetMovie(id: number): Promise<LocalMovie | null> {
  const { data, error } = await supabaseAdmin()
    .from("movies")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as LocalMovie) ?? null;
}

// API-аар ирсэн өгөгдлийг цэвэрлэж зөвхөн зөвшөөрөгдсөн талбар үлдээнэ
// Trailer холбоос: YouTube / Vimeo-ийн энгийн линкийг embed болгоно. Бусад https линк (mp4/m3u8/embed) хэвээр.
export function normalizeTrailerUrl(raw: string): string {
  const u = new URL(raw);
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let yt: string | null = null;
  if (host === "youtu.be") yt = u.pathname.split("/")[1] || null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") yt = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{6,})/);
      if (m) yt = m[2];
    }
  }
  if (yt && /^[\w-]{6,20}$/.test(yt)) return `https://www.youtube-nocookie.com/embed/${yt}?rel=0`;
  if (host === "vimeo.com") {
    const id = u.pathname.match(/^\/(\d+)/)?.[1];
    if (id) return `https://player.vimeo.com/video/${id}`;
  }
  return raw;
}

export function sanitizeMovieInput(body: Record<string, unknown>) {
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const num = (v: unknown) => {
    const n = Number(v);
    return v === "" || v == null || Number.isNaN(n) ? null : n;
  };
  const httpsUrl = (v: unknown, label: string) => {
    const u = str(v);
    if (!u) return null;
    try {
      if (new URL(u).protocol !== "https:") throw new Error();
    } catch {
      throw new Error(`${label}: зөвхөн https:// холбоос зөвшөөрнө`);
    }
    return u;
  };
  const title = str(body.title);
  if (!title) throw new Error("Киноны нэр шаардлагатай");
  const genres = Array.isArray(body.genres)
    ? (body.genres as unknown[]).map((g) => String(g).trim()).filter(Boolean)
    : typeof body.genres === "string"
    ? body.genres.split(",").map((g) => g.trim()).filter(Boolean)
    : [];
  const category_ids = Array.isArray(body.category_ids)
    ? [...new Set((body.category_ids as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0))]
    : [];
  // Ангиуд: ирсэн үед л хадгална
  let episodes: Episode[] | undefined;
  if (Array.isArray(body.episodes)) {
    const seen = new Set<string>();
    episodes = (body.episodes as Record<string, unknown>[])
      .map((x) => {
        const season = Number(x?.season);
        const episode = Number(x?.episode);
        if (![season, episode].every((n) => Number.isInteger(n) && n > 0))
          throw new Error("Бүлэг, ангийн дугаар 1-ээс их бүхэл тоо байна");
        const label = `${season}-р бүлэг ${episode}-р анги`;
        const url = httpsUrl(x.url, label);
        if (!url) throw new Error(`${label}: видео холбоос алга`);
        if (seen.has(`${season}-${episode}`)) throw new Error(`${label} давхардсан байна`);
        seen.add(`${season}-${episode}`);
        return { season, episode, url };
      })
      .sort((a, b) => a.season - b.season || a.episode - b.episode);
  }
  return {
    ...(episodes && { episodes }),
    title,
    original_title: str(body.original_title),
    overview: str(body.overview),
    poster_url: httpsUrl(body.poster_url, "Poster"),
    backdrop_url: httpsUrl(body.backdrop_url, "Backdrop"),
    release_year: num(body.release_year),
    rating: num(body.rating) ?? 0,
    runtime: num(body.runtime),
    genres,
    category_ids,
    video_url: httpsUrl(body.video_url, "Видео"),
    trailer_url: (() => {
      const u = httpsUrl(body.trailer_url, "Trailer");
      return u ? normalizeTrailerUrl(u) : null;
    })(),
    tmdb_id: num(body.tmdb_id),
    published: body.published !== false,
  };
}

// Нэг ангиллын сүүлд нэмэгдсэн кинонууд (нүүр хуудасны мөр)
export async function getLocalMoviesByCategory(categoryId: number, limit = 15): Promise<LocalMovie[]> {
  try {
    const { data, error } = await supabasePublic()
      .from("movies")
      .select("*")
      .eq("published", true)
      .contains("category_ids", [categoryId])
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as LocalMovie[]) ?? [];
  } catch (e) {
    console.error("[movies] getLocalMoviesByCategory failed:", e);
    return [];
  }
}

// Хайлтын текстийг PostgREST .or()/ilike-д аюулгүй болгоно
export const cleanSearch = (q: string) =>
  q.replace(/[%_\\,().*"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

// Нийтийн хайлт: нийтлэгдсэн кинонуудаас нэр (монгол/эх нэр)-ээр
export async function searchLocalMovies(q: string, limit = 24): Promise<LocalMovie[]> {
  const s = cleanSearch(q);
  if (s.length < 2) return [];
  try {
    const { data, error } = await supabasePublic()
      .from("movies")
      .select("*")
      .eq("published", true)
      .or(`title.ilike.%${s}%,original_title.ilike.%${s}%`)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as LocalMovie[]) ?? [];
  } catch (e) {
    console.error("[movies] searchLocalMovies failed:", e);
    return [];
  }
}

export interface MovieOption {
  id: number;
  title: string;
  original_title: string | null;
  release_year: number | null;
  poster_url: string | null;
  published: boolean;
}

// Admin: хэрэглэгчид олгох киног нэрээр хайх (draft-ыг оролцуулна). Хоосон бол сүүлд нэмсэн 20.
export async function adminSearchMovies(q: string, limit = 20): Promise<MovieOption[]> {
  const s = cleanSearch(q);
  let query = supabaseAdmin()
    .from("movies")
    .select("id,title,original_title,release_year,poster_url,published")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (s) query = query.or(`title.ilike.%${s}%,original_title.ilike.%${s}%`);
  const { data, error } = await query;
  if (error) throw error;
  return (data as MovieOption[]) ?? [];
}
