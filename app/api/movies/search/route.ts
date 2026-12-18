import { NextRequest, NextResponse } from "next/server";
import { searchLocalMovies } from "@/lib/movies";
import { getClientIp, rateLimit } from "@/lib/rateLimit";

// Нийтийн хайлт: манай өөрийн (Supabase) кинонуудаас нэрээр хайна
export async function GET(req: NextRequest) {
  const rl = await rateLimit(`msearch:${getClientIp(req)}`, 60, 60);
  if (!rl.allowed) return NextResponse.json({ error: "Хэт олон хүсэлт" }, { status: 429 });
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const results = await searchLocalMovies(q);
  return NextResponse.json({ results }, { headers: { "Cache-Control": "no-store" } });
}
