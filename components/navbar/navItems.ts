import { Home, Film } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/", label: "Нүүр", icon: Home },
  { href: "/films", label: "Бүх кино", icon: Film },
] as const;

export const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
