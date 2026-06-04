# TuniCash Context

## Product

TuniCash is a closed-loop Tunisian e-wallet MVP built with Expo and Supabase.
It simulates internal balances only:

- users authenticate with email OTP
- each phone gets one wallet
- demo funds can be added for testing
- users can send money by phone number
- balances stay inside the database

No real banking, cards, or payment gateways are used.

## What Is Implemented

- Expo Router app structure with auth and tabs
- NativeWind dark UI
- Supabase client with persisted auth session
- email OTP login flow
- phone capture step after first login
- automatic wallet bootstrap after login
- add demo funds button
- atomic send-money RPC
- activity history RPC
- SQL schema and policies in `supabase/schema.sql`

## Files That Matter

- `app/(auth)/login.tsx`
- `app/(tabs)/home.tsx`
- `app/(tabs)/send.tsx`
- `app/(tabs)/activity.tsx`
- `lib/auth.tsx`
- `lib/supabase.ts`
- `lib/wallet.ts`
- `supabase/schema.sql`
- `.env.example`

## What You Need To Provide

To test this on your phone in Expo Go, I need these two values from your Supabase project:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Create a `.env` file at the project root:

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

## Supabase Setup Required

1. Create a Supabase project.
2. Enable Email Auth in Supabase Auth.
3. Keep email OTP enabled.
4. Run the full SQL from `supabase/schema.sql` in the Supabase SQL Editor.
5. Paste your project URL and anon key into `.env`.

## Run Locally

```bash
npm install
npx expo start
```

Then scan the QR code with Expo Go on your phone.

## Important Test Notes

- The app signs in with email, then asks once for a wallet phone number.
- The wallet phone number should be in E.164 format, for example `+21612345678`.
- If the recipient phone number has never logged in before, the backend still creates a user record and wallet so they can receive funds.
- When that same phone logs in later, the SQL bootstrap function claims the existing wallet for the authenticated user.
- `Add Demo Funds` adds `100 TND` each time.
- Transfers are validated server-side and cannot overdraw the sender wallet.

## Current Limitation

Email OTP depends on your Supabase email auth settings.
If email OTP is enabled in Supabase, you can test the app without paying for SMS.
