"use client";
import SearchBar from "@/components/search/SearchBar";
import React, { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useDebounce } from "use-debounce";
import type { LocalMovie } from "@/lib/movies";
import LocalMovieCard from "@/components/local/LocalMovieCard";
import ResponsiveGrid from "@/components/layout/ResponsiveGrid";
import { PageLoading } from "../loading/PageLoading";

const MIN_SEARCH_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 400;

const SearchPageContent = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [typedValue, setTypedValue] = useState<string>("");
  const [movies, setMovies] = useState<LocalMovie[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [debouncedSearchValue, { flush }] = useDebounce(typedValue, SEARCH_DEBOUNCE_MS);
  const q = debouncedSearchValue.trim();
  const isSearching = q.length >= MIN_SEARCH_LENGTH;

  // Анх ачаалахад URL-ийн ?q= утгыг авна
  useEffect(() => {
    const query = searchParams.get("q");
    if (query && query.trim() !== "") setTypedValue(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateSearchURL = (query: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (query.trim() === "") params.delete("q");
    else params.set("q", query);
    router.replace(params.toString() ? `/search?${params.toString()}` : "/search", { scroll: false });
  };

  // Хоосон үед манай сүүлийн кинонууд, 2+ тэмдэгттэй үед нэрээр хайна
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    fetch(`/api/movies/search?q=${encodeURIComponent(isSearching ? q : "")}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return ((await r.json()) as { results: LocalMovie[] }).results ?? [];
      })
      .then((res) => {
        if (cancelled) return;
        setMovies(res);
        setIsLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        console.error("Movie search failed:", e);
        setMovies([]);
        setError("Кино ачаалж чадсангүй. Дахин оролдоно уу.");
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [q, isSearching]);

  const handleSearchInput = (value: string) => {
    setTypedValue(value);
    if (value.trim().length >= MIN_SEARCH_LENGTH || value.trim().length === 0) updateSearchURL(value);
  };

  // Enter / хайх товч: debounce-ыг хүлээлгүй шууд хайна
  const handleSearchSubmit = (value: string) => {
    setTypedValue(value);
    updateSearchURL(value);
    flush();
  };

  return (
    <div className="container mx-auto px-4 pb-12">
      <SearchBar onTyping={handleSearchInput} onSearch={handleSearchSubmit} initialValue={typedValue} />

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-bold text-white">
          {isSearching ? `"${q}" — хайлтын үр дүн` : "Манай кинонууд"}
        </h2>

        {isLoading && <PageLoading>Кино ачаалж байна...</PageLoading>}

        {!isLoading && error && (
          <div className="rounded-lg border border-red-700 bg-red-900/50 px-4 py-2 text-center text-sm text-red-300">
            {error}
          </div>
        )}

        {!isLoading && !error && movies.length === 0 && (
          <p className="py-16 text-center text-gray-400">
            {isSearching ? `"${q}" гэсэн кино олдсонгүй` : "Кино алга байна"}
          </p>
        )}

        {!isLoading && movies.length > 0 && (
          <ResponsiveGrid>
            {movies.map((m) => (
              <LocalMovieCard key={m.id} movie={m} />
            ))}
          </ResponsiveGrid>
        )}
      </section>
    </div>
  );
};

export default SearchPageContent;
