"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { LocalMovie } from "@/lib/movies";

export interface HeroItem {
  movie: LocalMovie;
  badge: string;
}

// Нүүрний баннер – хажуу тийш гүйлгэж (swipe) үзэх слайдер. Доор нь цэгэн заагч, 5 секунд тутам автоматаар шилжинэ.
export default function HomeHero({ items }: { items: HeroItem[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const pausedUntil = useRef(0);
  const [active, setActive] = useState(0);
  const count = items.length;

  const goTo = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ left: ((i % count) + count) % count * el.clientWidth, behavior: "smooth" });
  };

  const onScroll = () => {
    const el = scroller.current;
    if (!el || !el.clientWidth) return;
    setActive(Math.round(el.scrollLeft / el.clientWidth));
  };

  // Автомат шилжилт (хэрэглэгч хүрсэн/хулгана дээр байвал түр зогсоно)
  useEffect(() => {
    if (count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      const el = scroller.current;
      if (!el || Date.now() < pausedUntil.current) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(t);
  }, [count]);

  const pause = () => {
    pausedUntil.current = Date.now() + 8000;
  };

  return (
    <section className="relative h-[68vh] min-h-[420px] max-h-[640px] w-full overflow-hidden" aria-roledescription="carousel">
      <div
        ref={scroller}
        onScroll={onScroll}
        onPointerDown={pause}
        onPointerEnter={pause}
        onTouchMove={pause}
        className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map(({ movie, badge }, i) => {
          const img = movie.backdrop_url || movie.poster_url || "https://i.imgur.com/wjVuAGb.png";
          const rating = Number(movie.rating ?? 0);
          return (
            <article key={movie.id} className="relative h-full w-full shrink-0 snap-start snap-always">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img}
                alt=""
                loading={i === 0 ? "eager" : "lazy"}
                draggable={false}
                className="absolute inset-0 h-full w-full select-none object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f1c] via-black/45 to-black/10" />
              <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl space-y-3 px-4 pb-14 sm:px-8">
                <span className="inline-block rounded-full bg-theme-primary px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black shadow-lg shadow-black/40">
                  {badge}
                </span>
                <h1 className="line-clamp-2 text-3xl font-extrabold leading-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)] sm:text-5xl">{movie.title}</h1>
                <p className="text-sm text-gray-200">
                  {rating > 0 && <span className="font-semibold text-yellow-400">★ {rating.toFixed(1)}</span>}
                  {movie.release_year ? ` · ${movie.release_year}` : ""}
                  {movie.runtime ? ` · ${movie.runtime} мин` : ""}
                </p>
                {movie.genres && movie.genres.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {movie.genres.slice(0, 3).map((g) => (
                      <span key={g} className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white backdrop-blur-sm">
                        {g}
                      </span>
                    ))}
                  </div>
                )}
                {movie.overview && <p className="line-clamp-2 max-w-xl text-sm text-gray-300">{movie.overview}</p>}
                <Link
                  href={`/films/${movie.id}`}
                  className="mt-1 inline-flex items-center gap-2 rounded-2xl bg-theme-primary px-7 py-3.5 text-base font-bold text-black shadow-lg shadow-yellow-500/20 transition-all hover:brightness-110 active:scale-95"
                >
                  <Play className="h-5 w-5 fill-current" /> Үзэх
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <div className="pointer-events-none absolute right-4 top-4 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
            {active + 1} / {count}
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex items-center justify-center gap-2">
            {items.map(({ movie }, i) => (
              <button
                key={movie.id}
                type="button"
                aria-label={`${i + 1}-р кино`}
                onClick={() => {
                  pause();
                  goTo(i);
                }}
                className={`pointer-events-auto h-2 rounded-full transition-all duration-300 ${
                  i === active ? "w-8 bg-theme-primary" : "w-2 bg-white/40"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label="Өмнөх"
            onClick={() => {
              pause();
              goTo(active - 1);
            }}
            className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70 sm:flex"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Дараах"
            onClick={() => {
              pause();
              goTo(active + 1);
            }}
            className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70 sm:flex"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}
    </section>
  );
}
