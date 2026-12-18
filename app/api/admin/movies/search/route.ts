import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { adminSearchMovies } from "@/lib/movies";

// Admin: хэрэглэгчид олгох киног нэрээр хайх
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const results = await adminSearchMovies(req.nextUrl.searchParams.get("q") ?? "");
    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Алдаа гарлаа" }, { status: 500 });
  }
}
