create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text,
  created_at timestamptz not null default now()
);

create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade on update cascade,
  balance numeric(12, 3) not null default 0 check (balance >= 0)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.users(id) on delete restrict on update cascade,
  receiver_id uuid not null references public.users(id) on delete restrict on update cascade,
  amount numeric(12, 3) not null check (amount > 0),
  note text,
  label text,
  source text not null default 'manual' check (source in ('manual', 'qr', 'bulk', 'topup_demo')),
  status text not null default 'completed' check (status in ('completed')),
  bulk_batch_id uuid,
  bulk_recipient_count integer,
  created_at timestamptz not null default now()
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade on update cascade,
  phone text not null,
  name text not null,
  last_name text,
  company text,
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  unique (owner_id, phone)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade on update cascade,
  transaction_id uuid references public.transactions(id) on delete cascade on update cascade,
  bulk_batch_id uuid,
  title text not null,
  body text not null,
  kind text not null check (kind in ('money_received', 'money_sent', 'bulk_sent')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.users add column if not exists is_system boolean not null default false;
alter table public.transactions add column if not exists note text;
alter table public.transactions add column if not exists label text;
alter table public.transactions add column if not exists source text not null default 'manual';
alter table public.transactions add column if not exists status text not null default 'completed';
alter table public.transactions add column if not exists bulk_batch_id uuid;
alter table public.transactions add column if not exists bulk_recipient_count integer;
alter table public.contacts add column if not exists last_name text;
alter table public.contacts add column if not exists company text;
alter table public.contacts add column if not exists favorite boolean not null default false;
alter table public.notifications add column if not exists transaction_id uuid;
alter table public.notifications add column if not exists bulk_batch_id uuid;
alter table public.notifications add column if not exists title text;
alter table public.notifications add column if not exists body text;
alter table public.notifications add column if not exists kind text;
alter table public.notifications add column if not exists is_read boolean not null default false;
alter table public.notifications add column if not exists created_at timestamptz not null default now();

alter table public.transactions
  drop constraint if exists transactions_source_check;

alter table public.transactions
  add constraint transactions_source_check
  check (source in ('manual', 'qr', 'bulk', 'topup_demo', 'admin_adjustment'));

alter table public.transactions
  drop constraint if exists transactions_status_check;

alter table public.transactions
  add constraint transactions_status_check
  check (status in ('completed'));

create index if not exists idx_users_phone on public.users (phone);
create index if not exists idx_wallets_user_id on public.wallets (user_id);
create index if not exists idx_transactions_sender_created_at
  on public.transactions (sender_id, created_at desc);
create index if not exists idx_transactions_receiver_created_at
  on public.transactions (receiver_id, created_at desc);
create index if not exists idx_transactions_bulk_batch_id
  on public.transactions (bulk_batch_id)
  where bulk_batch_id is not null;
create index if not exists idx_transactions_source_created_at
  on public.transactions (source, created_at desc);
create index if not exists idx_contacts_owner_favorite_name
  on public.contacts (owner_id, favorite desc, name asc, created_at desc);
create index if not exists idx_contacts_owner_phone
  on public.contacts (owner_id, phone);
create index if not exists idx_notifications_user_created_at
  on public.notifications (user_id, created_at desc);
create index if not exists idx_notifications_user_is_read_created_at
  on public.notifications (user_id, is_read, created_at desc);
create index if not exists idx_notifications_bulk_batch_id
  on public.notifications (bulk_batch_id)
  where bulk_batch_id is not null;
create index if not exists idx_admin_users_email
  on public.admin_users (email);

alter table public.users enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.contacts enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_users enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'wallets'
  ) then
    alter publication supabase_realtime add table public.wallets;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'transactions'
  ) then
    alter publication supabase_realtime add table public.transactions;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end
$$;

create or replace function public.normalize_phone(input text)
returns text
language sql
immutable
as $$
  select
    case
      when input is null then null
      else regexp_replace(trim(input), '[^0-9+]', '', 'g')
    end
$$;

create or replace function public.admin_system_user_id()
returns uuid
language sql
immutable
as $$
  select '00000000-0000-0000-0000-000000000001'::uuid
