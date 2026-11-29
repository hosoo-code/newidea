"use client";
import Link from "next/link";
import { useMe } from "@/lib/useMe";

// Нэвтрээгүй хэрэглэгчид нүүр хуудсан дээр бүртгүүлэх/нэвтрэх урилга харуулна (нэвтэрсэн бол огт гарахгүй)
export default function GuestBanner() {
  const { ready, loggedIn } = useMe();
  if (!ready || loggedIn) return null;
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-theme-primary/30 bg-theme-primary/10 p-4 text-center sm:flex-row sm:justify-between sm:text-left">
      <div>
        <p className="font-semibold text-white">Бүртгүүлээд бүх киног үзээрэй</p>
        <p className="text-sm text-gray-300">Утасны дугаар болон 4 оронтой PIN кодоор хэдхэн секундэд бүртгүүлнэ.</p>
      </div>
      <div className="flex w-full shrink-0 gap-2 sm:w-auto">
        <Link
          href="/login?mode=up"
          className="flex-1 rounded-xl bg-theme-primary px-5 py-2.5 text-center text-sm font-bold text-black transition-transform active:scale-95 sm:flex-none"
        >
          Бүртгүүлэх
        </Link>
        <Link
          href="/login"
          className="flex-1 rounded-xl border border-gray-600 px-5 py-2.5 text-center text-sm font-semibold text-white transition-transform active:scale-95 sm:flex-none"
        >
          Нэвтрэх
        </Link>
      </div>
    </div>
  );
}
