import AuthForm from "@/components/auth/AuthForm";

export const metadata = { title: "Нэвтрэх | Kino Mangas", robots: { index: false } };

// Зөвхөн сайтын дотоод зам руу чиглүүлнэ (open redirect-ээс сэргийлнэ)
const safeNext = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/");

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; mode?: string }> }) {
  const { next, mode } = await searchParams;
  return (
    <div className="app-bg-enhanced min-h-screen pt-24 pb-12 flex items-start sm:items-center justify-center px-4">
      <AuthForm next={safeNext(next)} initialMode={mode === "up" ? "up" : "in"} />
    </div>
  );
}