$$;

create or replace function public.ensure_admin_system_user()
returns public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_system_record public.users;
begin
  insert into public.users (id, phone, name, is_system)
  values (
    public.admin_system_user_id(),
    '__ADMIN_SYSTEM__',
    'Admin System',
    true
  )
  on conflict (id)
  do update set
    phone = excluded.phone,
    name = excluded.name,
    is_system = true
  returning * into admin_system_record;

  insert into public.wallets (user_id, balance)
  values (admin_system_record.id, 0)
  on conflict (user_id) do nothing;

  return admin_system_record;
end;
$$;

create or replace function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.users where id = auth.uid() limit 1
$$;

create or replace function public.is_current_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1
    from public.admin_users
    where user_id = auth.uid()
  )
$$;

create or replace function public.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  admin_user_id uuid := auth.uid();
begin
  if admin_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_current_admin() then
    raise exception 'Admin access required';
  end if;

  return admin_user_id;
end;
$$;

create or replace function public.bootstrap_current_user(profile_phone text default null)
returns public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  auth_user_id uuid := auth.uid();
  normalized_phone text := public.normalize_phone(coalesce(profile_phone, auth.jwt() ->> 'phone'));
  existing_user public.users;
  final_user public.users;
begin
  if auth_user_id is null then
    raise exception 'Authentication required';
  end if;

  if normalized_phone is null or normalized_phone = '' then
    raise exception 'Phone number is required';
  end if;

  if normalized_phone !~ '^\+216\d{8}$' then
    raise exception 'Use a valid Tunisian phone number';
  end if;

  select *
  into existing_user
  from public.users
  where phone = normalized_phone
  limit 1;

  if existing_user.id is null then
    insert into public.users (id, phone)
    values (auth_user_id, normalized_phone)
    returning * into final_user;
  elsif existing_user.id = auth_user_id then
    final_user := existing_user;
  else
    update public.users
    set id = auth_user_id
    where id = existing_user.id
    returning * into final_user;
  end if;

  insert into public.wallets (user_id, balance)
  values (final_user.id, 0)
  on conflict (user_id) do nothing;

  return final_user;
end;
$$;

create or replace function public.get_wallet_snapshot()
returns table (
  balance numeric
)
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := public.current_app_user_id();
begin
  if app_user_id is null then
    raise exception 'Wallet not initialized';
  end if;

  return query
  select w.balance
  from public.wallets w
  where w.user_id = app_user_id
  limit 1;
end;
$$;

create or replace function public.add_demo_funds(amount_to_add numeric default 100)
returns public.wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := public.current_app_user_id();
  updated_wallet public.wallets;
  created_transaction public.transactions;
begin
  if app_user_id is null then
    raise exception 'Wallet not initialized';
  end if;

  if amount_to_add <= 0 then
    raise exception 'Amount must be greater than zero';
  end if;

  if amount_to_add <> round(amount_to_add, 2) then
    raise exception 'Amount must use at most two decimal places';
  end if;

  update public.wallets
  set balance = balance + amount_to_add
  where user_id = app_user_id
  returning * into updated_wallet;

  insert into public.transactions (
    sender_id,
    receiver_id,
    amount,
    label,
    source,
    status
  )
  values (
    app_user_id,
    app_user_id,
    amount_to_add,
    'Wallet top-up',
    'topup_demo',
    'completed'
  )
  returning * into created_transaction;

  insert into public.notifications (user_id, transaction_id, title, body, kind)
  values (
    app_user_id,
    created_transaction.id,
    'Wallet topped up',
    format('Your simulated wallet was credited with %s TND.', trim(to_char(amount_to_add, 'FM999999999.00'))),
    'money_received'
  );

  return updated_wallet;
end;
$$;

drop function if exists public.send_money(text, numeric);
drop function if exists public.send_money(text, numeric, text);
drop function if exists public.send_money(text, numeric, text, text, text);

