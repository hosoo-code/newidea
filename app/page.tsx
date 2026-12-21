import { Metadata } from "next";
import Link from "next/link";
import { getLocalMovies, getLocalMoviesByCategory } from "@/lib/movies";
import { getCategories } from "@/lib/categories";
import HomeHero, { type HeroItem } from "@/components/local/HomeHero";
import MovieRow from "@/components/local/MovieRow";
import GuestBanner from "@/components/local/GuestBanner";
import { signPlaybackUrl } from "@/lib/r2";

export const metadata: Metadata = {
  title: "Нүүр | Kino Mangas",
  description: "Kino Mangas дээр нэмэгдсэн шинэ болон шилдэг кинонууд.",
};

export const revalidate = 60;

export default async function HomePage() {
  const [all, categories] = await Promise.all([getLocalMovies(60), getCategories()]);

  if (all.length === 0) {
    return (
      <div className="app-bg-enhanced mt-16 flex min-h-[60vh] items-center justify-center px-6 text-center">
        <p className="text-gray-400">Одоогоор кино нэмэгдээгүй байна.</p>
      </div>
    );
  }

  // Admin-ы үүсгэсэн ангилал бүр нэг мөр (нүүрэнд харуулахаар тохируулсан, кинотой нь)
  const rows = await Promise.all(
    categories
      .filter((c) => c.show_on_home)
      .map(async (c) => ({ category: c, movies: await getLocalMoviesByCategory(c.id, 15) }))
  );
  const visibleRows = rows.filter((r) => r.movies.length > 0);

  // Баннер (хажуу тийш гүйлгэдэг слайдер): эхэнд "баннерт ашиглах" ангиллын кинонууд, дараа нь бусад бүх шинэ кинонууд (нийт 10 хүртэл)
  const heroCat = categories.find((c) => c.is_hero);
  const heroMovies = heroCat ? await getLocalMoviesByCategory(heroCat.id, 10) : [];
  const heroIds = new Set(heroMovies.map((m) => m.id));
  const baseHero = [
    ...heroMovies.map((movie) => ({ movie, badge: heroCat!.name })),
    ...all.filter((m) => !heroIds.has(m.id)).map((movie) => ({ movie, badge: "Шинэ" })),
  ]
    // Trailer-тэй кинонууд баннерын эхэнд (эрэмбэ хадгалагдана)
    .sort((a, b) => Number(!!b.movie.trailer_url) - Number(!!a.movie.trailer_url))
    .slice(0, 10);
  // Баннер дээр trailer автоматаар тоглоно (R2 файл бол signed URL)
  const heroItems: HeroItem[] = await Promise.all(
    baseHero.map(async (it) => ({
      ...it,
      trailerUrl: it.movie.trailer_url ? await signPlaybackUrl(it.movie.trailer_url).catch(() => null) : null,
    }))
  );

  return (
    <div className="app-bg-enhanced mt-16 pb-10">
      <HomeHero items={heroItems} />
      <div className="container mx-auto space-y-8 px-4 pt-6 sm:space-y-10">
        <GuestBanner />
        {/* Бүх кино – хамгийн шинээс нь эхлэн хажуу тийш гүйлгэж үзнэ */}
        <MovieRow title="Шинэ нэмэгдсэн" movies={all.slice(0, 30)} />
        {visibleRows.map(({ category, movies }) => (
          <MovieRow key={category.id} title={category.name} movies={movies} href={`/films?cat=${category.id}`} />
        ))}
        <div className="pt-2 text-center">
          <Link href="/films" className="inline-block rounded-xl border border-gray-700 px-6 py-3 text-sm font-semibold text-white active:scale-95">
            Бүх киног үзэх
          </Link>
        </div>
      </div>
    </div>
  );
}
