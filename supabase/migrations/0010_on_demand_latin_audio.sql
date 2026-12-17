-- Shared Latin recordings are publicly playable; only the Edge service
-- writes manifests and clip indexes. No browser can reserve credits itself.
create table if not exists public.latin_audio_manifests (
  asset_id text primary key,
  groups jsonb not null check (jsonb_typeof(groups) = 'array'),
  engine text not null,
  created_at timestamptz not null default now()
);
alter table public.latin_audio_manifests enable row level security;
revoke all on public.latin_audio_manifests from public, anon, authenticated;
grant select on public.latin_audio_manifests to anon, authenticated;
grant select, insert, update on public.latin_audio_manifests to service_role;
create policy "Read cached Latin recordings" on public.latin_audio_manifests for select to anon, authenticated using (true);

create table if not exists public.latin_audio_clips (
  digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
  storage_path text not null,
  created_at timestamptz not null default now()
);
alter table public.latin_audio_clips enable row level security;
revoke all on public.latin_audio_clips from public, anon, authenticated;
grant select, insert, update on public.latin_audio_clips to service_role;

create table if not exists public.latin_audio_jobs (
  id uuid primary key default gen_random_uuid(),
  asset_id text not null,
  started_at timestamptz not null default now(),
  characters integer not null check (characters between 0 and 2000),
  status text not null default 'pending' check (status in ('pending','done','failed'))
);
alter table public.latin_audio_jobs enable row level security;
revoke all on public.latin_audio_jobs from public, anon, authenticated;
grant select, insert, update on public.latin_audio_jobs to service_role;
create index if not exists latin_audio_jobs_started_at_idx on public.latin_audio_jobs(started_at);

-- Serial reservations avoid duplicate spend across tabs/functions. They count
-- all attempted input, even failures, and expire if an invocation is lost.
create or replace function public.claim_latin_audio(p_asset_id text, p_characters integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  reservation uuid;
begin
  if p_characters is null or p_characters not between 0 and 2000 then
    return jsonb_build_object('status','invalid');
  end if;
  perform pg_catalog.pg_advisory_xact_lock(183617254);
  if exists (select 1 from public.latin_audio_jobs where status = 'pending' and started_at > now() - interval '8 minutes') then
    return jsonb_build_object('status','pending');
  end if;
  if (select coalesce(sum(characters),0) from public.latin_audio_jobs where started_at > now() - interval '24 hours') + p_characters > 8000 then
    return jsonb_build_object('status','limit');
  end if;
  insert into public.latin_audio_jobs(asset_id,characters)
  values (p_asset_id,p_characters) returning id into reservation;
  return jsonb_build_object('status','claimed','id',reservation);
end;
$$;
revoke all on function public.claim_latin_audio(text,integer) from public, anon, authenticated;
grant execute on function public.claim_latin_audio(text,integer) to service_role;
