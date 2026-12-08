-- Apply as owner of the isolated Apollo database, never to the CRM.
-- Grant the existing Apollo runtime role SELECT and INSERT on this table only.
create table if not exists apollo.spanish_revisions (
  revision integer primary key check (revision > 0),
  destination text not null check (length(destination) <= 2048),
  actor_label text not null check (length(actor_label) between 1 and 40),
  changed_at timestamptz not null default now()
);
