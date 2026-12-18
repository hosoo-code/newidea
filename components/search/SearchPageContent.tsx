"use client";
import SearchDisplay from "@/components/search/SearchDisplay";
import FilterWrapper from "@/components/filter/FilterWrapper";
import SearchBar from "@/components/search/SearchBar";
import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useDebounce } from "use-debounce";
import { TMDBMovie, TMDBTVShow } from "@/lib/types";
import { api } from "@/lib/api";
import type { LocalMovie } from "@/lib/movies";
import LocalMovieCard from "@/components/local/LocalMovieCard";
import ResponsiveGrid from "@/components/layout/ResponsiveGrid";
import { PageLoading } from "../loading/PageLoading";

type ContentSource = "search" | "filter" | "none";
const MIN_SEARCH_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 400;

interface AsyncResultsSectionProps {
  isLoading: boolean;
  displayResults: (TMDBMovie | TMDBTVShow)[];
  localResults: LocalMovie[];
  activeSource: ContentSource;
  currentError: string | null;
  statusMessage: string | null;
}

const AsyncResultsSection = ({
  isLoading,
  displayResults,
  localResults,
  activeSource,
  currentError,
  statusMessage,
}: AsyncResultsSectionProps) => {
  return (
    <>
      {/* Status Message */}
      {statusMessage && (
        <div className="flex justify-center mb-6">
          <div
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              currentError
                ? "bg-red-900/50 text-red-300 border border-red-700"
                : "bg-theme-primary/20 text-theme-primary border border-theme-primary/30"
            }`}
          >
            {statusMessage}
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <PageLoading>
          {activeSource === "search"
            ? "Searching..."
            : "Discovering content..."}
        </PageLoading>
      )}

      {/* Манай өөрийн кинонууд */}
      {!isLoading && activeSource === "search" && localResults.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-xl font-bold text-white">Манай кинонууд</h2>
          <ResponsiveGrid>
            {localResults.map((m) => (
              <LocalMovieCard key={m.id} movie={m} />
            ))}
          </ResponsiveGrid>
        </section>
      )}

      {/* Results Display */}
      {!isLoading && displayResults.length > 0 && (
        <Suspense fallback={<PageLoading>Үр дүнг ачаалж байна...</PageLoading>}>
          <SearchDisplay movies={displayResults} />
        </Suspense>
      )}

      {/* Empty State */}
      {!isLoading && activeSource === "none" && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="text-gray-400 text-lg mb-2">
            Сонирхолтой кино, цуврал хайх уу?
          </div>
          <div className="text-gray-500 text-sm">
            Дээрх хайлтын талбар эсвэл шүүлтүүрийг ашиглан кино, цуврал олоорой
          </div>
        </div>
      )}
    </>
  );
};

const SearchPageContent = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Search-related state
  const [searchResults, setSearchResults] = useState<
    (TMDBMovie | TMDBTVShow)[]
  >([]);
  const [typedValue, setTypedValue] = useState<string>("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [localResults, setLocalResults] = useState<LocalMovie[]>([]);

  // Filter-related state
  const [filterResults, setFilterResults] = useState<
    (TMDBMovie | TMDBTVShow)[]
  >([]);
  const [isFiltering, setIsFiltering] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);

  // Display state - determines which results to show
  const [activeSource, setActiveSource] = useState<ContentSource>("none");
  const [displayResults, setDisplayResults] = useState<
    (TMDBMovie | TMDBTVShow)[]
  >([]);

  // Debounced search value
  const [debouncedSearchValue, { flush }] = useDebounce(typedValue, SEARCH_DEBOUNCE_MS);

  /**
   * Initialize search from URL parameters
   */
  useEffect(() => {
    const query = searchParams.get("q");
    if (query && query.trim() !== "") {
      setTypedValue(query);
    }
    // Зөвхөн анх ачаалахад: URL солигдох бүрт дахин оноовол хэрэглэгчийн бичиж буй текст дарагдаж, үсэг алдагддаг байсан
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Update URL when search value changes
   */
  const updateSearchURL = (query: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (query.trim() === "") {
      params.delete("q");
    } else {
      params.set("q", query);
    }

    const newURL = params.toString()
      ? `/search?${params.toString()}`
      : "/search";
    router.replace(newURL, { scroll: false });
  };

  /**
   * Handle search functionality - completely independent of filters
   */
  useEffect(() => {
    let cancelled = false;
    const q = debouncedSearchValue.trim();

    const performSearch = async () => {
      // Хамгийн багадаа 2 тэмдэгт
      if (q.length < MIN_SEARCH_LENGTH) {
        setSearchResults([]);
        setLocalResults([]);
        setSearchError(null);
        setActiveSource((prev) => (prev === "search" ? "none" : prev));
        setDisplayResults([]);
        setIsSearching(false);
        return;
      }

      setIsSearching(true);
      setSearchError(null);

      // Манай өөрийн кино + TMDB хоёрыг зэрэг хайна. Аль нэг нь алдаа гарсан ч нөгөөгийнх нь үр дүн гарна.
      const [localRes, tmdbRes] = await Promise.allSettled([
        fetch(`/api/movies/search?q=${encodeURIComponent(q)}`).then(async (r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return ((await r.json()) as { results: LocalMovie[] }).results ?? [];
        }),
        api.search(q),
      ]);
      if (cancelled) return;

      const local = localRes.status === "fulfilled" ? localRes.value : [];
      const tmdb = tmdbRes.status === "fulfilled" ? tmdbRes.value.results ?? [] : [];
      if (localRes.status === "rejected") console.error("Local search failed:", localRes.reason);
      if (tmdbRes.status === "rejected") console.error("TMDB search failed:", tmdbRes.reason);

      setLocalResults(local);
      setSearchResults(tmdb);
      setDisplayResults(tmdb);
      setActiveSource("search");

      if (local.length === 0 && tmdb.length === 0) {
        const bothFailed = localRes.status === "rejected" && tmdbRes.status === "rejected";
        setSearchError(bothFailed ? "Хайлт амжилтгүй боллоо. Дахин оролдоно уу." : `"${q}" гэсэн үр дүн олдсонгүй`);
      }
      setIsSearching(false);
    };

    performSearch();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearchValue]);

  /**
   * Handle search input changes
   */
  const handleSearchInput = (value: string) => {
    setTypedValue(value);
    // Only update URL if search query has 3+ characters or is empty (for clearing)
    if (value.trim().length >= MIN_SEARCH_LENGTH || value.trim().length === 0) {
      updateSearchURL(value);
    }
  };

  /**
   * Enter / хайх товч: debounce-ыг хүлээлгүй шууд хайна
   */
  const handleSearchSubmit = (value: string) => {
    setTypedValue(value);
    updateSearchURL(value);
    flush();
  };

  /**
   * Handle filter results from FilterWrapper
   */
  const handleFilterResults = (results: (TMDBMovie | TMDBTVShow)[]) => {
    setFilterResults(results);
    setActiveSource("filter");
    setDisplayResults(results);
  };

  /**
   * Handle filter loading state
   */
  const handleFilterLoading = (isLoading: boolean) => {
    setIsFiltering(isLoading);
  };

  /**
   * Handle filter errors
   */
  const handleFilterError = (error: string | null) => {
    setFilterError(error);
  };

  /**
   * Determine loading state based on active source
   */
  const isLoading = isSearching || (activeSource === "filter" && isFiltering);

  /**
   * Determine error message based on active source
   */
  const currentError = activeSource === "search" ? searchError : filterError;

  /**
   * Compute status message once in parent
   */
  const statusMessage: string | null = (() => {
    if (currentError) return currentError;

    if (activeSource === "search" && searchResults.length + localResults.length > 0) {
      return `"${debouncedSearchValue.trim()}" — ${searchResults.length + localResults.length} үр дүн олдлоо`;
    }

    if (activeSource === "filter" && filterResults.length > 0) {
      return `Discovered ${filterResults.length} content item(s)`;
    }

    return null;
  })();

  return (
    <div className="container mx-auto px-4 pb-12">
      {/* Search Bar Section - Static */}
      <SearchBar onTyping={handleSearchInput} onSearch={handleSearchSubmit} initialValue={typedValue} />

      {/* Filter Section - Static wrapper, async content inside */}
      <FilterWrapper
        onResultsChange={handleFilterResults}
        onLoadingChange={handleFilterLoading}
        onErrorChange={handleFilterError}
      />

      {/* Async content section with its own Suspense boundary */}
      <Suspense fallback={<PageLoading>Контентыг ачаалж байна...</PageLoading>}>
        <AsyncResultsSection
          isLoading={isLoading}
          displayResults={displayResults}
          localResults={localResults}
          activeSource={activeSource}
          currentError={currentError}
          statusMessage={statusMessage}
        />
      </Suspense>
    </div>
  );
};

export default SearchPageContent;
