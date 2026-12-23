-- Олон ангит кино. Supabase → SQL Editor дээр ажиллуулна (deploy-оос ӨМНӨ). Дахин ажиллуулж болно.
alter table public.movies add column if not exists episodes jsonb not null default '[]'::jsonb;
