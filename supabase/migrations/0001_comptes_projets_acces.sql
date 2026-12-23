-- PréviGlace : comptes clients, projets et droits d'accès.
-- À exécuter une fois dans Supabase (SQL Editor), ou via `supabase db push`.

-- Profil client (prénom, nom), créé automatiquement à l'inscription.
create table if not exists public.profils (
  user_id uuid primary key references auth.users (id) on delete cascade,
  prenom text not null default '',
  nom text not null default '',
  created_at timestamptz not null default now()
);

-- Un projet par client en V1 (plusieurs scénarios dans le même projet).
create table if not exists public.projets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nom text not null default 'Mon projet',
  donnees jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projets_user_id_idx on public.projets (user_id);

-- Droit d'accès payé (forfait unique, durée limitée). Écrit uniquement par le serveur (webhook Stripe).
create table if not exists public.acces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  statut text not null check (statut in ('actif', 'rembourse', 'suspendu')),
  mode_paiement text not null check (mode_paiement in ('1x', '3x', 'offert')),
  paye_le timestamptz not null,
  expire_le timestamptz not null,
  montant_ttc_centimes integer,
  stripe_checkout_session text unique,
  stripe_customer text,
  stripe_subscription text,
  renonciation_retractation_le timestamptz,
  updated_at timestamptz not null default now()
);

-- Sécurité : chaque client ne voit et ne modifie que ses données.
alter table public.profils enable row level security;
alter table public.projets enable row level security;
alter table public.acces enable row level security;

create policy "profil : lecture par son titulaire" on public.profils
  for select using ((select auth.uid()) = user_id);
create policy "profil : modification par son titulaire" on public.profils
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "projet : lecture par son titulaire" on public.projets
  for select using ((select auth.uid()) = user_id);
create policy "projet : création par son titulaire" on public.projets
  for insert with check ((select auth.uid()) = user_id);
create policy "projet : modification par son titulaire" on public.projets
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Le client peut lire son accès, jamais l'écrire.
create policy "accès : lecture par son titulaire" on public.acces
  for select using ((select auth.uid()) = user_id);

-- Mise à jour automatique de updated_at.
create or replace function public.maj_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists projets_updated_at on public.projets;
create trigger projets_updated_at before update on public.projets
  for each row execute function public.maj_updated_at();

-- Création du profil à l'inscription, à partir des métadonnées envoyées par le formulaire.
create or replace function public.creer_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (user_id, prenom, nom)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'prenom', ''),
    coalesce(new.raw_user_meta_data ->> 'nom', '')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists auth_creer_profil on auth.users;
create trigger auth_creer_profil after insert on auth.users
  for each row execute function public.creer_profil();
