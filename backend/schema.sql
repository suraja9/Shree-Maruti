-- Shree Maruti database for Supabase.
-- Run once: Supabase Dashboard > SQL Editor > New query > paste this whole file > Run.
-- The first account added under Authentication > Users becomes the owner; every later one is staff
-- and starts switched off: the owner sets its active to true in Table Editor > profiles.
-- Tested by frontend/tests/database.test.mjs.

-- People who can sign in ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  role text not null default 'staff' check (role in ('owner', 'staff')),
  active boolean not null default true, -- false: the person can no longer see or change anything
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  first_account boolean := not exists (select 1 from public.profiles where role = 'owner');
begin
  -- Later accounts start switched off until the owner switches them on, so an account a
  -- stranger makes (if public sign-up was left on) sees nothing.
  insert into public.profiles (id, name, role, active)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
    case when first_account then 'owner' else 'staff' end,
    first_account
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- The signed-in person's role ('owner' or 'staff'), or null when they have no active profile.
create function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and active
$$;

-- Business settings: one row ---------------------------------------------------------------

create table public.settings (
  id int primary key default 1 check (id = 1),
  company jsonb not null,
  bank jsonb not null,
  invoice jsonb not null, -- prefix, nextSequence, paddingLength, tax defaults
  updated_at timestamptz not null default now()
);

-- Same starting values as frontend/src/constants/branding.js.
insert into public.settings (company, bank, invoice) values (
  '{"businessName": "SHREE MARUTI", "channelPartner": "SHREE MARUTI INTEGRATED LOGISTICS LIMITED",
    "address": "Below Bank of India, MM Market, Beltola Tiniali, Guwahati, Assam - 781028",
    "gstin": "18BDNPK9885Q1Z4", "pan": "BDNPK9885Q", "stateCode": "18", "stateName": "Assam",
    "phone": "+91 98640 00000", "email": "billing@shreemaruti.example"}',
  '{"accountName": "Shree Maruti", "bankName": "HDFC BANK", "branch": "BELTOLA",
    "accountNumber": "502000XXXXXX2930", "ifsc": "HDFC0002930"}',
  '{"prefix": "CR/BEL/", "nextSequence": 48, "paddingLength": 4, "defaultHsnSac": "996812",
    "defaultTaxMode": "CGST_SGST", "defaultCgstRate": 9, "defaultSgstRate": 9, "defaultIgstRate": 18,
    "termsNote": "Subject to Guwahati Jurisdiction. E. & O.E."}'
);

create function public.settings_rules() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Fields left out of a save keep their value (the app sends nextSequence only when it changed).
  new.company := old.company || new.company;
  new.bank := old.bank || new.bank;
  new.invoice := old.invoice || new.invoice;
  if coalesce(new.invoice ->> 'nextSequence', '') !~ '^[1-9][0-9]{0,8}$' then
    raise exception 'Next Sequence # must be a whole number of 1 or more.';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger settings_rules before update on public.settings
  for each row execute function public.settings_rules();

-- Customers -------------------------------------------------------------------------------

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (btrim(company_name) <> ''),
  billing_address text not null default '',
  gstin text not null default '',
  place_of_supply text not null default '',
  state_code text not null default '',
  contact_person text not null default '',
  phone text not null default '',
  email text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger customers_touch before update on public.customers
  for each row execute function public.touch_updated_at();

-- Invoices --------------------------------------------------------------------------------

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null default '', -- '' for drafts; given when finalized
  invoice_date date not null,
  status text not null default 'DRAFT' check (status in ('DRAFT', 'FINALIZED', 'SENT', 'CANCELLED')),
  customer_id uuid references public.customers (id),
  customer_name text not null check (btrim(customer_name) <> ''),
  customer_gstin text not null default '',
  customer_address text not null default '',
  place_of_supply text not null default '',
  hsn_sac text not null default '',
  tax_mode text not null default 'CGST_SGST' check (tax_mode in ('CGST_SGST', 'IGST')),
  cgst_rate numeric(5, 2) not null default 0 check (cgst_rate between 0 and 100),
  sgst_rate numeric(5, 2) not null default 0 check (sgst_rate between 0 and 100),
  igst_rate numeric(5, 2) not null default 0 check (igst_rate between 0 and 100),
  shipments jsonb not null default '[]',
  -- Worked out by the database from the shipments and rates; whatever the app sends is replaced.
  taxable_paise bigint not null default 0,
  cgst_paise bigint not null default 0,
  sgst_paise bigint not null default 0,
  igst_paise bigint not null default 0,
  total_tax_paise bigint not null default 0,
  grand_total_paise bigint not null default 0,
  paid_at timestamptz, -- null until marked paid
  created_by uuid default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index invoices_number_unique on public.invoices (invoice_number) where invoice_number <> '';

