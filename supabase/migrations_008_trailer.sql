-- Киноны trailer (YouTube/Vimeo холбоос, шууд .mp4/.m3u8 линк эсвэл R2 руу upload хийсэн файл).
-- Supabase → SQL Editor дээр ажиллуул. Deploy хийхээс ӨМНӨ. Аюулгүй дахин ажиллуулж болно.
alter table public.movies add column if not exists trailer_url text;
