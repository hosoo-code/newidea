"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDate, daysLeft } from "@/lib/format";
import { displayIdentity } from "@/lib/phone";

export interface UserRow {
  id: string;
  email: string | null;
  role: "user" | "admin";
  premium_until: string | null;
  created_at: string;
}

export interface GrantedMovie {
  movie_id: number;
  title: string;
  paid: boolean; // true → төлбөрөөр авсан (admin цуцлахгүй)
}

interface MovieOption {
  id: number;
  title: string;
  original_title: string | null;
  release_year: number | null;
  poster_url: string | null;
  published: boolean;
}

// Киног нэрээр хайж сонгоод тухайн хэрэглэгчид шууд олгоно
function MovieGrant({ granted, busy, onGrant }: { granted: GrantedMovie[]; busy: boolean; onGrant: (m: MovieOption) => void }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<MovieOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const have = new Set(granted.map((g) => g.movie_id));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/movies/search?q=${encodeURIComponent(q.trim())}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? "Хайлт амжилтгүй");
        if (!cancelled) {
          setItems(json.results ?? []);
          setErr(null);
        }
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Хайлт амжилтгүй");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  return (
    <div className="space-y-2 rounded-xl border border-gray-800 bg-black/30 p-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Киноны нэрээр хайх..."
        className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white outline-none focus:border-theme-primary"
      />
      {err && <p className="text-xs text-red-400">{err}</p>}
      {loading && items.length === 0 && <p className="text-xs text-gray-400">Хайж байна...</p>}
      {!loading && !err && items.length === 0 && <p className="text-xs text-gray-400">Кино олдсонгүй.</p>}
      <ul className="max-h-64 space-y-1.5 overflow-y-auto">
        {items.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-lg bg-gray-900/70 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.poster_url || "https://i.imgur.com/wjVuAGb.png"} alt="" className="h-12 w-8 shrink-0 rounded object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{m.title}</p>
              <p className="text-xs text-gray-400">
                {m.release_year ?? "—"}
                {!m.published && " · draft"}
              </p>
            </div>
            {have.has(m.id) ? (
              <span className="text-xs font-semibold text-green-400">Эрхтэй</span>
            ) : (
              <button
                disabled={busy}
                onClick={() => onGrant(m)}
                className="rounded-lg bg-theme-primary px-3 py-1.5 text-xs font-bold text-black active:scale-95 disabled:opacity-50"
              >
                Олгох
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function UserCard({ u, meId, granted }: { u: UserRow; meId: string; granted: GrantedMovie[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [days, setDays] = useState("");
  const [pickMovie, setPickMovie] = useState(false);
  const isMe = u.id === meId;
  const active = !!u.premium_until && new Date(u.premium_until) > new Date();

  async function act(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: u.id, ...body }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Алдаа гарлаа");
      toast.success(ok);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Алдаа гарлаа");
    } finally {
      setBusy(false);
    }
  }

  const chip = "rounded-lg border border-gray-700 bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white active:scale-95 disabled:opacity-50";

  return (
    <div className="rounded-2xl border border-gray-800 bg-gray-900/50 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-white">
            {displayIdentity(u.email)} {isMe && <span className="text-xs text-gray-400">(та)</span>}
          </p>
          <p className="text-xs text-gray-500 break-all">{u.id}</p>
          <p className="text-xs text-gray-400">Бүртгүүлсэн: {formatDate(u.created_at)}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {u.role === "admin" && <span className="rounded-full bg-yellow-400/15 px-2 py-0.5 text-[11px] font-bold text-yellow-300">ADMIN</span>}
          {active ? (
            <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-[11px] font-semibold text-green-400">
              Premium · {daysLeft(u.premium_until!)} хоног
            </span>
          ) : (
            <span className="rounded-full bg-gray-700/60 px-2 py-0.5 text-[11px] text-gray-300">Premium эрхгүй</span>
          )}
        </div>
      </div>

      {u.premium_until && (
        <p className="text-xs text-gray-400">
          {active ? "Дуусах огноо" : "Дууссан"}: {formatDate(u.premium_until)}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {[30, 90, 365].map((d) => (
          <button key={d} disabled={busy} className={chip} onClick={() => act({ action: "grant_premium", days: d }, `+${d} хоног Premium олголоо`)}>
            +{d} хоног
          </button>
        ))}
        <input
          inputMode="numeric"
          value={days}
          onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))}
          placeholder="хоног"
          className="w-20 rounded-lg border border-gray-700 bg-gray-900 px-2 py-1.5 text-xs text-white"
        />
        <button
          disabled={busy || !days}
          className={chip}
          onClick={() => act({ action: "grant_premium", days: Number(days) }, `+${days} хоног Premium олголоо`).then(() => setDays(""))}
        >
          Олгох
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-300">Кино ({granted.length}):</span>
          {granted.length === 0 && <span className="text-xs text-gray-500">олгоогүй</span>}
          {granted.map((g) => (
            <span key={g.movie_id} className="inline-flex items-center gap-1 rounded-full bg-gray-800 px-2.5 py-1 text-xs text-white">
              <span className="max-w-[160px] truncate">{g.title}</span>
              {g.paid ? (
                <span className="text-[10px] text-gray-400">төлсөн</span>
              ) : (
                <button
                  disabled={busy}
                  aria-label={`${g.title} эрхийг цуцлах`}
                  className="text-red-300 hover:text-red-200 disabled:opacity-50"
                  onClick={() => confirm(`"${g.title}" киноны эрхийг цуцлах уу?`) && act({ action: "revoke_movie", movieId: g.movie_id }, "Киноны эрх цуцаллаа")}
                >
                  ✕
                </button>
              )}
            </span>
          ))}
        </div>
        <button className={chip} onClick={() => setPickMovie((v) => !v)}>
          {pickMovie ? "Хаах" : "🎬 Кино олгох"}
        </button>
        {pickMovie && (
          <MovieGrant
            granted={granted}
            busy={busy}
            onGrant={(m) => act({ action: "grant_movie", movieId: m.id }, `"${m.title}" олголоо`)}
          />
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {active && (
          <button
            disabled={busy}
            className={`${chip} !border-red-500/40 text-red-300`}
            onClick={() => confirm("Premium эрхийг цуцлах уу?") && act({ action: "revoke_premium" }, "Premium цуцаллаа")}
          >
            Premium цуцлах
          </button>
        )}
        {u.role === "user" ? (
          <button
            disabled={busy}
            className={`${chip} !border-yellow-400/40 text-yellow-300`}
            onClick={() => confirm("Энэ хэрэглэгчийг ADMIN болгох уу? Бүх киног удирдах эрхтэй болно.") && act({ action: "set_role", role: "admin" }, "Admin болголоо")}
          >
            Admin болгох
          </button>
        ) : (
          !isMe && (
            <button
              disabled={busy}
              className={chip}
              onClick={() => confirm("Admin эрхийг хасах уу?") && act({ action: "set_role", role: "user" }, "Admin эрхийг хаслаа")}
            >
              Admin эрх хасах
            </button>
          )
        )}
      </div>
    </div>
  );
}

export default function UsersManager({
  users,
  meId,
  granted = {},
}: {
  users: UserRow[];
  meId: string;
  granted?: Record<string, GrantedMovie[]>;
}) {
  if (users.length === 0) return <p className="rounded-2xl border border-gray-800 bg-gray-900/40 p-8 text-center text-gray-400">Хэрэглэгч олдсонгүй.</p>;
  return (
    <div className="space-y-3">
      {users.map((u) => (
        <UserCard key={u.id} u={u} meId={meId} granted={granted[u.id] ?? []} />
      ))}
    </div>
  );
}
