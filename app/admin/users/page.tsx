import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { requireAdmin } from "@/lib/auth";
import UsersManager, { type UserRow, type GrantedMovie } from "@/components/admin/UsersManager";
import { normalizePhone } from "@/lib/phone";

export const dynamic = "force-dynamic";
export const metadata = { title: "Хэрэглэгчид | Kino Mangas", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin();
  const { q: raw } = await searchParams;
  const q = (raw ?? "").trim().slice(0, 80);

  let query = supabaseAdmin()
    .from("profiles")
    .select("id,email,role,premium_until,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(50);
  if (q) {
    if (UUID.test(q)) query = query.eq("id", q);
    else {
      // "9911 2233", "+976 99112233" гэх мэтийг 8 оронтой дугаар болгож хайна
      const term = normalizePhone(q) ?? q.replace(/[%_\\,().*"']/g, "").replace(/\s+/g, "");
      if (term) query = query.ilike("email", `%${term}%`);
    }
  }
  const { data, count, error } = await query;

  // Эдгээр хэрэглэгчдэд олгосон/авсан кинонууд
  const granted: Record<string, GrantedMovie[]> = {};
  const ids = (data ?? []).map((u) => u.id);
  if (ids.length) {
    const { data: pur } = await supabaseAdmin()
      .from("movie_purchases")
      .select("user_id,movie_id,payment_id,movies(title)")
      .in("user_id", ids);
    for (const p of pur ?? []) {
      const m = Array.isArray(p.movies) ? p.movies[0] : p.movies;
      (granted[p.user_id] ??= []).push({ movie_id: p.movie_id, title: m?.title ?? `#${p.movie_id}`, paid: !!p.payment_id });
    }
  }

  return (
    <div className="app-bg-enhanced min-h-screen pt-24 pb-12 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Хэрэглэгчид</h1>
            <p className="text-sm text-gray-400">Нийт {count ?? 0}{q && ` · "${q}" хайлт`}</p>
          </div>
          <Link href="/admin" className="text-sm text-gray-300 hover:text-white">← Кинонууд</Link>
        </div>

        <form className="flex gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Утасны дугаар эсвэл ID"
            inputMode="search"
            className="flex-1 rounded-xl border border-gray-700 bg-gray-900 px-4 py-2.5 text-white outline-none focus:border-theme-primary"
          />
          <button className="rounded-xl bg-theme-primary px-5 font-semibold text-black">Хайх</button>
        </form>

        {error && <p className="text-red-400">{error.message}</p>}
        <UsersManager users={(data ?? []) as UserRow[]} meId={me?.id ?? ""} granted={granted} />
      </div>
    </div>
  );
}
