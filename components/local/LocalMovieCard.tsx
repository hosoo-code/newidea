import Link from "next/link";
import { Play } from "lucide-react";
import type { LocalMovie } from "@/lib/movies";

// Гар утсан дээр hover байхгүй тул нэр/он/үнэлгээ үргэлж харагдана.
export default function LocalMovieCard({
  movie,
  variant = "grid",
}: {
  movie: LocalMovie;
  variant?: "horizontal" | "grid";
}) {
  const width = variant === "horizontal" ? "w-[132px] sm:w-[160px] md:w-[190px]" : "w-full";
  const rating = Number(movie.rating ?? 0);
  // Сүүлийн 7 хоногт нэмэгдсэн бол "ШИНЭ" тэмдэг
  const isNew = Date.now() - new Date(movie.created_at).getTime() < 7 * 24 * 60 * 60 * 1000;
  return (
    <Link href={`/films/${movie.id}`} title={movie.title} className={`group block ${width} active:scale-[0.97] transition-transform`}>
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-gray-800 shadow-lg shadow-black/40 ring-1 ring-white/10 transition-all group-hover:ring-theme-primary/70">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={movie.poster_url || "https://i.imgur.com/wjVuAGb.png"}
          alt={`${movie.title} poster`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
        {rating > 0 && (
          <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-bold text-yellow-400 backdrop-blur-sm">
            ★ {rating.toFixed(1)}
          </span>
        )}
        {isNew && (
          <span className="absolute right-2 top-2 rounded-full bg-theme-primary px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-black">
            Шинэ
          </span>
        )}
        <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-theme-primary text-black opacity-90 shadow-md transition-transform group-hover:scale-110">
          <Play className="h-4 w-4 fill-current" />
        </span>
      </div>
      <h3 className="mt-2 line-clamp-1 text-sm font-semibold text-white">{movie.title}</h3>
      <p className="text-xs text-gray-400">
        {movie.release_year ?? "—"}
        {movie.genres?.[0] ? ` · ${movie.genres[0]}` : ""}
      </p>
    </Link>
  );
}