create or replace function public.send_money(
  recipient_phone text,
  transfer_amount numeric,
  transfer_note text default null,
  transfer_label text default null,
  transfer_source text default 'manual'
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := public.current_app_user_id();
  normalized_recipient_phone text := public.normalize_phone(recipient_phone);
  cleaned_note text := nullif(trim(transfer_note), '');
  cleaned_label text := nullif(trim(transfer_label), '');
  cleaned_source text := lower(coalesce(nullif(trim(transfer_source), ''), 'manual'));
  sender_user public.users;
  sender_wallet public.wallets;
  recipient_user public.users;
  recipient_wallet public.wallets;
  created_transaction public.transactions;
begin
  if app_user_id is null then
    raise exception 'Wallet not initialized';
  end if;

  if transfer_amount is null or transfer_amount <= 0 then
    raise exception 'Amount must be greater than zero';
  end if;

  if transfer_amount <> round(transfer_amount, 2) then
    raise exception 'Amount must use at most two decimal places';
  end if;

  if normalized_recipient_phone is null or normalized_recipient_phone = '' then
    raise exception 'Recipient phone is required';
  end if;

  if normalized_recipient_phone !~ '^\+216\d{8}$' then
    raise exception 'Use a valid Tunisian phone number';
  end if;

  if cleaned_note is not null and char_length(cleaned_note) > 80 then
    raise exception 'Transfer note must stay under 80 characters';
  end if;

  if cleaned_label is not null and char_length(cleaned_label) > 60 then
    raise exception 'Transfer label must stay under 60 characters';
  end if;

  if cleaned_source not in ('manual', 'qr', 'bulk') then
    raise exception 'Transfer source is invalid';
  end if;

  select *
  into sender_user
  from public.users
  where id = app_user_id
  limit 1;

  if exists (
    select 1
    from public.users
    where id = app_user_id and phone = normalized_recipient_phone
  ) then
    raise exception 'You cannot send money to your own phone number';
  end if;

  select *
  into sender_wallet
  from public.wallets
  where user_id = app_user_id
  for update;

  if sender_wallet.id is null then
    raise exception 'Sender wallet not found';
  end if;

  if sender_wallet.balance < transfer_amount then
    raise exception 'Insufficient balance';
  end if;

  select *
  into recipient_user
  from public.users
  where phone = normalized_recipient_phone
  limit 1
  for update;

  if recipient_user.id is null then
    insert into public.users (phone)
    values (normalized_recipient_phone)
    returning * into recipient_user;
  end if;

  insert into public.wallets (user_id, balance)
  values (recipient_user.id, 0)
  on conflict (user_id) do nothing;

  select *
  into recipient_wallet
  from public.wallets
  where user_id = recipient_user.id
  for update;

  update public.wallets
  set balance = balance - transfer_amount
  where id = sender_wallet.id;

  update public.wallets
  set balance = balance + transfer_amount
  where id = recipient_wallet.id;

  insert into public.transactions (sender_id, receiver_id, amount, note, label, source, status)
  values (app_user_id, recipient_user.id, transfer_amount, cleaned_note, cleaned_label, cleaned_source, 'completed')
  returning * into created_transaction;

  insert into public.notifications (user_id, transaction_id, title, body, kind)
  values (
    recipient_user.id,
    created_transaction.id,
    'Money received',
    format('You received %s TND from %s.', trim(to_char(transfer_amount, 'FM999999999.00')), coalesce(sender_user.phone, 'another wallet')),
    'money_received'
  );

  insert into public.notifications (user_id, transaction_id, title, body, kind)
  values (
    app_user_id,
    created_transaction.id,
    'Money sent',
    format('You sent %s TND to %s.', trim(to_char(transfer_amount, 'FM999999999.00')), normalized_recipient_phone),
    'money_sent'
  );

  return created_transaction;
end;
$$;

drop function if exists public.get_my_activity();

create or replace function public.get_my_activity()
returns table (
  id uuid,
  amount numeric,
  direction text,
  other_phone text,
  other_name text,
  note text,
  label text,
  source text,
  status text,
  bulk_batch_id uuid,
  bulk_recipient_count integer,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := public.current_app_user_id();
begin
  if app_user_id is null then
    raise exception 'Wallet not initialized';
  end if;

  return query
  select
    t.id,
    t.amount,
    case
      when t.receiver_id = app_user_id then 'received'
      else 'sent'
    end as direction,
    case
      when t.source = 'admin_adjustment' then 'Admin dashboard'
      when t.receiver_id = app_user_id then sender.phone
      else receiver.phone
    end as other_phone,
    case
      when t.source = 'admin_adjustment' then 'Admin'
      else coalesce(
        concat_ws(' ', saved_contact.name, saved_contact.last_name),
        case
          when t.receiver_id = app_user_id then sender.name
          else receiver.name
        end
      )
    end as other_name,
    t.note,
    t.label,
    t.source,
    t.status,
    t.bulk_batch_id,
    t.bulk_recipient_count,
    t.created_at
  from public.transactions t
  join public.users sender on sender.id = t.sender_id
  join public.users receiver on receiver.id = t.receiver_id
  left join public.contacts saved_contact
    on saved_contact.owner_id = app_user_id
    and saved_contact.phone = case
      when t.receiver_id = app_user_id then sender.phone
      else receiver.phone
    end
  where t.sender_id = app_user_id or t.receiver_id = app_user_id
  order by t.created_at desc;
end;
$$;

drop policy if exists "Users can read own profile" on public.users;
create policy "Users can read own profile"
on public.users
for select
to authenticated
using (id = auth.uid());

drop policy if exists "Users can update own profile" on public.users;
create policy "Users can update own profile"
on public.users
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "Users can view their wallet" on public.wallets;
create policy "Users can view their wallet"
on public.wallets
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can view their transactions" on public.transactions;
create policy "Users can view their transactions"
on public.transactions
for select
to authenticated
using (sender_id = auth.uid() or receiver_id = auth.uid());

grant execute on function public.bootstrap_current_user(text) to authenticated;
grant execute on function public.get_wallet_snapshot() to authenticated;
grant execute on function public.add_demo_funds(numeric) to authenticated;
grant execute on function public.send_money(text, numeric, text, text, text) to authenticated;
grant execute on function public.get_my_activity() to authenticated;
grant execute on function public.is_current_admin() to authenticated;

drop function if exists public.bulk_send_money(text[], numeric);
drop function if exists public.bulk_send_money(text[], numeric, text);
drop function if exists public.bulk_send_money(text[], numeric, text, text);

create or replace function public.bulk_send_money(
  recipient_phones text[],
  transfer_amount numeric,
  transfer_note text default null,
  transfer_label text default null
)
returns table (
  sent_count integer,
  total_amount numeric,
  batch_id uuid,
  first_transaction_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := public.current_app_user_id();
  cleaned_note text := nullif(trim(transfer_note), '');
  cleaned_label text := nullif(trim(transfer_label), '');
  created_batch_id uuid := gen_random_uuid();
  normalized_recipient_phones text[] := '{}'::text[];
  raw_phone text;
  normalized_phone text;
  phone_count integer := 0;
  unique_phone_count integer := 0;
  required_total numeric;
  created_transaction_id uuid;
  first_created_transaction_id uuid := null;
  sender_wallet public.wallets;
  recipient_user public.users;
  recipient_wallet public.wallets;
begin
  if app_user_id is null then
    raise exception 'Wallet not initialized';
  end if;

  if recipient_phones is null or array_length(recipient_phones, 1) is null then
    raise exception 'At least one recipient is required';
  end if;

  if transfer_amount is null or transfer_amount <= 0 then
    raise exception 'Amount must be greater than zero';
  end if;

  if transfer_amount <> round(transfer_amount, 2) then
    raise exception 'Amount must use at most two decimal places';
  end if;

  if cleaned_note is not null and char_length(cleaned_note) > 80 then
    raise exception 'Transfer note must stay under 80 characters';
  end if;

  if cleaned_label is not null and char_length(cleaned_label) > 60 then
    raise exception 'Transfer label must stay under 60 characters';
  end if;

  foreach raw_phone in array recipient_phones loop
    normalized_phone := public.normalize_phone(raw_phone);

    if normalized_phone is null or normalized_phone = '' then
      raise exception 'Recipient phone is required';
    end if;

    if normalized_phone !~ '^\+216\d{8}$' then
      raise exception 'Use a valid Tunisian phone number';
    end if;

    if exists (
      select 1
      from public.users
      where id = app_user_id and phone = normalized_phone
    ) then
      raise exception 'You cannot send money to your own phone number';
    end if;

    normalized_recipient_phones := array_append(normalized_recipient_phones, normalized_phone);
  end loop;

  phone_count := coalesce(array_length(normalized_recipient_phones, 1), 0);

  select count(distinct phone)
  into unique_phone_count
  from unnest(normalized_recipient_phones) as phone;

  if unique_phone_count <> phone_count then
    raise exception 'Each bulk-send recipient must be unique';
  end if;

  required_total := transfer_amount * phone_count;

  select *
  into sender_wallet
  from public.wallets
  where user_id = app_user_id
  for update;

  if sender_wallet.id is null then
    raise exception 'Sender wallet not found';
  end if;

  if sender_wallet.balance < required_total then
    raise exception 'Insufficient balance';
  end if;

  update public.wallets
  set balance = balance - required_total
  where id = sender_wallet.id;

  for normalized_phone in
    select phone
    from unnest(normalized_recipient_phones) as phone
    order by phone
  loop
    select *
    into recipient_user
    from public.users
    where phone = normalized_phone
    limit 1
    for update;

    if recipient_user.id is null then
      insert into public.users (phone)
      values (normalized_phone)
      returning * into recipient_user;
    end if;

    insert into public.wallets (user_id, balance)
    values (recipient_user.id, 0)
    on conflict (user_id) do nothing;

    select *
    into recipient_wallet
    from public.wallets
    where user_id = recipient_user.id
    for update;

    update public.wallets
    set balance = balance + transfer_amount
    where id = recipient_wallet.id;

    insert into public.transactions (
      sender_id,
      receiver_id,
      amount,
      note,
      label,
      source,
      status,
      bulk_batch_id,
      bulk_recipient_count
    )
    values (
      app_user_id,
      recipient_user.id,
      transfer_amount,
      cleaned_note,
      cleaned_label,
      'bulk',
      'completed',
      created_batch_id,
      phone_count
    )
    returning id into created_transaction_id;

    insert into public.notifications (user_id, transaction_id, bulk_batch_id, title, body, kind)
    values (
      recipient_user.id,
      created_transaction_id,
      created_batch_id,
      'Money received',
      format('You received %s TND in a bulk payment.', trim(to_char(transfer_amount, 'FM999999999.00'))),
      'money_received'
    );

    if first_created_transaction_id is null then
      first_created_transaction_id := created_transaction_id;
    end if;
  end loop;

  insert into public.notifications (user_id, transaction_id, bulk_batch_id, title, body, kind)
  values (
    app_user_id,
    first_created_transaction_id,
    created_batch_id,
    'Bulk send completed',
    format(
      'You sent %s TND to %s contacts.',
      trim(to_char(required_total, 'FM999999999.00')),
      phone_count
    ),
    'bulk_sent'
  );

  return query
  select phone_count, required_total, created_batch_id, first_created_transaction_id;
end;
$$;

grant execute on function public.bulk_send_money(text[], numeric, text, text) to authenticated;

create or replace function public.get_my_notifications()
returns table (
  id uuid,
  transaction_id uuid,
  bulk_batch_id uuid,
  title text,
  body text,
  kind text,
  is_read boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  return query
  select
    n.id,
    n.transaction_id,
    n.bulk_batch_id,
    n.title,
    n.body,
    n.kind,
    n.is_read,
    n.created_at
  from public.notifications n
  where n.user_id = app_user_id
  order by n.created_at desc;
end;
$$;

create or replace function public.mark_notification_read(notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.notifications
  set is_read = true
  where id = notification_id
    and user_id = app_user_id;
end;
$$;

create or replace function public.mark_all_notifications_read()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.notifications
  set is_read = true
  where user_id = app_user_id
    and is_read = false;
end;
$$;

create or replace function public.get_unread_notification_count()
returns table (
  unread_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  return query
  select count(*)
  from public.notifications
  where user_id = app_user_id
    and is_read = false;
end;
$$;

drop policy if exists "Users can view their notifications" on public.notifications;
create policy "Users can view their notifications"
on public.notifications
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can update their notifications" on public.notifications;
create policy "Users can update their notifications"
on public.notifications
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant execute on function public.get_my_notifications() to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
grant execute on function public.get_unread_notification_count() to authenticated;

create or replace function public.update_current_user_phone(new_phone text)
returns public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
  normalized_phone text := public.normalize_phone(new_phone);
  conflicting_user_id uuid;
  updated_user public.users;
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  if normalized_phone is null or normalized_phone = '' then
    raise exception 'Phone number is required';
  end if;

  if normalized_phone !~ '^\+216\d{8}$' then
    raise exception 'Use a valid Tunisian phone number';
  end if;

  select id
  into conflicting_user_id
  from public.users
  where phone = normalized_phone
    and id <> app_user_id
  limit 1;

  if conflicting_user_id is not null then
    raise exception 'This phone number is already used by another wallet';
  end if;

  update public.users
  set phone = normalized_phone
  where id = app_user_id
  returning * into updated_user;

  return updated_user;
end;
$$;

grant execute on function public.update_current_user_phone(text) to authenticated;

create or replace function public.update_current_user_name(new_name text)
returns public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
  cleaned_name text := nullif(trim(new_name), '');
  updated_user public.users;
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  if cleaned_name is null then
    raise exception 'Name is required';
  end if;

  if char_length(cleaned_name) < 2 or char_length(cleaned_name) > 40 then
    raise exception 'Name must be between 2 and 40 characters';
  end if;

  update public.users
  set name = cleaned_name
  where id = app_user_id
  returning * into updated_user;

  return updated_user;
end;
$$;

create or replace function public.update_current_user_profile(
  new_name text,
  new_phone text
)
returns public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
  cleaned_name text := nullif(trim(new_name), '');
  normalized_phone text := public.normalize_phone(new_phone);
  conflicting_user_id uuid;
  updated_user public.users;
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  if cleaned_name is null then
    raise exception 'Name is required';
  end if;

  if char_length(cleaned_name) < 2 or char_length(cleaned_name) > 40 then
    raise exception 'Name must be between 2 and 40 characters';
  end if;

  if normalized_phone is null or normalized_phone = '' then
    raise exception 'Phone number is required';
  end if;

  if normalized_phone !~ '^\+216\d{8}$' then
    raise exception 'Use a valid Tunisian phone number';
  end if;

  select id
  into conflicting_user_id
  from public.users
  where phone = normalized_phone
    and id <> app_user_id
  limit 1;

  if conflicting_user_id is not null then
    raise exception 'This phone number is already used by another wallet';
  end if;

  update public.users
  set
    name = cleaned_name,
    phone = normalized_phone
  where id = app_user_id
  returning * into updated_user;

  return updated_user;
end;
$$;

grant execute on function public.update_current_user_profile(text, text) to authenticated;

drop function if exists public.upsert_contact(text, text);
drop function if exists public.upsert_contact(text, text, text, text);
drop function if exists public.upsert_contact(text, text, text, text, boolean);

create or replace function public.upsert_contact(
  contact_name text,
  contact_phone text,
  contact_last_name text default null,
  contact_company text default null,
  contact_favorite boolean default false
)
returns public.contacts
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
  cleaned_name text := nullif(trim(contact_name), '');
  normalized_phone text := public.normalize_phone(contact_phone);
  cleaned_last_name text := nullif(trim(contact_last_name), '');
  cleaned_company text := nullif(trim(contact_company), '');
  final_favorite boolean := coalesce(contact_favorite, false);
  saved_contact public.contacts;
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  if normalized_phone is null or normalized_phone = '' then
    raise exception 'Contact phone is required';
  end if;

  if normalized_phone !~ '^\+216\d{8}$' then
    raise exception 'Use a valid Tunisian phone number';
  end if;

  if cleaned_name is null then
    raise exception 'Contact name is required';
  end if;

  if char_length(cleaned_name) < 2 or char_length(cleaned_name) > 40 then
    raise exception 'Contact name must be between 2 and 40 characters';
  end if;

  if cleaned_last_name is not null and char_length(cleaned_last_name) > 40 then
    raise exception 'Last name must stay under 40 characters';
  end if;

  if cleaned_company is not null and char_length(cleaned_company) > 60 then
    raise exception 'Company must stay under 60 characters';
  end if;

  if exists (
    select 1
    from public.users
    where id = app_user_id and phone = normalized_phone
  ) then
    raise exception 'Your own wallet phone cannot be saved as a contact';
  end if;

  insert into public.contacts (owner_id, phone, name, last_name, company, favorite)
  values (app_user_id, normalized_phone, cleaned_name, cleaned_last_name, cleaned_company, final_favorite)
  on conflict (owner_id, phone)
  do update set
    name = excluded.name,
    last_name = excluded.last_name,
    company = excluded.company,
    favorite = excluded.favorite
  returning * into saved_contact;

  return saved_contact;
end;
$$;

drop function if exists public.get_my_contacts();

create or replace function public.get_my_contacts()
returns table (
  id uuid,
  phone text,
  name text,
  last_name text,
  company text,
  favorite boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  return query
  select c.id, c.phone, c.name, c.last_name, c.company, c.favorite, c.created_at
  from public.contacts c
  where c.owner_id = app_user_id
  order by c.favorite desc, c.name asc, c.last_name asc nulls last, c.created_at desc;
end;
$$;

create or replace function public.delete_contact(target_contact_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  app_user_id uuid := auth.uid();
begin
  if app_user_id is null then
    raise exception 'Authentication required';
  end if;

  delete from public.contacts
  where id = target_contact_id
    and owner_id = app_user_id;
end;
$$;

drop policy if exists "Users can view their contacts" on public.contacts;
create policy "Users can view their contacts"
on public.contacts
for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "Users can manage their contacts" on public.contacts;
create policy "Users can manage their contacts"
on public.contacts
for all
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

grant execute on function public.update_current_user_name(text) to authenticated;
grant execute on function public.upsert_contact(text, text, text, text, boolean) to authenticated;
grant execute on function public.get_my_contacts() to authenticated;
grant execute on function public.delete_contact(uuid) to authenticated;

create or replace function public.admin_get_dashboard_metrics()
returns table (
  total_users bigint,
  total_wallet_balance numeric,
  total_transactions bigint,
  wallets_with_balance bigint,
  transactions_today bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_admin();

  return query
  select
    (select count(*) from public.users where not is_system),
    (
      select coalesce(sum(w.balance), 0)
      from public.wallets w
      join public.users u on u.id = w.user_id
      where not u.is_system
    ),
    (select count(*) from public.transactions),
    (
      select count(*)
      from public.wallets w
      join public.users u on u.id = w.user_id
      where not u.is_system
        and w.balance > 0
    ),
    (
      select count(*)
      from public.transactions
      where created_at >= date_trunc('day', now())
    );
end;
$$;

create or replace function public.admin_list_users(search_query text default null)
returns table (
  id uuid,
  phone text,
  name text,
  balance numeric,
  transaction_count bigint,
  last_transaction_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  cleaned_query text := nullif(trim(search_query), '');
begin
  perform public.require_admin();

  return query
  select
    u.id,
    u.phone,
    u.name,
    coalesce(w.balance, 0) as balance,
    count(t.id) as transaction_count,
    max(t.created_at) as last_transaction_at,
    u.created_at
  from public.users u
  left join public.wallets w on w.user_id = u.id
  left join public.transactions t
    on t.sender_id = u.id
    or t.receiver_id = u.id
  where not u.is_system
    and (
      cleaned_query is null
      or u.phone ilike '%' || cleaned_query || '%'
      or coalesce(u.name, '') ilike '%' || cleaned_query || '%'
    )
  group by u.id, u.phone, u.name, w.balance, u.created_at
  order by coalesce(max(t.created_at), u.created_at) desc, u.created_at desc;
end;
$$;

create or replace function public.admin_get_recent_transactions(limit_count integer default 25)
returns table (
  id uuid,
  amount numeric,
  source text,
  status text,
  label text,
  note text,
  created_at timestamptz,
  sender_id uuid,
  sender_name text,
  sender_phone text,
  receiver_id uuid,
  receiver_name text,
  receiver_phone text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  final_limit integer := greatest(1, least(coalesce(limit_count, 25), 100));
begin
  perform public.require_admin();

  return query
  select
    t.id,
    t.amount,
    t.source,
    t.status,
    t.label,
    t.note,
    t.created_at,
    sender.id,
    coalesce(sender.name, case when sender.is_system then 'Admin System' else null end),
    case when sender.is_system then 'Admin dashboard' else sender.phone end,
    receiver.id,
    coalesce(receiver.name, case when receiver.is_system then 'Admin System' else null end),
    case when receiver.is_system then 'Admin dashboard' else receiver.phone end
  from public.transactions t
  join public.users sender on sender.id = t.sender_id
  join public.users receiver on receiver.id = t.receiver_id
  order by t.created_at desc
  limit final_limit;
end;
$$;

create or replace function public.admin_adjust_wallet_balance(
  target_user_id uuid,
  adjustment_amount numeric,
  adjustment_note text default null
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  admin_user_id uuid := public.require_admin();
  admin_system_record public.users;
  target_user public.users;
  target_wallet public.wallets;
  created_transaction public.transactions;
  cleaned_note text := nullif(trim(adjustment_note), '');
  movement_amount numeric := abs(adjustment_amount);
begin
  if target_user_id is null then
    raise exception 'Target user is required';
  end if;

  if adjustment_amount is null or adjustment_amount = 0 then
    raise exception 'Adjustment amount cannot be zero';
  end if;

  if adjustment_amount <> round(adjustment_amount, 2) then
    raise exception 'Amount must use at most two decimal places';
  end if;

  if cleaned_note is not null and char_length(cleaned_note) > 80 then
    raise exception 'Adjustment note must stay under 80 characters';
  end if;

  admin_system_record := public.ensure_admin_system_user();

  select *
  into target_user
  from public.users
  where id = target_user_id
    and not is_system
  limit 1
  for update;

  if target_user.id is null then
    raise exception 'Target user not found';
  end if;

  insert into public.wallets (user_id, balance)
  values (target_user.id, 0)
  on conflict (user_id) do nothing;

  select *
  into target_wallet
  from public.wallets
  where user_id = target_user.id
  for update;

  if adjustment_amount < 0 and target_wallet.balance < movement_amount then
    raise exception 'Cannot remove more funds than the wallet balance';
  end if;

  update public.wallets
  set balance = balance + adjustment_amount
  where id = target_wallet.id;

  if adjustment_amount > 0 then
    insert into public.transactions (
      sender_id,
      receiver_id,
      amount,
      note,
      label,
      source,
      status
    )
    values (
      admin_system_record.id,
      target_user.id,
      movement_amount,
      cleaned_note,
      'Admin balance adjustment',
      'admin_adjustment',
      'completed'
    )
    returning * into created_transaction;

    insert into public.notifications (user_id, transaction_id, title, body, kind)
    values (
      target_user.id,
      created_transaction.id,
      'Admin balance credit',
      format('Your wallet was credited with %s TND by an admin.', trim(to_char(movement_amount, 'FM999999999.00'))),
      'money_received'
    );
  else
    insert into public.transactions (
      sender_id,
      receiver_id,
      amount,
      note,
      label,
      source,
      status
    )
    values (
      target_user.id,
      admin_system_record.id,
      movement_amount,
      cleaned_note,
      'Admin balance adjustment',
      'admin_adjustment',
      'completed'
    )
    returning * into created_transaction;

    insert into public.notifications (user_id, transaction_id, title, body, kind)
    values (
      target_user.id,
      created_transaction.id,
      'Admin balance debit',
      format('Your wallet was debited by %s TND by an admin.', trim(to_char(movement_amount, 'FM999999999.00'))),
      'money_sent'
    );
  end if;

  return created_transaction;
end;
$$;

grant execute on function public.admin_get_dashboard_metrics() to authenticated;
grant execute on function public.admin_list_users(text) to authenticated;
grant execute on function public.admin_get_recent_transactions(integer) to authenticated;
grant execute on function public.admin_adjust_wallet_balance(uuid, numeric, text) to authenticated;
