# 🤖 AGENTS.md — Tunisian E-Wallet & P2P Payment App

## 🧠 Project Overview

You are building a **mobile fintech application (Cash App–like)** adapted to Tunisia.

This application functions as a:

> ✅ **Closed-loop E-Wallet system**
> + ✅ Peer-to-peer (P2P) payments

Users can:
- Store money inside the app
- Send/receive money
- Use the app WITHOUT linking a bank account or card

⚠️ This is a **simulation MVP** (no real banking integration)

---

## 💡 Core Concept (VERY IMPORTANT)

The app must behave like a **digital wallet**:

- Each user owns an internal balance
- Money exists inside the system
- Users can receive money even if they never added funds themselves

Example:
- User A sends 50 TND → User B receives it
- User B can now send that 50 TND to someone else
- No external bank/card required

---

## ⚠️ Critical Constraints

- DO NOT implement real payment gateways
- DO NOT connect to banks or cards
- All balances exist ONLY in the database
- Treat money as **virtual but consistent**

---

## 🏗️ Tech Stack (MANDATORY)

### Frontend
- Expo (React Native)
- TypeScript
- NativeWind (Tailwind)

### Backend
- Supabase ONLY
  - Auth (OTP)
  - PostgreSQL
  - Realtime (optional)

---

## 📁 Project Structure

/app
  /(auth)
    login.tsx
  /(tabs)
    home.tsx
    send.tsx
    activity.tsx
  _layout.tsx

/components
  Button.tsx
  Card.tsx
  Input.tsx

/lib
  supabase.ts

/types
  index.ts

---

## 🧩 Core Features (IMPLEMENT FIRST)

### 1. Authentication
- Phone number login (OTP)
- Create user automatically if new

---

### 2. E-Wallet System (CRITICAL FEATURE)

- Each user has ONE wallet
- Wallet is created automatically on signup

#### Initial Balance:
- Default = 0 TND

#### For Testing ONLY:
- Add a **"Add Demo Funds" button**
  → Adds +100 TND to wallet

---

### 3. Send Money (P2P)

Flow:
1. Enter recipient phone number
2. Enter amount
3. Confirm transaction

Logic:
- Check sender balance
- Deduct from sender
- Add to receiver
- Create transaction record

If receiver does not exist:
- Automatically create user + wallet

---

### 4. Receive Money

- Passive feature (no action required)
- Balance updates automatically

---

### 5. Transaction History

- Show all transactions:
  - Sent (negative)
  - Received (positive)
- Display:
  - Amount
  - Other user (phone)
  - Date

---

## 🗄️ Database Schema (STRICT)

### users
- id (uuid)
- phone (string, unique)
- name (string, optional)
- created_at (timestamp)

### wallets
- id (uuid)
- user_id (uuid, unique)
- balance (decimal)

### transactions
- id (uuid)
- sender_id (uuid)
- receiver_id (uuid)
- amount (decimal)
- created_at (timestamp)

---

## 🔐 Business Rules (CRITICAL)

- Balance can NEVER go below 0
- Amount must be > 0
- Transactions must be atomic
- Always validate user existence
- Wallet must always exist for each user

---

## 🎨 UI Guidelines (STRICT)

Style: Inspired by Cash App

### Colors
- Primary: #00D54B
- Background: #0D0D0D
- Card: #1A1A1A
- Text: #FFFFFF
- Muted: #A0A0A0

---

## 🧱 UI Requirements

### Home Screen
- Display balance (large, centered)
- "Send" button
- "Add Demo Funds" button (for testing)

---

### Send Screen
- Phone input
- Amount input
- Confirm button

---

### Activity Screen
- List of transactions
- Clear distinction:
  - Green = received
  - Red = sent

---

## 🔄 Navigation

Use Expo Router:
- Auth flow
- Tab navigation

---

## 🧪 Development Workflow

Commands:
- `npm install`
- `npx expo start`

---

## 🚀 Implementation Order (STRICT)

1. Setup Expo app
2. Setup Supabase
3. Implement authentication
4. Create database tables
5. Auto-create wallet on signup
6. Build wallet UI
7. Add "Add Demo Funds" button
8. Implement send money logic
9. Implement transaction history
10. Improve UI/UX

---

## ❌ DO NOT

- Add real payments
- Use external APIs for money
- Overengineer logic

---

## ✅ DO

- Keep logic simple and correct
- Ensure balance consistency
- Write clean TypeScript
- Use reusable components

---

## 🧠 Expected Behavior

- Think like a fintech engineer
- Treat money carefully (no bugs in balance)
- Prioritize correctness over features

---

## 🎯 Final Goal

A working mobile app where:

- Users log in with phone
- Users have a wallet balance
- Users can send & receive money
- No bank or card is required
- System behaves like a real e-wallet (simulation)
