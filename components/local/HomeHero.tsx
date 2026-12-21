"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Play, Volume2, VolumeX } from "lucide-react";
import type { LocalMovie } from "@/lib/movies";

export interface HeroItem {
  movie: LocalMovie;
  badge: string;
  trailerUrl?: string | null; // тоглуулахад бэлэн (R2 бол signed) trailer линк
}

const isFileUrl = (u: string) => /\.(mp4|webm)$/i.test(u.split("?")[0]);
const isEmbedUrl = (u: string) => /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/.test(u);
// Embed-ийг дуугүй, удирдлагагүй, автоматаар эхлүүлнэ
const autoplayEmbed = (u: string) =>
  u + (u.includes("?") ? "&" : "?") + (u.includes("vimeo") ? "autoplay=1&muted=1&background=1" : "autoplay=1&mute=1&controls=0&playsinline=1&modestbranding=1&enablejsapi=1");

const EMBED_PREVIEW_MS = 30000; // embed-ийн төгсгөлийг мэдэх боломжгүй тул 30 сек үзүүлээд зураг руу буцна

// Нүүрний баннер – хажуу тийш гүйлгэж (swipe) үзэх слайдер. Доор нь цэгэн заагч, 5 секунд тутам автоматаар шилжинэ.
export default function HomeHero({ items }: { items: HeroItem[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const pausedUntil = useRef(0);
  const [active, setActive] = useState(0);
  const [trailerOn, setTrailerOn] = useState(false); // идэвхтэй слайд дээр trailer тоглож байна
  const [ready, setReady] = useState(false); // trailer-ийн эхний кадр гарсан (fade-in)
  const [muted, setMuted] = useState(true);
  const trailerRef = useRef(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const count = items.length;
  const activeTrailer = items[active]?.trailerUrl ?? null;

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
      if (!el || trailerRef.current || Date.now() < pausedUntil.current) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % count;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(t);
  }, [count]);

  // Слайд идэвхжээд 1.5 сек өнгөрвөл trailer-ийг дуугүй, автоматаар эхлүүлнэ (Data saver / motion багасгасан үед эхлүүлэхгүй)
  useEffect(() => {
    setTrailerOn(false);
    setReady(false);
    trailerRef.current = false;
    if (!activeTrailer || !(isFileUrl(activeTrailer) || isEmbedUrl(activeTrailer))) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const t = setTimeout(() => {
      trailerRef.current = true;
      setTrailerOn(true);
      if (!isFileUrl(activeTrailer)) {
        setReady(true);
        hide = setTimeout(stopTrailer, EMBED_PREVIEW_MS);
      }
    }, 600);
    return () => {
      clearTimeout(t);
      if (hide) clearTimeout(hide);
      trailerRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, activeTrailer]);

  const stopTrailer = () => {
    trailerRef.current = false;
    setTrailerOn(false);
    setReady(false);
    pausedUntil.current = Date.now() + 500; // дараагийн тикээр дараагийн слайд руу шилжинэ
  };

  // Дууг нээх/хаах. Файл бол <video muted>, embed бол YouTube/Vimeo-ийн postMessage API-аар
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    const w = iframeRef.current?.contentWindow;
    if (!w || !activeTrailer) return;
    if (activeTrailer.includes("vimeo")) w.postMessage(JSON.stringify({ method: "setVolume", value: next ? 0 : 1 }), "*");
    else w.postMessage(JSON.stringify({ event: "command", func: next ? "mute" : "unMute", args: [] }), "*");
  };

  const pause = () => {
    pausedUntil.current = Date.now() + 8000;
  };

  return (
    <section className="relative h-[80vh] min-h-[460px] max-h-[760px] w-full overflow-hidden" aria-roledescription="carousel">
      <div
        ref={scroller}
        onScroll={onScroll}
        onPointerDown={pause}
        onPointerEnter={pause}
        onTouchMove={pause}
        className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, i) => {
          const { movie, badge } = item;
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
              {trailerOn && i === active && item.trailerUrl && (
                isFileUrl(item.trailerUrl) ? (
                  <video
                    key={item.trailerUrl}
                    src={item.trailerUrl}
                    autoPlay
                    muted={muted}
                    playsInline
                    preload="auto"
                    disablePictureInPicture
                    controlsList="nodownload noremoteplayback"
                    onPlaying={() => setReady(true)}
                    onEnded={stopTrailer}
                    onError={stopTrailer}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}
                  />
                ) : (
                  <iframe
                    key={item.trailerUrl}
                    ref={iframeRef}
                    src={autoplayEmbed(item.trailerUrl)}
                    title={`${movie.title} trailer`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    referrerPolicy="no-referrer"
                    tabIndex={-1}
                    className="pointer-events-none absolute left-1/2 top-1/2 h-[56.25vw] min-h-full w-[177.78vh] min-w-full -translate-x-1/2 -translate-y-1/2 border-0"
                  />
                )
              )}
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

      {trailerOn && ready && activeTrailer && (
        <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> Трейлер
        </div>
      )}
      {trailerOn && ready && activeTrailer && (
        <button
          type="button"
          aria-label={muted ? "Дууг нээх" : "Дууг хаах"}
          onClick={toggleMute}
          className="absolute bottom-12 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/50 text-white backdrop-blur-md active:scale-95 sm:bottom-14"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      )}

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
