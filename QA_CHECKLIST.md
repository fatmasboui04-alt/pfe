# TuniCash QA Checklist

Use this checklist before calling the app "done" for demo or delivery.

## Setup

- [ ] `.env` is present with valid `EXPO_PUBLIC_SUPABASE_URL`
- [ ] `.env` is present with valid `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Latest `supabase/schema.sql` has been rerun successfully
- [ ] Email OTP is enabled in Supabase Auth
- [ ] Realtime is enabled for `wallets`, `transactions`, and `notifications`
- [ ] `npx expo start -c` launches cleanly
- [ ] `npm run typecheck` passes

## Test Accounts

- [ ] Account A exists with a valid Tunisia phone number
- [ ] Account B exists with a valid Tunisia phone number
- [ ] Both accounts can sign in on separate sessions/devices

## Auth Flow

- [ ] Login screen rejects invalid email format
- [ ] OTP request succeeds for a valid email
- [ ] OTP verify succeeds with a valid code
- [ ] Invalid OTP shows embedded error feedback
- [ ] First login routes to complete-profile
- [ ] Complete-profile rejects empty name
- [ ] Complete-profile rejects invalid Tunisia phone
- [ ] Complete-profile succeeds and routes to Home

## Home

- [ ] Balance loads correctly
- [ ] Hide/Show balance works
- [ ] Pull-to-refresh works
- [ ] `Send Money` opens Payments screen
- [ ] `Top Up Wallet` modal opens and closes correctly
- [ ] Invalid top-up amount shows embedded error feedback
- [ ] Valid top-up updates balance
- [ ] Top-up appears in Recent activity
- [ ] Top-up appears in Activity history
- [ ] Top-up appears in Inbox

## Single Send

- [ ] Send screen opens in `Send` mode by default
- [ ] Recipient phone input keeps fixed Tunisia prefix
- [ ] Invalid recipient number is rejected
- [ ] Invalid amount is rejected
- [ ] More than 2 decimals is rejected
- [ ] Low balance is rejected
- [ ] Confirmation card appears before payment
- [ ] Valid send succeeds
- [ ] Receipt screen opens after send
- [ ] Receipt links to transaction detail correctly

## Receive / QR Request

- [ ] `Receive` tab mode opens correctly
- [ ] Payment request modal opens and closes correctly
- [ ] Invalid request label is rejected
- [ ] Invalid request amount is rejected
- [ ] Valid QR request renders successfully
- [ ] QR reflects label and amount correctly

## QR Payment

- [ ] Camera permission prompt behaves correctly
- [ ] Valid QR scan opens branded confirmation card
- [ ] Invalid QR shows embedded error feedback
- [ ] Confirmed QR payment succeeds
- [ ] QR payment appears in Activity with correct label
- [ ] QR payment opens correct detail screen

## Contacts

- [ ] Contacts list loads
- [ ] Search filters correctly
- [ ] Favorites filter works
- [ ] Floating add button opens add-contact modal
- [ ] Add contact rejects invalid first name
- [ ] Add contact rejects invalid Tunisia phone
- [ ] Add contact saves correctly
- [ ] Edit contact saves correctly
- [ ] Delete contact removes contact correctly
- [ ] Favorite toggle persists correctly
- [ ] Import permission flow works
- [ ] Import picker opens correctly
- [ ] Importing one valid phone contact saves immediately
- [ ] Invalid imported Tunisia number is rejected with feedback

## Contact Selection / Bulk Actions

- [ ] Long-press enters selection mode
- [ ] Tap toggles selected contacts in selection mode
- [ ] `All` toggles all on
- [ ] `All` toggles all off without leaving selection mode
- [ ] `Cancel` exits selection mode
- [ ] Bulk delete works for multiple contacts
- [ ] Bulk send modal opens from selection bar

## Bulk Send

- [ ] Invalid bulk amount is rejected
- [ ] Invalid bulk note is rejected
- [ ] Low balance bulk send is rejected
- [ ] Review modal shows recipient count, amount each, total debit, remaining balance
- [ ] Confirm bulk send succeeds
- [ ] Bulk receipt screen opens
- [ ] Bulk send appears grouped in Activity
- [ ] Bulk batch detail opens correctly

## Activity

- [ ] Activity list loads
- [ ] Pull-to-refresh works
- [ ] `All` filter works
- [ ] `Received` filter works
- [ ] `Sent` filter works
- [ ] Top-ups display as wallet top-up
- [ ] Bulk sends display grouped recipient count
- [ ] Tapping a row opens transaction detail

## Inbox

- [ ] Inbox list loads
- [ ] Pull-to-refresh works
- [ ] `Mark all read` works
- [ ] New notification appears after incoming payment
- [ ] New notification appears after sent payment
- [ ] Bulk send summary appears for sender
- [ ] Tapping a notification opens the correct transaction or batch

## Profile

- [ ] Profile loads name, email, phone, created date
- [ ] Pull-to-refresh works
- [ ] Edit profile modal opens and closes correctly
- [ ] Invalid name is rejected
- [ ] Invalid Tunisia phone is rejected
- [ ] Valid profile update succeeds with embedded success feedback
- [ ] Sign out works

## Realtime

- [ ] Account A stays on Home while Account B sends to A
- [ ] A balance updates without manual refresh
- [ ] A Recent activity updates without manual refresh
- [ ] A Inbox updates without manual refresh
- [ ] Activity updates after send without manual refresh

## Keyboard / Input UX

- [ ] Decimal input works with `.` on device
- [ ] Decimal input works with `,` on device
- [ ] Typing `4,5` or `4.5` works naturally
- [ ] Modals are not blocked by keyboard
- [ ] Phone input behaves correctly on Android
- [ ] Phone input behaves correctly on iOS

## Visual QA

- [ ] No clipped content under tab bar
- [ ] No overlapping modal content
- [ ] Empty states look intentional
- [ ] Success/error banners look consistent
- [ ] Icons render correctly on Android
- [ ] Icons render correctly on iOS
- [ ] Spacing feels consistent across Home, Send, Contacts, Inbox, Activity, Profile

## Regression Notes

Record issues here while testing:

- [ ] Issue 1:
- [ ] Issue 2:
- [ ] Issue 3:

## Release Gate

Only call the app ready when:

- [ ] All critical money flows pass
- [ ] Realtime passes on two sessions
- [ ] No blocking UI bugs remain
- [ ] No validation bug can corrupt wallet behavior