-- Takes the next unused invoice number. Only invoice_rules calls it: the settings row lock makes
-- two phones finalizing at once wait for each other, so a number is never given twice, and a
-- failed save rolls the counter back with it, so no number goes missing.
create function public.take_invoice_number() returns text
language plpgsql security definer set search_path = '' as $$
declare
  cfg jsonb;
  seq bigint;
  num text;
begin
  select invoice into cfg from public.settings where id = 1 for update;
  seq := greatest(1, coalesce((cfg ->> 'nextSequence')::bigint, 1));
  loop
    num := coalesce(cfg ->> 'prefix', '')
      || lpad(seq::text, greatest(coalesce((cfg ->> 'paddingLength')::int, 4), length(seq::text)), '0');
    -- Skips numbers already used, e.g. after Next Sequence # was set back in Settings.
    exit when not exists (select 1 from public.invoices where invoice_number = num);
    seq := seq + 1;
  end loop;
  update public.settings set invoice = jsonb_set(invoice, '{nextSequence}', to_jsonb(seq + 1)) where id = 1;
  return num;
end $$;

revoke execute on function public.take_invoice_number() from public, anon, authenticated;

-- The invoice rules, the same as the app's on-phone mode (frontend/src/services/invoice):
-- a finalized invoice is never edited, only sent, cancelled (owner only) or marked paid.
create function public.invoice_rules() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me text := public.my_role();
  next_status text;
  next_paid timestamptz;
  taxable bigint;
begin
  -- No signed-in user means the owner working in the Supabase dashboard.
  if me is null and auth.uid() is not null then
    raise exception 'Sign in again: this account is not active.';
  end if;

  if tg_op = 'INSERT' then
    if new.status not in ('DRAFT', 'FINALIZED') then
      raise exception 'A new invoice must be a draft or finalized.';
    end if;
    new.paid_at := null;
    new.created_by := auth.uid();
    new.created_at := now();
  elsif old.status <> 'DRAFT' then
    -- Only the status and the payment of an issued invoice can change; everything else stays.
    next_status := new.status;
    next_paid := new.paid_at;
    new := old;
    new.status := next_status;
    new.paid_at := next_paid;
    if new.status <> old.status and (old.status, new.status) not in
        (('FINALIZED', 'SENT'), ('FINALIZED', 'CANCELLED'), ('SENT', 'CANCELLED')) then
      raise exception 'A % invoice cannot be changed to %.', old.status, new.status;
    end if;
    if new.status = 'CANCELLED' and old.status <> 'CANCELLED' and me <> 'owner' then
      raise exception 'Only the owner can cancel an invoice.';
    end if;
  else
    if new.status not in ('DRAFT', 'FINALIZED') then
      raise exception 'A DRAFT invoice cannot be changed to %.', new.status;
    end if;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;

  if tg_op = 'INSERT' or old.status = 'DRAFT' then
    if tg_op = 'UPDATE' and new.paid_at is not null then
      raise exception 'Only finalized or sent invoices can be marked as paid.';
    end if;
    new.invoice_number := '';
    if jsonb_typeof(new.shipments) is distinct from 'array' or jsonb_array_length(new.shipments) = 0 then
      raise exception 'An invoice needs at least one shipment.';
    end if;
    if exists (
      select 1 from jsonb_array_elements(new.shipments) s
      where coalesce(s ->> 'amount', '') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$'
    ) then
      raise exception 'Every shipment needs an amount like 1250.00.';
    end if;
    -- Same integer-paise math as frontend/src/utils/money.js calculateInvoiceTotals.
    select coalesce(sum(round((s ->> 'amount')::numeric * 100)), 0)::bigint into taxable
      from jsonb_array_elements(new.shipments) s;
    new.taxable_paise := taxable;
    new.cgst_paise := case when new.tax_mode = 'CGST_SGST' then round(taxable * round(new.cgst_rate * 100) / 10000.0) else 0 end;
    new.sgst_paise := case when new.tax_mode = 'CGST_SGST' then round(taxable * round(new.sgst_rate * 100) / 10000.0) else 0 end;
    new.igst_paise := case when new.tax_mode = 'IGST' then round(taxable * round(new.igst_rate * 100) / 10000.0) else 0 end;
    new.total_tax_paise := new.cgst_paise + new.sgst_paise + new.igst_paise;
    new.grand_total_paise := taxable + new.total_tax_paise;
    if new.status = 'FINALIZED' then
      new.invoice_number := public.take_invoice_number();
    end if;
  elsif new.paid_at is not null and old.paid_at is not null then
    new.paid_at := old.paid_at; -- once paid, the date can be cleared but never rewritten
  elsif new.paid_at is not null and old.paid_at is null then
    if new.status not in ('FINALIZED', 'SENT') then
      raise exception 'Only finalized or sent invoices can be marked as paid.';
    end if;
    new.paid_at := now();
  end if;

  new.updated_at := now();
  return new;
