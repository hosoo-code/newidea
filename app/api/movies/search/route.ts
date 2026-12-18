import { NextRequest, NextResponse } from "next/server";
import { getLocalMovies, searchLocalMovies } from "@/lib/movies";
import { getClientIp, rateLimit } from "@/lib/rateLimit";

// Нийтийн хайлт: манай өөрийн (Supabase) кинонуудаас нэрээр хайна
export async function GET(req: NextRequest) {
  const rl = await rateLimit(`msearch:${getClientIp(req)}`, 60, 60);
  if (!rl.allowed) return NextResponse.json({ error: "Хэт олон хүсэлт" }, { status: 429 });
  const q = req.nextUrl.searchParams.get("q") ?? "";
  // Хайлтын текст хоосон үед манай сүүлд нэмсэн кинонуудыг буцаана
  const results = q.trim().length < 2 ? await getLocalMovies(24) : await searchLocalMovies(q);
  return NextResponse.json({ results }, { headers: { "Cache-Control": "no-store" } });
}
