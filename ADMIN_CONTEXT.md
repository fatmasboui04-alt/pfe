# Admin Dashboard

## What It Is

This repo now includes a separate admin web surface at `/admin` that uses the same Supabase project as the wallet app.

It is intended for:
- viewing wallet users
- monitoring recent transactions
- crediting or debiting user balances with recorded admin adjustments

It does **not** use the Supabase service role in the browser.
All privileged actions are enforced through admin-only SQL RPCs in `supabase/schema.sql`.

## Route

- Admin login: `/admin/login`
- Admin dashboard: `/admin/dashboard`

Run it through Expo Web:

```bash
npx expo start --web
```

Then open:

```text
http://localhost:8081/admin
```

## Required Supabase Setup

### 1. Re-run the SQL schema

Run the latest file:

- `supabase/schema.sql`

This adds:
- `public.admin_users`
- admin-only RPCs
- the `admin_adjustment` transaction source
- the internal admin system user helper

### 2. Create an admin auth user

In Supabase Dashboard:

1. Open `Authentication` -> `Users`
2. Create the admin user with the email you want to use
3. Set a password for that user

The admin web login now uses email + password and does **not** self-sign up new users.

### 3. Register that auth user as an admin

Copy the auth user ID from Supabase Auth, then run:

```sql
insert into public.admin_users (user_id, email)
values ('AUTH_USER_UUID_HERE', 'admin@example.com')
on conflict (user_id)
do update set email = excluded.email;
```

## Admin Funding Model

Admin balance changes are not raw wallet edits.

They are recorded as:
- transaction source: `admin_adjustment`
- label: `Admin balance adjustment`

This preserves history and keeps the wallet ledger auditable inside the MVP.

## Notes

- The wallet mobile app will also show these admin adjustments in user activity/history.
- This is still a simulation MVP. There are no real bank or card flows.
- If the email is not real, that is fine for admin login as long as you know the password you set in Supabase Auth.