end $$;

create trigger invoice_rules before insert or update on public.invoices
  for each row execute function public.invoice_rules();

-- Who did what ----------------------------------------------------------------------------

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  table_name text not null,
  row_id text not null,
  action text not null, -- INSERT, UPDATE or DELETE
  old_row jsonb,
  new_row jsonb
);

create function public.log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into public.audit_log (user_id, table_name, row_id, action, old_row)
      values (auth.uid(), tg_table_name, old.id::text, tg_op, to_jsonb(old));
  else
    insert into public.audit_log (user_id, table_name, row_id, action, old_row, new_row)
      values (auth.uid(), tg_table_name, new.id::text, tg_op,
              case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  end if;
  return null;
end $$;

create trigger log_invoices after insert or update or delete on public.invoices
  for each row execute function public.log_change();
create trigger log_customers after insert or update or delete on public.customers
  for each row execute function public.log_change();
create trigger log_settings after update on public.settings
  for each row execute function public.log_change();

-- Who may read and change what ------------------------------------------------------------
-- Signed-out visitors (anon) get nothing. Active staff and the owner share customers and
-- invoices; only the owner changes settings, cancels invoices and reads the change log.

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;
alter table public.audit_log enable row level security;

-- Supabase grants every table to both roles by default; take that back, then grant only what is used.
revoke all on public.profiles, public.settings, public.customers, public.invoices, public.audit_log from anon, authenticated;
grant select on public.profiles, public.audit_log to authenticated;
grant select, update on public.settings to authenticated;
grant select, insert, update on public.customers to authenticated;
grant select, insert, update, delete on public.invoices to authenticated;

create policy "team reads profiles" on public.profiles for select to authenticated
  using ((select public.my_role()) is not null);

create policy "team reads settings" on public.settings for select to authenticated
  using ((select public.my_role()) is not null);
create policy "owner changes settings" on public.settings for update to authenticated
  using ((select public.my_role()) = 'owner') with check ((select public.my_role()) = 'owner');

create policy "team reads customers" on public.customers for select to authenticated
  using ((select public.my_role()) is not null);
create policy "team adds customers" on public.customers for insert to authenticated
  with check ((select public.my_role()) is not null);
create policy "team edits customers" on public.customers for update to authenticated
  using ((select public.my_role()) is not null) with check ((select public.my_role()) is not null);

create policy "team reads invoices" on public.invoices for select to authenticated
  using ((select public.my_role()) is not null);
create policy "team adds invoices" on public.invoices for insert to authenticated
  with check ((select public.my_role()) is not null);
create policy "team edits invoices" on public.invoices for update to authenticated
  using ((select public.my_role()) is not null) with check ((select public.my_role()) is not null);
create policy "team deletes drafts" on public.invoices for delete to authenticated
  using ((select public.my_role()) is not null and status = 'DRAFT');

create policy "owner reads the change log" on public.audit_log for select to authenticated
  using ((select public.my_role()) = 'owner');
