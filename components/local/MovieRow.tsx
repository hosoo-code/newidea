import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { LocalMovie } from "@/lib/movies";
import LocalMovieCard from "./LocalMovieCard";

// Хажуу тийш гүйлгэх мөр. Утсан дээр дэлгэцийн ирмэг хүртэл гүйлгэгдэнэ.
export default function MovieRow({ title, movies, href = "/films" }: { title: string; movies: LocalMovie[]; href?: string }) {
  if (movies.length === 0) return null;
  return (
    <section>
      <div className="mb-3 flex items-end justify-between">
        <h2 className="flex items-center gap-2.5 text-lg font-bold text-white sm:text-2xl">
          <span className="h-5 w-1 rounded-full bg-theme-primary sm:h-6" />
          {title}
        </h2>
        <Link href={href} className="inline-flex items-center rounded-full border border-theme-primary/40 px-3 py-1 text-xs font-medium text-theme-primary transition-colors hover:bg-theme-primary/10 sm:text-sm">
          Бүгд <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 pb-3 scrollbar-hide sm:gap-4">
        {movies.map((m) => (
          <div key={m.id} className="shrink-0 snap-start">
            <LocalMovieCard movie={m} variant="horizontal" />
          </div>
        ))}
        <div className="w-1 shrink-0" />
      </div>
    </section>
  );
}
