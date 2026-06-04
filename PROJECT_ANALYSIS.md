# Tunisian E-Wallet & P2P Payment System - Technical Analysis Report

**Project Name:** TuniCash  
**Version:** 1.0.0  
**Type:** Closed-loop E-Wallet with Peer-to-Peer (P2P) Payment Simulation  
**Analysis Date:** 2026-05-30  

---

## 1. Project Overview

**TuniCash** is a React Native mobile fintech application built with Expo that simulates a closed-loop e-wallet system specifically designed for Tunisia. It enables users to:

- Create digital wallets identified by phone numbers
- Send and receive money within the system (P2P transfers)
- Manage transaction history and contacts
- Receive notifications for money movements
- Access admin dashboard for system management

**Key Characteristic:** This is a **simulation MVP** with no real banking integration. All money balances exist purely within the Supabase database and are treated as virtual but consistent.

---

## 2. Technology Stack

### Frontend Stack
- **Framework:** React Native 0.81.5
- **Build Tool:** Expo 54.0.33
- **Router:** Expo Router 6.0.23
- **Styling:** NativeWind 4.2.3 + Tailwind CSS 3.4.19
- **Language:** TypeScript 5.9.2
- **UI Components:** React Native, @expo/vector-icons
- **State Management:** React Context API (Auth)
- **Features:** 
  - Camera access (expo-camera) for QR code scanning
  - Contacts integration (expo-contacts)
  - Push notifications (expo-notifications)
  - Local storage (async-storage)
  - QR code generation (react-native-qrcode-svg)
  - Safe area handling (react-native-safe-area-context)

### Backend Stack
- **Database:** Supabase (PostgreSQL)
- **Authentication:** Supabase Auth (OTP via email)
- **Realtime:** Supabase Realtime with PostgreSQL publications
- **API Layer:** Supabase JavaScript SDK v2.101.1
- **RPC Functions:** PostgreSQL PL/pgSQL functions
- **Row Level Security:** Enabled on all tables

### Development Tools
- **Language:** TypeScript with strict mode
- **Module Resolution:** Path aliases (@/*)
- **Build System:** Metro + Babel

---

## 3. Folder Structure

```
/
├── app/                           # Main application screens
│   ├── _layout.tsx               # Root layout with auth provider
│   ├── index.tsx                 # Initial router redirect logic
│   ├── receipt.tsx               # Receipt/transaction detail display
│   ├── (auth)/                   # Authentication flow screens
│   │   ├── _layout.tsx
│   │   ├── login.tsx             # Email OTP login
│   │   └── complete-profile.tsx  # Wallet phone + name setup
│   ├── (tabs)/                   # Main tab navigation
│   │   ├── _layout.tsx           # Tab bar with 6 screens
│   │   ├── home.tsx              # Wallet dashboard + balance
│   │   ├── send.tsx              # Send money + receive QR code
│   │   ├── contacts.tsx          # Contact management + bulk send
│   │   ├── activity.tsx          # Transaction history
│   │   ├── inbox.tsx             # Notifications/money updates
│   │   └── profile.tsx           # Wallet identity + settings
│   ├── admin/                    # Admin dashboard
│   │   ├── _layout.tsx
│   │   ├── login.tsx
│   │   ├── index.tsx
│   │   └── dashboard.tsx         # Admin metrics + user search
│   └── transaction/
│       └── [id].tsx              # Transaction detail view
├── components/                   # Reusable UI components
│   ├── Button.tsx               # Primary, ghost, danger variants
│   ├── Card.tsx                 # Card container
│   ├── Input.tsx                # Text input field
│   ├── PhoneInput.tsx           # Phone number input with Tunisia flag
│   └── FeedbackBanner.tsx       # Success/error/info messages
├── lib/                          # Core business logic
│   ├── supabase.ts              # Supabase client initialization
│   ├── auth.tsx                 # AuthContext + auth functions
│   ├── wallet.ts                # Wallet RPC functions + realtime subscriptions
│   ├── admin.ts                 # Admin-specific RPC functions
│   ├── utils.ts                 # Validation, formatting, utility functions
│   └── notifications.ts         # Push notification setup
├── types/                        # TypeScript type definitions
│   └── index.ts                 # All app types (AppUser, Transaction, etc.)
├── supabase/                    # Database schema
│   └── schema.sql               # Tables, functions, policies, grants
├── assets/                      # Static assets
├── global.css                   # Global styles
├── tailwind.config.js           # Tailwind configuration
├── tsconfig.json               # TypeScript configuration
├── package.json                # Dependencies and scripts
├── metro.config.js             # Metro bundler config
├── babel.config.js             # Babel configuration
└── app.json                    # Expo app configuration
```

---

## 4. Actors

### Primary Actors
1. **End User**
   - Role: Regular wallet user
   - Authentication: Email OTP
   - Capabilities: Create wallet, send/receive money, manage contacts, view activity, receive notifications

2. **Admin User**
   - Role: System administrator
   - Authentication: Email + password (separate flow)
   - Capabilities: View system metrics, search users, adjust wallet balances, view all transactions

3. **System (Non-human)**
   - Role: Automated processes
   - System ID: `00000000-0000-0000-0000-000000000001`
   - Capabilities: Generate demo funds, process bulk payments
   - Marked with `is_system = true`

### Secondary Actors
- **Recipient User** (implicitly created): User created automatically when receiving money from non-existent phone number

---

## 5. Authentication Flow

### User Authentication (OTP-based)
```
User Login Attempt
  ↓
Email OTP Request (signInWithOtp)
  ↓
Email sent with 6-8 digit code
  ↓
User enters code
  ↓
Verify OTP (verifyOtp with email + token)
  ↓
Supabase creates/updates auth.users entry
  ↓
Session stored in AsyncStorage
  ↓
bootstrap_current_user() RPC called
  ↓
Wallet phone set in auth user metadata
  ↓
User redirected to wallet setup (complete-profile) or home
```

### Complete Profile Flow
```
New User with Session
  ↓
Redirect to complete-profile screen
  ↓
Enter name + Tunisian phone number
  ↓
createProfile() calls:
  - bootstrap_current_user(phone)
  - update_current_user_name(name)
  - supabase.auth.updateUser() with metadata
  ↓
Wallet auto-created with 0 balance
  ↓
Redirect to home
```

### Admin Authentication
```
Admin Login (signInAdminWithPassword)
  ↓
Email + password auth
  ↓
Check is_current_admin() RPC
  ↓
If admin, redirect to admin/dashboard
  ↓
If not admin, redirect to complete-profile
```

### Session Management
- **Persistence:** AsyncStorage
- **Auto-refresh:** Enabled
- **Detection:** `onAuthStateChange` listener
- **Profile Sync:** `ensureProfile()` called on auth state changes

---

## 6. Database Schema

### Core Tables

#### **users**
```sql
CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE,
  name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_system boolean NOT NULL DEFAULT false
);
```
**Purpose:** Wallet identity tied to phone number  
**Indices:** `idx_users_phone` (phone)  
**RLS:** Users can only read/update their own profile  
**Special:** `is_system = true` for admin system user

#### **wallets**
```sql
CREATE TABLE public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id),
  balance numeric(12, 3) NOT NULL DEFAULT 0 CHECK (balance >= 0)
);
```
**Purpose:** Stores wallet balance per user  
**Constraint:** Balance never negative (database constraint)  
**Indices:** `idx_wallets_user_id` (user_id)  
**RLS:** Users can only view their own wallet  
**Realtime:** Published to supabase_realtime

#### **transactions**
```sql
CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.users(id),
  receiver_id uuid NOT NULL REFERENCES public.users(id),
  amount numeric(12, 3) NOT NULL CHECK (amount > 0),
  note text,
  label text,
  source text NOT NULL DEFAULT 'manual' 
    CHECK (source IN ('manual', 'qr', 'bulk', 'topup_demo', 'admin_adjustment')),
  status text NOT NULL DEFAULT 'completed' 
    CHECK (status IN ('completed')),
  bulk_batch_id uuid,
  bulk_recipient_count integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
```
**Purpose:** Immutable transaction record  
**Constraints:**
  - Amount always positive
  - Status currently only 'completed' (atomic transactions)
  - Source tracks transaction origin
  - bulk_batch_id groups related bulk transactions
  
**Indices:**
  - `idx_transactions_sender_created_at` (sender_id, created_at DESC)
  - `idx_transactions_receiver_created_at` (receiver_id, created_at DESC)
  - `idx_transactions_bulk_batch_id` (bulk_batch_id) WHERE bulk_batch_id IS NOT NULL
  - `idx_transactions_source_created_at` (source, created_at DESC)

**RLS:** Users can only view their own transactions (as sender or receiver)  
**Realtime:** Published to supabase_realtime

#### **contacts**
```sql
CREATE TABLE public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  phone text NOT NULL,
  name text NOT NULL,
  last_name text,
  company text,
  favorite boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, phone)
);
```
**Purpose:** User's saved contact list  
**Constraint:** Each user can save a phone number only once  
**Indices:**
  - `idx_contacts_owner_favorite_name` (owner_id, favorite DESC, name ASC, created_at DESC)
  - `idx_contacts_owner_phone` (owner_id, phone)

**RLS:** Users can only view and manage their own contacts

#### **notifications**
```sql
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  transaction_id uuid REFERENCES public.transactions(id) ON DELETE CASCADE,
  bulk_batch_id uuid,
  title text NOT NULL,
  body text NOT NULL,
  kind text NOT NULL 
    CHECK (kind IN ('money_received', 'money_sent', 'bulk_sent')),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
```
**Purpose:** User notifications for money movements  
**Indices:**
  - `idx_notifications_user_created_at` (user_id, created_at DESC)
  - `idx_notifications_user_is_read_created_at` (user_id, is_read, created_at DESC)
  - `idx_notifications_bulk_batch_id` (bulk_batch_id) WHERE bulk_batch_id IS NOT NULL

**RLS:** Users can only view and update their own notifications  
**Realtime:** Published to supabase_realtime

#### **admin_users**
```sql
CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
```
**Purpose:** Admin access control list  
**Indices:** `idx_admin_users_email` (email)

---

## 7. Tables and Relationships

### Entity Relationship Diagram (Text Format)

```
┌─────────────┐
│   users     │
├─────────────┤
│ id (PK)     │───────┐
│ phone       │       │
│ name        │       │
│ is_system   │       │
└─────────────┘       │
        │             │
        │             │ 1:1
        │             │
        ↓             ↓
┌─────────────┐  ┌─────────────┐
│  wallets    │  │   contacts  │
├─────────────┤  ├─────────────┤
│ id (PK)     │  │ id (PK)     │
│ user_id (FK)├─→│ owner_id    │
│ balance     │  │ phone       │
└─────────────┘  │ name        │
        ↑        └─────────────┘
        │
        └────────────────────┐
                             │
        ┌────────────────────┘
        │
        ↓ 1:M (sender/receiver)
┌─────────────────────────┐
│   transactions          │
├─────────────────────────┤
│ id (PK)                 │
│ sender_id (FK → users)  │
│ receiver_id (FK → users)│
│ amount                  │
│ bulk_batch_id (group)   │
│ source                  │
├─────────────────────────┤
│  1:M to notifications   │
└─────────────────────────┘
        │
        ↓
┌─────────────────────┐
│  notifications      │
├─────────────────────┤
│ id (PK)             │
│ user_id (FK)        │
│ transaction_id (FK) │
│ bulk_batch_id (FK)  │
│ kind                │
└─────────────────────┘

┌─────────────────┐
│  admin_users    │
├─────────────────┤
│ user_id (PK/FK) │──→ users
│ email           │
└─────────────────┘
```

### Key Relationships

1. **users ↔ wallets (1:1)**
   - One user has exactly one wallet
   - Wallet created automatically on user bootstrap
   - Cascade delete when user deleted

2. **users ↔ transactions (1:M)**
   - User as sender: 1 → M transactions
   - User as receiver: 1 → M transactions
   - User appears in two roles in same transaction

3. **users ↔ contacts (1:M)**
   - User owns multiple saved contacts
   - Contact references phone (not user ID) for flexibility
   - Unique constraint: (owner_id, phone)

4. **transactions ↔ notifications (1:M)**
   - One transaction can generate multiple notifications
   - Notifications sent to sender and receiver
   - Each bulk transaction creates multiple notifications

5. **wallets ↔ transactions (implicit)**
   - Wallet balance updated by transaction inserts/updates
   - No direct FK, maintained through sender/receiver IDs

---

## 8. Business Rules

### Wallet Rules
1. **Balance Integrity**
   - Balance can NEVER go below 0 (database constraint)
   - Minimum transfer amount: 0.01 TND (2 decimal places)
   - Maximum transfer amount: 5000 TND (demo limit)

2. **Wallet Creation**
   - Auto-created when user bootstraps (0 balance)
   - Created for new recipient when receiving money
   - One wallet per user ID (unique constraint)

3. **Balance Precision**
   - Stored as numeric(12, 3): up to 12 digits, 3 decimal places
   - Validated: max 2 decimal places for transfers
   - Formatted: uses TND currency format (Tunisian Dinar)

### Transaction Rules
1. **Atomic Transactions**
   - All-or-nothing: sender deducted → receiver credited → record created
   - Cannot send to own phone number (self-transfer blocked)
   - Amount must be positive (checked in DB and frontend)

2. **Sender Validation**
   - Sender must have sufficient balance
   - Sender's wallet must exist
   - Sender cannot be the recipient

3. **Recipient Handling**
   - Recipient user auto-created if doesn't exist
   - Recipient wallet auto-created if doesn't exist
   - Recipient receives notification immediately

4. **Transaction Sources**
   - `manual`: Direct P2P transfer
   - `qr`: Payment from QR code scan
   - `bulk`: Batch send to multiple recipients
   - `topup_demo`: Simulated cash-in (testing)
   - `admin_adjustment`: Admin-made balance adjustment

5. **Bulk Transfer Rules**
   - Minimum 1 recipient
   - Each recipient must be unique (no duplicates)
   - Cannot include own phone number
   - Total deduction = amount × recipient_count
   - All recipients get same amount

### Phone Number Rules
1. **Tunisian Phone Format**
   - Dial code: +216
   - Local digits: 8 digits
   - Full format: +216XXXXXXXX
   - Regex validation: `^\+216\d{8}$`

2. **Phone Normalization**
   - Accepts formats: +216, 00216, or just 8 digits
   - Normalizes to: +216XXXXXXXX
   - Unique per user (one wallet per phone)

3. **Profile Phone Unique**
   - Cannot have two users with same wallet phone
   - Conflict detection when updating profile
   - Error if phone already claimed by another user

### Contact Rules
1. **Contact Storage**
   - Cannot save own wallet phone as contact
   - Each contact identified by (owner_id, phone) pair
   - Upsert on duplicate (update if exists)
   - Supports: name (required), last_name, company, favorite flag

2. **Contact Fields**
   - Name: 2-40 characters
   - Last name: 0-40 characters (optional)
   - Company: 0-60 characters (optional)
   - Phone: Valid Tunisian format

### Notification Rules
1. **Automatic Generation**
   - Sent to receiver on incoming transfer
   - Sent to sender on outgoing transfer
   - Bulk sender gets summary notification
   - Receiver of bulk gets individual notification

2. **Notification Kinds**
   - `money_received`: Incoming transfer
   - `money_sent`: Outgoing transfer
   - `bulk_sent`: Bulk send completion (sender only)

3. **Notification Lifecycle**
   - Created as `is_read = false`
   - Can be marked individually or all-at-once
   - Not deleted, only marked as read

### Data Validation Rules
1. **Amount Validation**
   - Must be positive
   - Must use max 2 decimal places: `^\d+(\.\d{1,2})?$`
   - Must be ≤ 5000 TND (demo limit)
   - Must round to exactly 2 decimals in DB

2. **Text Field Validation**
   - Transfer note: 0-80 characters
   - Transfer label: 0-60 characters
   - User name: 2-40 characters
   - Contact name: 2-40 characters
   - Contact last name: 0-40 characters
   - Company: 0-60 characters
   - Email: Standard format check

3. **Phone Validation**
   - Required field
   - Valid Tunisian format after normalization
   - Unique (for wallet phones)

---

## 9. Functional Requirements

### 1. Authentication & Onboarding
- **FR1.1:** Users can log in via email OTP
- **FR1.2:** OTP sent to email, 6-8 digits
- **FR1.3:** OTP verification creates/updates auth session
- **FR1.4:** New users complete profile with name + phone
- **FR1.5:** Wallet auto-created on profile completion
- **FR1.6:** Admin can log in with email + password (separate)

### 2. Wallet Management
- **FR2.1:** Display current wallet balance
- **FR2.2:** Toggle balance visibility (hide/show)
- **FR2.3:** Add demo funds (top-up) for testing
- **FR2.4:** View wallet transaction statistics (sent/received/topup)
- **FR2.5:** Edit wallet profile (name + phone)
- **FR2.6:** View wallet creation date and activity count

### 3. P2P Money Transfer
- **FR3.1:** Send money to Tunisian phone numbers
- **FR3.2:** Validate recipient phone format
- **FR3.3:** Confirm transaction before sending
- **FR3.4:** Display preview balance after transfer
- **FR3.5:** Support optional transfer notes (0-80 chars)
- **FR3.6:** Support optional transfer labels (0-60 chars)
- **FR3.7:** Show success/error feedback
- **FR3.8:** Create transaction record with timestamp

### 4. Money Reception
- **FR4.1:** Receive money transfers automatically
- **FR4.2:** Wallet updated in real-time
- **FR4.3:** Notification sent for incoming transfer
- **FR4.4:** Auto-create wallet if recipient doesn't exist

### 5. Bulk Money Transfer
- **FR5.1:** Send money to multiple contacts at once
- **FR5.2:** Select multiple recipients from contacts
- **FR5.3:** Each recipient gets same amount
- **FR5.4:** Batch ID groups related transactions
- **FR5.5:** Each recipient gets individual notification
- **FR5.6:** Sender gets summary notification
- **FR5.7:** Deduct total from sender balance once

### 6. Contact Management
- **FR6.1:** Add new contacts with phone + name
- **FR6.2:** Support optional last name and company fields
- **FR6.3:** Mark contacts as favorite
- **FR6.4:** Edit existing contacts (upsert on phone)
- **FR6.5:** Delete contacts
- **FR6.6:** Import contacts from device
- **FR6.7:** Filter contacts by search query
- **FR6.8:** Filter contacts by favorite flag
- **FR6.9:** Sort contacts (favorite → name → date)

### 7. QR Code Payments
- **FR7.1:** Generate QR code for payment requests
- **FR7.2:** QR payload: phone + amount + label
- **FR7.3:** Scan QR code with camera
- **FR7.4:** Parse QR payload and populate send form
- **FR7.5:** Submit payment from QR scan

### 8. Transaction History & Activity
- **FR8.1:** Display all transactions (sent + received)
- **FR8.2:** Show transaction direction (sent/received)
- **FR8.3:** Display transaction amount and date
- **FR8.4:** Show recipient/sender name (if saved)
- **FR8.5:** Show transaction note and label
- **FR8.6:** Show transaction source (manual/qr/bulk/topup/admin)
- **FR8.7:** Group bulk transactions by batch ID
- **FR8.8:** Filter activity (all/sent/received)
- **FR8.9:** Calculate totals (in/out/topup)
- **FR8.10:** Sort by date (newest first)

### 9. Notifications & Inbox
- **FR9.1:** Display notification list
- **FR9.2:** Mark individual notifications as read
- **FR9.3:** Mark all notifications as read
- **FR9.4:** Show unread notification count
- **FR9.5:** Distinguish notification types (money_received/sent/bulk)
- **FR9.6:** Link notifications to transaction details
- **FR9.7:** Push notifications on money receipt (mobile)
- **FR9.8:** Auto-generate notification text with amounts

### 10. Admin Dashboard
- **FR10.1:** Display system metrics (users/balance/transactions)
- **FR10.2:** Search users by phone/name
- **FR10.3:** View user wallet details
- **FR10.4:** Adjust user wallet balance (admin)
- **FR10.5:** Add admin-created transactions
- **FR10.6:** View recent system transactions
- **FR10.7:** Transaction source shows "Admin" for adjustments
- **FR10.8:** Admin access control (is_current_admin check)

### 11. Profile Management
- **FR11.1:** Display current profile (name + phone)
- **FR11.2:** Update name
- **FR11.3:** Update phone number
- **FR11.4:** Show profile creation date
- **FR11.5:** Display transaction counts (sent/received)
- **FR11.6:** Show wallet balance on profile
- **FR11.7:** Sign out from profile
- **FR11.8:** Prevent duplicate phone numbers

---

## 10. Non-Functional Requirements

### Performance Requirements
- **NFR1.1:** Load wallet snapshot within 500ms
- **NFR1.2:** Send money transaction processing within 2 seconds
- **NFR1.3:** Activity list load within 1 second (with realtime updates)
- **NFR1.4:** Contact list search/filter real-time with <300ms debounce
- **NFR1.5:** Admin dashboard metrics load within 3 seconds
- **NFR1.6:** Bulk send to 100+ contacts complete within 5 seconds

### Scalability Requirements
- **NFR2.1:** Support 10,000+ users
- **NFR2.2:** Handle 100,000+ transactions
- **NFR2.3:** Concurrent connections via Realtime subscriptions
- **NFR2.4:** Index optimization for transaction queries

### Security Requirements
- **NFR3.1:** Row Level Security (RLS) enforced on all tables
- **NFR3.2:** Users can only access own data
- **NFR3.3:** Authentication required for all operations
- **NFR3.4:** OTP email-based (no password stored for users)
- **NFR3.5:** Admin operations protected with admin access check
- **NFR3.6:** No direct table access; all via RPC functions
- **NFR3.7:** Passwords used only for admin login (password auth)
- **NFR3.8:** Session persisted in AsyncStorage (mobile local)

### Reliability Requirements
- **NFR4.1:** Database transactions atomic (all-or-nothing)
- **NFR4.2:** Balance integrity maintained (never negative)
- **NFR4.3:** Wallet snapshot consistency guaranteed
- **NFR4.4:** Transaction records immutable (no updates)
- **NFR4.5:** Realtime updates within 1-2 seconds
- **NFR4.6:** Error messages clear and actionable

### Availability Requirements
- **NFR5.1:** Assume Supabase 99.9% uptime
- **NFR5.2:** Offline behavior: graceful degradation
- **NFR5.3:** Network retry logic for failed requests
- **NFR5.4:** App functional for configured users (session cached)

### Usability Requirements
- **NFR6.1:** Dark mode default design (Cash App style)
- **NFR6.2:** Primary color: #00D54B (Green)
- **NFR6.3:** Responsive to screen size (mobile-first)
- **NFR6.4:** Form validation clear before submission
- **NFR6.5:** Feedback banners for errors/success
- **NFR6.6:** Tab navigation with 6 main sections
- **NFR6.7:** Phone input with Tunisia country code (+216) pre-filled
- **NFR6.8:** Confirmation dialogs for destructive actions

### Data Integrity Requirements
- **NFR7.1:** Phone numbers normalized consistently
- **NFR7.2:** Amounts always 2 decimal precision
- **NFR7.3:** Timestamps in UTC (timestamptz)
- **NFR7.4:** All UUIDs for primary keys
- **NFR7.5:** No null values for required fields
- **NFR7.6:** Cascade deletes for dependent records

### Compliance Requirements
- **NFR8.1:** Tunisia phone number format enforced
- **NFR8.2:** Currency in TND (Tunisian Dinar)
- **NFR8.3:** Demo system (no real money)
- **NFR8.4:** Clear disclaimers on simulation
- **NFR8.5:** No external banking API integration

---

## 11. Application Screens and Routes

### Route Structure

```
/ (Root)
├── index.tsx (Initial Router)
│   └── Redirects based on auth state
├── (auth)/ (Auth Flow)
│   ├── login.tsx (/login)
│   │   └── Email OTP login
│   └── complete-profile.tsx (/complete-profile)
│       └── Name + Phone setup
├── (tabs)/ (Main App - Tab Navigation)
│   ├── home.tsx (/home)
│   │   └── Wallet dashboard
│   ├── send.tsx (/send)
│   │   └── Send money + receive QR
│   ├── contacts.tsx (/contacts)
│   │   └── Contact management + bulk send
│   ├── activity.tsx (/activity)
│   │   └── Transaction history
│   ├── inbox.tsx (/inbox)
│   │   └── Notifications
│   └── profile.tsx (/profile)
│       └── Wallet identity + settings
├── admin/ (Admin Area)
│   ├── login.tsx (/admin/login)
│   ├── index.tsx (/admin/index)
│   └── dashboard.tsx (/admin/dashboard)
│       └── Admin metrics + user search
└── transaction/[id].tsx (/transaction/[id])
    └── Transaction detail view
```

### Screen Details

#### **Login Screen** (`/login`)
**Purpose:** Email OTP authentication  
**Components:** Email input, OTP input (conditional), send/verify buttons  
**State:**
- `email`: entered email
- `otp`: entered OTP code
- `otpSent`: boolean toggle
- `feedback`: success/error message
- `authBusy`: loading state
**Actions:**
- Send OTP → validate email → call signInWithOtp()
- Verify OTP → validate code → call verifyOtp()
- Resend code → call signInWithOtp() again
**Conditional Renders:**
- OTP input only shown after email sent
- Resend link only shown after OTP sent
- Error states show feedback banner

#### **Complete Profile Screen** (`/complete-profile`)
**Purpose:** Wallet setup (name + phone)  
**Components:** Name input, phone input, continue button  
**State:**
- `name`: user name (2-40 chars)
- `phone`: wallet phone (+216 prefilled)
- `feedback`: validation/error message
- `authBusy`: loading state
**Actions:**
- Validate inputs
- Call createProfile() RPC
- Redirect to /home on success
**Guards:** Authenticated users with appUser skip this (redirect to home)

#### **Home Screen** (`/home`)
**Purpose:** Wallet dashboard  
**Layout:**
- Balance card (large, centered)
- Action buttons (Send, Top Up)
- Recent transaction preview (3 items)
- Statistics cards (Total In, Total Out, Top-up Total, Recent Moves)
**Components:** Balance visibility toggle, refresh control, feedback banners  
**State:**
- `balance`: wallet balance
- `balanceVisible`: toggle
- `allActivity`: full activity list
- `recentActivity`: grouped activity (3 items)
- `loading`, `refreshing`, `funding`: state flags
- `topUpModalOpen`: modal visibility
- `topUpAmount`: amount input for topping up
**Actions:**
- Refresh wallet data
- Subscribe to wallet realtime updates
- Open/close top-up modal
- Add demo funds
- Navigate to /send or other screens
**Realtime:** Subscribe to wallet and transaction changes

#### **Send Screen** (`/send`)
**Purpose:** Send money + receive QR code  
**Tabs:** Send (default) / Receive  
**Send Tab Layout:**
- Recent recipients (quick select)
- Recipient phone input
- Amount input
- Optional: Note + Label
- Preview balance
- Confirm button
- Confirmation modal
**Receive Tab Layout:**
- Payment request amount input
- Payment label input (required)
- Generate QR button
- QR code display (when generated)
- Share QR option
**Components:** PhoneInput, FeedbackBanner, QRCode  
**State:**
- `mode`: 'send' | 'receive'
- `recipientPhone`: normalized phone
- `amount`: transfer amount
- `paymentLabel`, `transferNote`: optional fields
- `previewBalance`: calculated balance after transfer
- `currentBalance`: current wallet balance
- `recentRecipients`: array of (phone, name) pairs
- `contacts`: all saved contacts
- `confirmPayment`: payment object for confirmation modal
- `cameraPermission`: camera access state
- `scannerOpen`, `scannerLocked`: QR scanner state
- `requestAmount`, `requestLabel`, `requestModalOpen`: receive QR form state
**Actions:**
- Validate and execute transfer
- Show/hide confirmation
- Subscribe to realtime wallet updates
- Request camera permission
- Open/close QR scanner
- Generate payment request QR
- Parse QR from camera scan
- Bulk send from selected contacts
**Realtime:** Subscribe to wallet updates for real-time balance refresh

#### **Contacts Screen** (`/contacts`)
**Purpose:** Manage contacts + bulk send  
**Layout:**
- Add contact button
- Search input
- Favorite filter
- Contact list (sorted)
- Bulk send button (when contacts selected)
- Contact form modal
- Bulk send confirmation modal
**Components:** Input, Button, Card, FeedbackBanner  
**State:**
- `contacts`: array of saved contacts
- `search`: search query
- `favoritesOnly`: filter flag
- `filteredContacts`: filtered/sorted array
- `selectedIds`: array of selected contact IDs
- `selectionMode`: boolean
- `formOpen`, `pickerOpen`: modal states
- `editingContact`: currently editing contact
- `contactName`, `contactPhone`, `contactLastName`, `contactCompany`, `contactFavorite`: form fields
- `bulkAmount`, `bulkNote`: bulk send fields
- `sendingBulk`: loading state
- `importableContacts`: contacts from device
**Actions:**
- Add/edit/delete contacts
- Save contact (upsert)
- Toggle favorite
- Import from device contacts (expo-contacts)
- Filter and search
- Select multiple contacts
- Bulk send to selected
- Validate bulk send
- Call bulkSendMoney() RPC
**Forms:**
- Contact form: name (required), last name, company, phone, favorite
- Bulk send: amount, note (optional), confirmation

#### **Activity Screen** (`/activity`)
**Purpose:** Transaction history  
**Layout:**
- Title + description
- Filter buttons (all/sent/received)
- Statistics (sent/received totals)
- Transaction list
- Pull-to-refresh
**Components:** ActivityHistoryItem cards, filter chips  
**State:**
- `items`: raw transaction items
- `loading`, `refreshing`: state flags
- `filter`: 'all' | 'sent' | 'received'
- `historyItems`: grouped items (bulk transactions grouped)
- `filteredItems`: filtered by selection
- `sentTotal`, `receivedTotal`: statistics
- `feedback`: error message
**Actions:**
- Load activity
- Refresh
- Filter by direction
- Subscribe to realtime updates
- Navigate to transaction detail on tap
**Realtime:** Subscribe to transaction changes
**Grouped Display:** Bulk transactions shown as single row with recipient count

#### **Inbox Screen** (`/inbox`)
**Purpose:** Notifications  
**Layout:**
- Title + description
- Unread count card
- Mark all read button
- Notification list
- Pull-to-refresh
**Components:** Notification cards, action buttons  
**State:**
- `items`: notification array
- `loading`, `refreshing`: state flags
- `unreadCount`: count of is_read = false
- `feedback`: error message
- `markingAll`: loading state
**Actions:**
- Load notifications
- Refresh
- Mark individual as read
- Mark all as read
- Navigate to transaction detail on notification tap
**Realtime:** Subscribe to notification changes
**Notification Display:** Shows title, body, kind (badge), read state, timestamp

#### **Profile Screen** (`/profile`)
**Purpose:** Wallet identity + settings  
**Layout:**
- Wallet identity card (name, phone, stats)
- Edit profile button
- Balance display
- Transaction counts
- Activity preview
- Sign out button
- Profile edit modal
**Components:** Input, Button, Card, FeedbackBanner  
**State:**
- `name`, `phone`: profile fields
- `balance`: current balance
- `activity`: transaction list
- `profileModalOpen`: edit modal state
- `refreshing`: state flag
- `feedback`: message
- `authBusy`: loading state
- `sentCount`, `receivedCount`: statistics
**Actions:**
- Edit profile (name + phone)
- Validate updates
- Call updateProfile() RPC
- Refresh data
- Sign out
- Subscribe to realtime updates
**Realtime:** Subscribe to wallet and transaction changes

#### **Admin Dashboard** (`/admin/dashboard`)
**Purpose:** System administration  
**Layout:**
- Metrics cards (users, balance, transactions, etc.)
- Search bar for users
- User list with details
- Recent transactions table
- Wallet adjustment modal (per user)
**Components:** Card, Input, Button, FeedbackBanner  
**State:**
- `metrics`: dashboard metrics object
- `users`: list of admin user rows
- `transactions`: recent transactions
- `search`: search query
- `selectedUserId`: selected user for adjustment
- `adjustmentAmount`, `adjustmentNote`: form fields
- `loading`, `refreshing`: state flags
- `feedback`: message
- `submittingAdjustment`: loading state
**Actions:**
- Check admin access (getAdminAccess)
- Load metrics
- Search users
- Load recent transactions
- Select user for adjustment
- Submit balance adjustment (adjustWalletBalance)
- Refresh data
**Access Control:** Redirects to home if not admin
**Desktop Layout:** Responsive for wider screens (1120px+)

#### **Transaction Detail Screen** (`/transaction/[id]`)
**Purpose:** View transaction details  
**Layout:**
- Transaction card (amount, direction, parties, timestamp)
- Transaction metadata (note, label, source)
- Related transactions (if bulk)
- Back/Activity button
- Pull-to-refresh
**Components:** Card, FeedbackBanner  
**State:**
- `item`: selected transaction
- `relatedItems`: related bulk transactions
- `loading`, `refreshing`: state flags
**Actions:**
- Load transaction by ID
- Load related transactions (if bulk)
- Subscribe to realtime updates
- Navigate back or to activity
**Route Params:** `id` (transaction UUID)
**Entry Points:**
- From notification tap
- From activity item tap
- From transaction detail link

---

## 12. RPC Functions

### User & Profile Functions

#### **bootstrap_current_user(profile_phone text = null)**
**Purpose:** Create user + wallet on first auth  
**Parameters:** `profile_phone`: Tunisian phone number  
**Returns:** `AppUser` (id, phone, name, created_at, is_system)  
**Logic:**
1. Verify authenticated
2. Get phone from parameter or auth metadata
3. Validate phone format (+216 format)
4. Check if phone already registered
5. Create or update user with that phone
6. Create wallet (0 balance) if not exists
7. Return user record
**Security:** `SECURITY DEFINER` - runs with elevated privileges  
**Errors:**
- 'Authentication required'
- 'Phone number is required'
- 'Use a valid Tunisian phone number'

#### **update_current_user_phone(new_phone text)**
**Purpose:** Change wallet phone  
**Parameters:** `new_phone`: New Tunisian phone  
**Returns:** `AppUser`  
**Logic:**
1. Verify authenticated
2. Normalize phone
3. Validate format
4. Check for conflicting user with same phone
5. Update user phone
6. Return updated user
**Errors:**
- 'Authentication required'
- 'Phone number is required'
- 'Use a valid Tunisian phone number'
- 'This phone number is already used by another wallet'

#### **update_current_user_name(new_name text)**
**Purpose:** Update wallet name  
**Parameters:** `new_name`: User name (2-40 chars)  
**Returns:** `AppUser`  
**Validation:** Name 2-40 characters  
**Errors:**
- 'Authentication required'
- 'Name is required'
- 'Name must be between 2 and 40 characters'

#### **update_current_user_profile(new_name text, new_phone text)**
**Purpose:** Update both name and phone atomically  
**Parameters:** 
- `new_name`: User name
- `new_phone`: User phone
**Returns:** `AppUser`  
**Logic:** Validates both fields, updates together  
**Errors:** Combined from individual validations

---

### Wallet Functions

#### **get_wallet_snapshot()**
**Purpose:** Get current wallet balance  
**Returns:** `{ balance: numeric }`  
**Logic:**
1. Get authenticated user ID
2. Query wallets table
3. Return balance
**Security:** User can only see own wallet (RLS)

#### **add_demo_funds(amount_to_add numeric = 100)**
**Purpose:** Top-up wallet with simulated funds  
**Parameters:** `amount_to_add`: Amount to add (default 100)  
**Returns:** `Wallet`  
**Logic:**
1. Verify wallet exists
2. Validate amount > 0 and ≤ 2 decimals
3. Add to wallet.balance
4. Create transaction (sender = self, receiver = self, source = 'topup_demo')
5. Create notification
6. Return updated wallet
**Side Effects:** 
- Updates wallet balance
- Creates transaction record
- Creates notification
**Errors:**
- 'Wallet not initialized'
- 'Amount must be greater than zero'
- 'Amount must use at most two decimal places'

---

### Money Transfer Functions

#### **send_money(recipient_phone text, transfer_amount numeric, transfer_note text = null, transfer_label text = null, transfer_source text = 'manual')**
**Purpose:** Send money to recipient (P2P transfer)  
**Parameters:**
- `recipient_phone`: Recipient's wallet phone
- `transfer_amount`: Amount to send
- `transfer_note`: Optional note (≤80 chars)
- `transfer_label`: Optional label (≤60 chars)
- `transfer_source`: Source type ('manual', 'qr', 'bulk')
**Returns:** `Transaction`  
**Logic:**
1. Verify sender authenticated
2. Normalize recipient phone
3. Validate phone format
4. Validate amount (> 0, ≤ 2 decimals, ≤ 5000 for demo)
5. Validate sender != recipient
6. Lock sender wallet row
7. Check sender balance ≥ amount
8. Lock recipient (or create if not exists)
9. Atomically:
   - Deduct from sender balance
   - Add to recipient balance
   - Create transaction record
10. Create notifications for both parties
11. Return transaction
**Atomic:** All-or-nothing; fails completely if any step fails  
**Side Effects:**
- Updates two wallets
- Creates transaction
- Creates two notifications
- May create recipient user + wallet
**Errors:**
- 'Wallet not initialized'
- 'Insufficient balance'
- 'Use a valid Tunisian phone number'
- 'You cannot send money to your own phone number'
- [Various validation errors]

#### **bulk_send_money(recipient_phones text[], transfer_amount numeric, transfer_note text = null, transfer_label text = null)**
**Purpose:** Send same amount to multiple recipients  
**Parameters:**
- `recipient_phones`: Array of phone numbers
- `transfer_amount`: Amount per recipient
- `transfer_note`: Optional note
- `transfer_label`: Optional label
**Returns:** `{ sent_count: int, total_amount: numeric, batch_id: uuid, first_transaction_id: uuid }`  
**Logic:**
1. Verify sender authenticated
2. Normalize all phones
3. Validate all phones
4. Check for duplicates (unique recipients)
5. Check no self-transfers
6. Calculate total = amount × count
7. Lock sender wallet
8. Check balance ≥ total
9. Deduct total from sender
10. For each recipient:
    - Create or fetch recipient user
    - Create or fetch recipient wallet
    - Add amount to wallet
    - Create transaction with bulk_batch_id
    - Create notification
11. Create summary notification for sender
12. Return stats
**Atomic:** All recipients processed or none  
**Batch ID:** Groups all related transactions  
**Side Effects:**
- Updates sender wallet once
- Updates each recipient wallet
- Creates N transactions + 1 summary
- Creates N + 1 notifications
- May create recipient users + wallets
**Errors:**
- 'Wallet not initialized'
- 'At least one recipient is required'
- 'Insufficient balance'
- 'Each bulk-send recipient must be unique'
- [Phone/amount validation errors]

---

### Activity & History Functions

#### **get_my_activity()**
**Purpose:** Get all transactions for current user  
**Returns:** `ActivityRow[]` with columns:
- `id, amount, direction, other_phone, other_name`
- `note, label, source, status`
- `bulk_batch_id, bulk_recipient_count, created_at`
**Logic:**
1. Get authenticated user ID
2. Query transactions where sender_id OR receiver_id = user_id
3. Determine direction (sent vs received)
4. Join with contacts for saved names
5. Fallback to user names if no contact
6. Return ordered by created_at DESC
**Joined Data:**
- Sender name (if receiver)
- Receiver name (if sender)
- Saved contact name (if exists, overrides user name)
**Security:** User can only see own transactions (RLS)

---

### Notification Functions

#### **get_my_notifications()**
**Purpose:** Get all notifications for current user  
**Returns:** `InboxNotification[]`  
**Columns:** id, transaction_id, bulk_batch_id, title, body, kind, is_read, created_at  
**Ordering:** created_at DESC  
**Security:** User can only see own notifications (RLS)

#### **mark_notification_read(notification_id uuid)**
**Purpose:** Mark single notification as read  
**Parameters:** `notification_id`: Notification UUID  
**Returns:** void  
**Logic:**
1. Get authenticated user
2. Update notification (set is_read = true)
3. Where notification.user_id = current_user AND id = notification_id

#### **mark_all_notifications_read()**
**Purpose:** Mark all notifications as read  
**Logic:**
1. Get authenticated user
2. Update all notifications (is_read = true)
3. Where user_id = current_user AND is_read = false

#### **get_unread_notification_count()**
**Purpose:** Get count of unread notifications  
**Returns:** `{ unread_count: bigint }`  
**Logic:** Count notifications where is_read = false for user

---

### Contact Functions

#### **upsert_contact(contact_name text, contact_phone text, contact_last_name text = null, contact_company text = null, contact_favorite boolean = false)**
**Purpose:** Add or update saved contact  
**Parameters:**
- `contact_name`: Contact name (2-40 chars, required)
- `contact_phone`: Contact phone (Tunisian format, required)
- `contact_last_name`: Last name (0-40 chars, optional)
- `contact_company`: Company (0-60 chars, optional)
- `contact_favorite`: Favorite flag (default false)
**Returns:** `Contact`  
**Logic:**
1. Get authenticated user
2. Normalize phone
3. Validate all fields
4. Check contact's phone is valid Tunisian format
5. Check phone is not user's own phone
6. Insert or update contact
7. On conflict (owner_id, phone): update values
8. Return contact
**Upsert Behavior:** If contact exists with same phone, update fields  
**Errors:**
- 'Contact phone is required'
- 'Contact name is required'
- 'Use a valid Tunisian phone number'
- [Field length errors]
- 'Your own wallet phone cannot be saved as a contact'

#### **get_my_contacts()**
**Purpose:** Get all saved contacts  
**Returns:** `ContactRow[]`  
**Ordering:** favorite DESC, name ASC, last_name ASC, created_at DESC  
**Security:** User can only see own contacts (RLS)

#### **delete_contact(target_contact_id uuid)**
**Purpose:** Delete saved contact  
**Parameters:** `target_contact_id`: Contact UUID  
**Logic:** Delete where id = target_contact_id AND owner_id = current_user

---

### Admin Functions

#### **is_current_admin()**
**Purpose:** Check if current user is admin  
**Returns:** `boolean`  
**Logic:** Check if auth.uid() exists in admin_users table  
**Errors:** None (returns false if not admin or not authenticated)

#### **require_admin()**
**Purpose:** Assert current user is admin (internal helper)  
**Returns:** `uuid` (auth.uid())  
**Logic:** 
1. Get auth.uid()
2. Call is_current_admin()
3. Raise exception if not admin
**Errors:**
- 'Authentication required'
- 'Admin access required'

#### **admin_get_dashboard_metrics()**
**Purpose:** System overview metrics  
**Returns:** `AdminDashboardMetrics`  
**Columns:**
- `total_users`: Count of non-system users
- `total_wallet_balance`: Sum of all wallets
- `total_transactions`: Count of all transactions
- `wallets_with_balance`: Count of wallets with balance > 0
- `transactions_today`: Count of transactions today
**Security:** Admin-only  
**Errors:** Raised if not admin

#### **admin_list_users(search_query text = null)**
**Purpose:** Search users  
**Parameters:** `search_query`: Optional search string (phone/name)  
**Returns:** `AdminUserRow[]`  
**Columns:**
- id, phone, name, balance
- transaction_count, last_transaction_at, created_at
**Logic:**
1. Check admin
2. If search_query: filter users by phone OR name contains query
3. Join with wallet for balance
4. Count transactions
5. Get last transaction timestamp
**Security:** Admin-only

#### **admin_get_recent_transactions(limit_count int = 25)**
**Purpose:** View recent transactions  
**Parameters:** `limit_count`: Max results  
**Returns:** `AdminRecentTransaction[]`  
**Columns:**
- id, amount, source, status, label, note, created_at
- sender_id, sender_phone, sender_name
- receiver_id, receiver_phone, receiver_name
**Logic:**
1. Check admin
2. Query transactions with sender/receiver info
3. Order by created_at DESC
4. Limit results
**Security:** Admin-only

#### **admin_adjust_wallet_balance(target_user_id uuid, adjustment_amount numeric, adjustment_note text = null)**
**Purpose:** Admin manually adjust user balance  
**Parameters:**
- `target_user_id`: User to adjust
- `adjustment_amount`: Amount to add/subtract (can be negative)
- `adjustment_note`: Reason for adjustment
**Returns:** `Transaction` (the adjustment record)  
**Logic:**
1. Check admin
2. Validate amount
3. Fetch target wallet (lock)
4. Calculate new balance
5. Check new balance ≥ 0 (if negative adjustment)
6. Update wallet
7. Create transaction (source = 'admin_adjustment')
8. Create notification for user
9. Return transaction
**Side Effects:**
- Updates target wallet
- Creates transaction record
- Creates notification
**Errors:**
- 'Admin access required'
- 'Insufficient balance' (if new balance < 0)
- [Amount validation]

---

## 13. Security Mechanisms

### Row Level Security (RLS)

#### **Policy: Users can read own profile**
```sql
FOR SELECT TO authenticated USING (id = auth.uid())
```
- User can only read their own users row

#### **Policy: Users can update own profile**
```sql
FOR UPDATE TO authenticated 
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid())
```
- User can only update their own data

#### **Policy: Users can view their wallet**
```sql
FOR SELECT TO authenticated USING (user_id = auth.uid())
```
- User can only see own wallet balance

#### **Policy: Users can view their transactions**
```sql
FOR SELECT TO authenticated 
  USING (sender_id = auth.uid() OR receiver_id = auth.uid())
```
- User can see transactions where they're sender or receiver

#### **Policy: Users can view/update their notifications**
```sql
FOR SELECT TO authenticated USING (user_id = auth.uid())
FOR UPDATE TO authenticated 
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid())
```
- User can see and mark own notifications

#### **Policy: Users can manage their contacts**
```sql
FOR SELECT TO authenticated USING (owner_id = auth.uid())
FOR ALL TO authenticated 
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid())
```
- User can see, add, edit, delete own contacts

### Role-Based Access Control

#### **Authenticated Users**
Granted execute on:
- `bootstrap_current_user(text)`
- `get_wallet_snapshot()`
- `add_demo_funds(numeric)`
- `send_money(...)`
- `bulk_send_money(...)`
- `get_my_activity()`
- `get_my_notifications()`
- `mark_notification_read(uuid)`
- `mark_all_notifications_read()`
- `get_unread_notification_count()`
- `update_current_user_phone(text)`
- `update_current_user_name(text)`
- `update_current_user_profile(text, text)`
- `upsert_contact(...)`
- `get_my_contacts()`
- `delete_contact(uuid)`
- `is_current_admin()`

#### **Admin Users**
Additional access to:
- `admin_get_dashboard_metrics()`
- `admin_list_users(text)`
- `admin_get_recent_transactions(int)`
- `admin_adjust_wallet_balance(...)`

### Security Definer Functions

All RPC functions use `SECURITY DEFINER` to run with schema owner privileges:
- Elevated privileges for sensitive operations
- Bypasses user's direct table access
- Enforces business rules in function logic
- RLS still applies when returning data

### Data Validation

**Phone Normalization:**
- Strip whitespace and special characters
- Accept multiple formats (+216, 00216, 8 digits)
- Convert to standard +216XXXXXXXX

**Amount Validation:**
- Must be positive (> 0)
- Max 2 decimal places: stored as numeric(12,3)
- Demo limit: 5000 TND
- Converted to decimal(12,2) on transfer

**Text Sanitization:**
- Trim whitespace
- Enforce max length in DB
- Special characters allowed (names, labels, notes)

**Database Constraints:**
- `balance >= 0` on wallets table
- `amount > 0` on transactions table
- NOT NULL enforced on required fields
- UNIQUE constraints on phone (users) and (owner_id, phone) (contacts)

### Session Management

**Supabase Auth:**
- OTP-based: no passwords for users (except admin)
- Email as identity
- JWT tokens in auth.users
- Session persisted to AsyncStorage

**Configuration:**
```typescript
auth: {
  autoRefreshToken: true,      // Auto-refresh before expiry
  detectSessionInUrl: false,     // Don't use URL params
  persistSession: true,          // Save to AsyncStorage
  storage: AsyncStorage          // Custom storage adapter
}
```

**Monitoring:**
- `onAuthStateChange` listener tracks session state
- Automatic profile sync on state changes
- Graceful degradation if Supabase unavailable

---

## 14. Use Cases

### Use Case 1: New User Onboarding
**Actor:** End User  
**Precondition:** App installed, no session  
**Main Flow:**
1. User opens app → redirect to /login
2. User enters email → click "Send OTP"
3. System sends OTP email
4. User receives email with 6-8 digit code
5. User enters code → click "Verify code"
6. System validates OTP
7. User redirected to /complete-profile
8. User enters name + phone number
9. User clicks "Continue"
10. System creates user + wallet (0 balance)
11. User redirected to /home (wallet dashboard)
**Postcondition:** User has wallet with 0 TND balance, ready to receive money

### Use Case 2: Send Money (P2P)
**Actor:** End User (Sender)  
**Precondition:** User authenticated, wallet has balance ≥ amount  
**Main Flow:**
1. User navigates to /send
2. User enters recipient phone number
3. User enters amount
4. User optionally enters note/label
5. User clicks "Send Money"
6. System validates inputs:
   - Phone is valid Tunisian format
   - Amount > 0, ≤ 5000, ≤ 2 decimals
   - Sender balance ≥ amount
7. System shows preview balance
8. System opens confirmation modal
9. User confirms transfer
10. System atomically:
    - Deducts amount from sender balance
    - Adds amount to recipient balance (creates if needed)
    - Creates transaction record
    - Creates notifications for both parties
11. System shows success message
12. Activity updated in real-time
**Postcondition:** Money transferred, both parties notified

### Use Case 3: Receive Money
**Actor:** End User (Recipient)  
**Precondition:** Another user sends money to recipient's phone  
**Main Flow:**
1. User has wallet (registered)
2. Sender executes send_money() with recipient's phone
3. System checks recipient exists
4. If not, creates recipient user + wallet
5. System adds amount to recipient wallet
6. System creates transaction record
7. System creates "money_received" notification
8. Recipient receives push notification (if app installed)
9. Recipient sees wallet balance updated in real-time
10. Recipient can see transaction in /activity
**Postcondition:** Money appears in recipient wallet, notification sent

### Use Case 4: Add Demo Funds (Top-up)
**Actor:** End User (Testing)  
**Precondition:** User authenticated, wallet exists  
**Main Flow:**
1. User navigates to /home
2. User clicks "Top Up Wallet" button
3. System opens modal with amount input
4. User enters amount (default 100, editable)
5. User clicks "Top Up"
6. System validates amount
7. System calls add_demo_funds(amount)
8. System atomically:
    - Adds amount to wallet balance
    - Creates transaction (sender = self, receiver = self, source = 'topup_demo')
    - Creates notification
9. System shows success message
10. Balance updated immediately
**Postcondition:** Wallet balance increased by amount

### Use Case 5: Save Contact
**Actor:** End User  
**Precondition:** User authenticated  
**Main Flow:**
1. User navigates to /contacts
2. User clicks "Add Contact"
3. System opens contact form
4. User enters:
   - Name (required, 2-40 chars)
   - Phone (required, Tunisian format)
   - Last name (optional)
   - Company (optional)
5. User toggles favorite (optional)
6. User clicks "Save Contact"
7. System validates inputs
8. System calls upsert_contact()
9. If phone not saved: creates contact
10. If phone exists: updates contact (merge)
11. System shows success
**Postcondition:** Contact saved/updated in database

### Use Case 6: Bulk Send to Multiple Contacts
**Actor:** End User  
**Precondition:** User authenticated, wallet has balance ≥ (amount × recipients), contacts saved  
**Main Flow:**
1. User navigates to /contacts
2. User enters search query (optional)
3. User selects multiple contacts (checkboxes)
4. User clicks "Send to Selected"
5. System opens bulk send form
6. User enters amount
7. User optionally enters note
8. User clicks "Confirm Send"
9. System validates:
   - Each recipient is unique
   - No self-recipients
   - Sufficient balance for total
10. System calls bulk_send_money() with all recipients
11. System atomically sends to each recipient:
    - Creates transaction for each
    - Updates each recipient wallet
    - Creates individual notifications
12. System creates summary notification for sender
13. System shows success
**Postcondition:** Each recipient received money, all notified, batch ID groups transactions

### Use Case 7: Generate & Scan Payment Request QR
**Actor:** User A (Generator), User B (Scanner)  
**Precondition:** Both users authenticated  
**Main Flow:**
1. User A navigates to /send → Receive tab
2. User A enters amount (required)
3. User A enters payment label (required, e.g., "Lunch money")
4. User A clicks "Generate QR"
5. System creates QR payload: `tunicash-pay:{phone, amount, label}`
6. System displays QR code (scannable)
7. User A shows QR to User B
8. User B navigates to /send → Send tab
9. User B clicks QR scanner icon
10. System requests camera permission
11. User B scans QR code
12. System parses QR payload
13. System validates QR data (format, amount, label)
14. System populates send form:
    - Recipient phone (from QR)
    - Amount (from QR)
    - Payment label (from QR)
15. User B reviews and clicks "Send Money"
16. Proceeds as normal send flow
**Postcondition:** Money sent via QR-initiated transfer

### Use Case 8: View Activity History
**Actor:** End User  
**Precondition:** User authenticated, has transactions  
**Main Flow:**
1. User navigates to /activity
2. System loads user's transactions (get_my_activity())
3. System displays:
   - Total sent (sum of sent transactions)
   - Total received (sum of received)
   - Grouped transactions (bulk grouped by batch_id)
   - Filter chips (all/sent/received)
4. User clicks filter chip
5. System re-filters and displays
6. User can click on transaction
7. Navigates to /transaction/[id] for details
8. User pulls to refresh
9. System reloads activity from DB + updates realtime
**Postcondition:** User views transaction history with filters applied

### Use Case 9: Receive & Mark Notifications as Read
**Actor:** End User  
**Precondition:** User has unread notifications  
**Main Flow:**
1. Money transfer occurs, notification created
2. User sees push notification (if app in background)
3. User opens app → /inbox screen
4. System displays unread notification count
5. System lists notifications (recent first)
6. User clicks on notification
7. System marks as read
8. System navigates to /transaction/[id]
9. Alternatively, user clicks "Mark all read"
10. System marks all notifications as read
**Postcondition:** Notifications marked as read, UI updated

### Use Case 10: Admin View Dashboard
**Actor:** Admin User  
**Precondition:** Admin authenticated, admin_users record exists  
**Main Flow:**
1. Admin user logs in with email + password
2. System checks is_current_admin()
3. If admin, redirects to /admin/dashboard
4. System loads metrics:
   - Total users
   - Total wallet balance
   - Total transactions
   - Wallets with balance
   - Transactions today
5. System displays recent transactions
6. Admin enters search query (phone/name)
7. System filters users (admin_list_users)
8. Admin clicks on user
9. System shows user details (phone, balance, transaction count)
10. Admin enters adjustment amount
11. Admin clicks "Adjust Balance"
12. System calls admin_adjust_wallet_balance()
13. System creates adjustment transaction (source = 'admin_adjustment')
14. System creates notification for user
15. Admin sees success message
**Postcondition:** User wallet adjusted, transaction recorded, user notified

---

## 15. Class Diagram Entities

### Entity: User
```
┌─────────────────────────────────┐
│          User                   │
├─────────────────────────────────┤
│ id: uuid (PK)                   │
│ phone: string (unique)          │
│ name: string | null             │
│ created_at: timestamp           │
│ is_system: boolean = false      │
├─────────────────────────────────┤
│ Methods (RPC):                  │
│ + bootstrap()                   │
│ + updatePhone()                 │
│ + updateName()                  │
│ + updateProfile()               │
├─────────────────────────────────┤
│ Relationships:                  │
│ + wallet: Wallet (1:1)          │
│ + contacts: Contact[] (1:M)     │
│ + sent: Transaction[] (1:M)     │
│ + received: Transaction[] (1:M) │
│ + notifications: Notif[] (1:M)  │
└─────────────────────────────────┘
```

### Entity: Wallet
```
┌──────────────────────────────────┐
│          Wallet                  │
├──────────────────────────────────┤
│ id: uuid (PK)                    │
│ user_id: uuid (FK, unique)       │
│ balance: numeric(12,3) ≥ 0       │
├──────────────────────────────────┤
│ Methods (RPC):                   │
│ + getSnapshot(): Promise<num>    │
│ + addFunds(amount)               │
├──────────────────────────────────┤
│ Relationships:                   │
│ + user: User (1:1)               │
│ + transactions: Txn[] (implicit) │
└──────────────────────────────────┘
```

### Entity: Transaction
```
┌───────────────────────────────────┐
│       Transaction                 │
├───────────────────────────────────┤
│ id: uuid (PK)                     │
│ sender_id: uuid (FK)              │
│ receiver_id: uuid (FK)            │
│ amount: numeric(12,3) > 0         │
│ note: string | null (≤80)         │
│ label: string | null (≤60)        │
│ source: enum                      │
│ status: 'completed'               │
│ bulk_batch_id: uuid | null        │
│ bulk_recipient_count: int | null  │
│ created_at: timestamp             │
├───────────────────────────────────┤
│ Properties (calculated):          │
│ + direction: 'sent' | 'received'  │
│ + otherParty: User                │
│ + isGrouped: boolean              │
├───────────────────────────────────┤
│ Relationships:                    │
│ + sender: User (M:1)              │
│ + receiver: User (M:1)            │
│ + notifications: Notif[] (1:M)    │
│ + bulkGroup: Txn[] (grouped)      │
└───────────────────────────────────┘
```

### Entity: Contact
```
┌──────────────────────────────────────┐
│          Contact                     │
├──────────────────────────────────────┤
│ id: uuid (PK)                        │
│ owner_id: uuid (FK)                  │
│ phone: string (Tunisian format)      │
│ name: string (2-40 chars)            │
│ last_name: string | null (≤40)       │
│ company: string | null (≤60)         │
│ favorite: boolean = false            │
│ created_at: timestamp                │
├──────────────────────────────────────┤
│ Unique Constraint:                   │
│ + (owner_id, phone)                  │
├──────────────────────────────────────┤
│ Methods (RPC):                       │
│ + save()                             │
│ + delete()                           │
│ + getAll(): Contact[]                │
├──────────────────────────────────────┤
│ Relationships:                       │
│ + owner: User (M:1)                  │
└──────────────────────────────────────┘
```

### Entity: Notification
```
┌─────────────────────────────────────┐
│        Notification                 │
├─────────────────────────────────────┤
│ id: uuid (PK)                       │
│ user_id: uuid (FK)                  │
│ transaction_id: uuid | null (FK)    │
│ bulk_batch_id: uuid | null          │
│ title: string                       │
│ body: string                        │
│ kind: enum                          │
│ is_read: boolean = false            │
│ created_at: timestamp               │
├─────────────────────────────────────┤
│ Kinds:                              │
│ + 'money_received'                  │
│ + 'money_sent'                      │
│ + 'bulk_sent'                       │
├─────────────────────────────────────┤
│ Methods (RPC):                      │
│ + markRead()                        │
│ + markAllRead()                     │
│ + getUnreadCount()                  │
├─────────────────────────────────────┤
│ Relationships:                      │
│ + user: User (M:1)                  │
│ + transaction: Transaction (M:1)    │
└─────────────────────────────────────┘
```

### Entity: AdminUser
```
┌──────────────────────────────────┐
│        AdminUser                 │
├──────────────────────────────────┤
│ user_id: uuid (PK/FK)            │
│ email: string (unique)           │
│ created_at: timestamp            │
├──────────────────────────────────┤
│ Methods (RPC):                   │
│ + checkAccess(): boolean         │
│ + getDashboard(): Metrics        │
│ + listUsers(): AdminUserRow[]    │
│ + getTransactions(): Txn[]       │
│ + adjustBalance()                │
├──────────────────────────────────┤
│ Relationships:                   │
│ + user: User (1:1)               │
└──────────────────────────────────┘
```

---

## 16. Sequence Diagram Flows

### Flow 1: Complete Money Transfer

```
User A                Send Money              Supabase DB           User B
   │                   (RPC)                    │                    │
   │─ Enter phone     ─────────────────────────>│                    │
   │ + amount         send_money()              │                    │
   │ + note           │                         │                    │
   │                  ├─ Validate phone        │                    │
   │                  ├─ Validate amount       │                    │
   │                  ├─ Lock sender wallet    │                    │
   │                  ├─ Check balance ≥ amt   │                    │
   │                  │                        │                    │
   │                  ├─ Lock/create receiver  │                    │
   │                  │                        │                    │
   │                  ├─ Deduct from sender    │                    │
   │                  ├─ Add to receiver       │                    │
   │                  ├─ Create transaction    │                    │
   │                  │                        │                    │
   │                  ├─ Create notif (A)      │                    │
   │                  ├─ Create notif (B)      │                    │
   │                  │                        │                    │
   │<─ Success ───────┤                        │                    │
   │                  │                        │                    │
   │                  │                  [Realtime] ─────────────> │ Wallet updated
   │                  │                        │                    │ Notification received
   │                  │                        │                    │
   │ (Realtime sub)   │                        │                    │
   │ Balance updated  │                        │                    │
   └──────────────────┴────────────────────────┴────────────────────┘
```

### Flow 2: QR Code Payment Request & Scan

```
User A (Merchant)      QR Generation         User B (Payer)       Send Money RPC
   │                       │                        │                    │
   │─ Payment label        │                        │                    │
   │  + amount             │                        │                    │
   │─ Generate QR ────────>│                        │                    │
   │                       ├─ Build payload        │                    │
   │                       ├─ Encode QR            │                    │
   │<─ QR displayed ───────┤                        │                    │
   │                       │                        │                    │
   │ (Shows to User B)     │                        │                    │
   │                       │                        │─ Camera scan ─────>│
   │                       │                        │  (QR code)         │
   │                       │                        ├─ Decode QR        │
   │                       │                        ├─ Parse payload    │
   │                       │                        │                    │
   │                       │                        │─ Confirm transfer >│
   │                       │                        │  (sender, amt)     │
   │                       │                        │                    │
   │                       │                        │<─ Success ─────────┤
   │                       │                        │                    │
   │<─────────── [Realtime Notification] ─────────>│                    │
   │  Money received       │                        │  (via inbox)       │
   └──────────────────────┴────────────────────────┴────────────────────┘
```

### Flow 3: Bulk Send to Contacts

```
User A                Bulk Send RPC          Supabase DB          Recipients (B, C, D)
   │                    │                      │                    │
   │─ Select contacts   │                      │                    │
   │  + amount          │                      │                    │
   │─ Bulk send ────────>│                      │                    │
   │ (phones: B,C,D)    │                      │                    │
   │                    │                      │                    │
   │                    ├─ Validate all phones│                    │
   │                    ├─ Check uniqueness   │                    │
   │                    ├─ Lock sender wallet │                    │
   │                    ├─ Check total balance│                    │
   │                    │                      │                    │
   │                    ├─ Deduct total       │                    │
   │                    │                      │                    │
   │                    ├─ For each recipient:│                    │
   │                    │  ├─ Fetch/create   │────────────────────>│
   │                    │  ├─ Update wallet   │    Add to wallet    │
   │                    │  ├─ Create txn      │                    │
   │                    │  └─ Notify          │    Notification     │
   │                    │                      │    (individual)     │
   │                    │                      │                    │
   │                    ├─ Create summary notif                     │
   │<─ Success + stats ─┤                      │                    │
   │ (sent_count, etc)  │                      │                    │
   │                    │                      │    [Realtime]      │
   │                    │                      │<───────────────────│
   │                    │                      │    (B, C, D)       │
   │ Balance updated    │                      │                    │
   └──────────────────┬─┴──────────────────────┴────────────────────┘
                      │
              Summary notification to A
```

### Flow 4: Admin Adjust Wallet Balance

```
Admin                  Admin Adjust RPC      Supabase DB           Target User
   │                      │                    │                    │
   │─ Search user ──────>│                    │                    │
   │ (phone/name)        │─ admin_list_users  │                    │
   │<─ User list ────────┤                    │                    │
   │                     │                    │                    │
   │─ Select user       │                    │                    │
   │  + adjustment amt  │                    │                    │
   │─ Adjust balance ──>│                    │                    │
   │                    ├─ Check admin       │                    │
   │                    ├─ Lock wallet       │                    │
   │                    ├─ Calculate new bal │                    │
   │                    ├─ Validate ≥ 0      │                    │
   │                    ├─ Update wallet     │────────────────────>│
   │                    ├─ Create txn        │  Balance changed     │
   │                    │  (admin_adjustment)│                    │
   │                    ├─ Create notif      │  Notification       │
   │                    │                    │  (admin adjusted)    │
   │<─ Success ─────────┤                    │                    │
   │                    │                    │                    │
   │ (Updates in list)  │                    │    [Realtime]       │
   │                    │                    │<───────────────────│
   │                    │                    │  Wallet/Activity    │
   └──────────────────┬─┴────────────────────┴────────────────────┘
```

---

## 17. System Architecture

### High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Mobile App (React Native)                   │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ UI Layer (Screens & Components)                             │  │
│  │ ├─ Auth Screens (login, complete-profile)                  │  │
│  │ ├─ Tab Navigation (home, send, contacts, activity, inbox)  │  │
│  │ ├─ Admin Dashboard                                          │  │
│  │ └─ Reusable Components (Button, Input, Card, etc)          │  │
│  └──────────────────────────────────────────────────────────────┘  │
│           │                                                         │
│           ↓                                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ State Management Layer (React Context)                      │  │
│  │ ├─ AuthContext (session, user, auth methods)               │  │
│  │ └─ Component local state (React useState)                   │  │
│  └──────────────────────────────────────────────────────────────┘  │
│           │                                                         │
│           ↓                                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ Business Logic Layer (lib/)                                 │  │
│  │ ├─ auth.ts (AuthProvider, ensureProfile, RPC calls)        │  │
│  │ ├─ wallet.ts (sendMoney, getActivity, realtime subs)       │  │
│  │ ├─ admin.ts (admin functions)                              │  │
│  │ ├─ utils.ts (validation, formatting, helpers)              │  │
│  │ └─ notifications.ts (push notification setup)              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│           │                                                         │
│           ↓                                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ Supabase SDK Layer                                          │  │
│  │ ├─ Auth: signInWithOtp, verifyOtp, signOut, etc           │  │
│  │ ├─ RPC: supabase.rpc() calls to PL/pgSQL functions        │  │
│  │ ├─ Realtime: Channel subscriptions to tables              │  │
│  │ └─ Storage: AsyncStorage for session persistence          │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
         │
         │ HTTPS + WebSocket
         │
┌─────────┴──────────────────────────────────────────────────────────┐
│                         Supabase Backend                            │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ Authentication Service                                      │  │
│  │ ├─ OTP email (nodemailer or SendGrid)                      │  │
│  │ ├─ JWT token generation & validation                       │  │
│  │ ├─ Session management                                       │  │
│  │ └─ Password auth (admin only)                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│           │                                                         │
│           ↓                                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ Realtime Service (PostgreSQL Pub/Sub)                       │  │
│  │ ├─ Listens on table changes (wallets, transactions, etc)    │  │
│  │ ├─ Broadcasts to subscribed clients via WebSocket          │  │
│  │ └─ 1-2 second latency                                       │  │
│  └──────────────────────────────────────────────────────────────┘  │
│           │                                                         │
│           ↓                                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ RPC Functions Layer (PL/pgSQL)                              │  │
│  │ ├─ User functions (bootstrap, updateProfile, etc)          │  │
│  │ ├─ Wallet functions (getSnapshot, addFunds)                │  │
│  │ ├─ Transaction functions (sendMoney, bulkSend)             │  │
│  │ ├─ Activity functions (getActivity, getNotifications)      │  │
│  │ ├─ Contact functions (upsert, delete, getContacts)         │  │
│  │ └─ Admin functions (metrics, search, adjust)               │  │
│  └──────────────────────────────────────────────────────────────┘  │
│           │                                                         │
│           ↓                                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │ Database Layer (PostgreSQL)                                 │  │
│  │ ├─ users (wallet identity)                                 │  │
│  │ ├─ wallets (balance)                                       │  │
│  │ ├─ transactions (immutable records)                        │  │
│  │ ├─ contacts (saved contact lists)                          │  │
│  │ ├─ notifications (messages)                                │  │
│  │ ├─ admin_users (access control)                            │  │
│  │ ├─ Row Level Security (RLS policies)                       │  │
│  │ ├─ Indexes (performance optimization)                      │  │
│  │ └─ Constraints (data integrity)                            │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

### Data Flow Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│ User Action (e.g., Send Money)                                  │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│ Frontend Validation (lib/utils.ts)                              │
│ ├─ Phone normalization & validation                            │
│ ├─ Amount validation (> 0, ≤ 2 decimals, ≤ 5000)              │
│ ├─ Balance check (preview)                                      │
│ └─ Text field validation (note, label)                         │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│ RPC Call Invocation (lib/wallet.ts)                             │
│ await supabase.rpc('send_money', {                              │
│   recipient_phone,                                              │
│   transfer_amount,                                              │
│   transfer_note,                                                │
│   transfer_label,                                               │
│   transfer_source                                               │
│ })                                                              │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓ HTTPS
┌─────────────────────────────────────────────────────────────────┐
│ Supabase RPC Handler (PostgreSQL send_money function)           │
│ ├─ Auth verification (auth.uid())                              │
│ ├─ Input validation (re-validate server-side)                  │
│ ├─ Phone format validation                                      │
│ ├─ Amount range validation                                      │
│ └─ Self-transfer check                                          │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│ Database Locking & Balance Check                                │
│ ├─ SELECT ... FROM wallets WHERE user_id=? FOR UPDATE          │
│ ├─ Atomic balance check (balance >= amount)                    │
│ └─ Lock prevents race conditions                                │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│ Recipient Handling                                              │
│ ├─ Check if recipient exists                                    │
│ ├─ Create user if not (auto-creation)                          │
│ ├─ Create wallet if not (0 balance)                            │
│ └─ Lock recipient wallet row                                    │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│ Atomic Transaction (All-or-Nothing)                             │
│ ├─ UPDATE wallets SET balance = balance - amount (sender)      │
│ ├─ UPDATE wallets SET balance = balance + amount (receiver)    │
│ ├─ INSERT INTO transactions (...)                              │
│ └─ If any step fails: ROLLBACK everything                      │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│ Notification Generation                                         │
│ ├─ INSERT INTO notifications (user_id = receiver)              │
│ └─ INSERT INTO notifications (user_id = sender)                │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│ Realtime Broadcasting (PostgreSQL Pub/Sub)                      │
│ ├─ wallets table change detected                                │
│ ├─ transactions table change detected                           │
│ └─ Broadcast to all subscribed clients                          │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓ WebSocket
┌─────────────────────────────────────────────────────────────────┐
│ Frontend Realtime Update                                        │
│ ├─ subscribeToWalletRealtime() listener triggered              │
│ ├─ UI re-renders with new balance                              │
│ ├─ Activity list updated with new transaction                  │
│ └─ Notifications UI updated                                     │
└─────────────────────────────────────────────────────────────────┘
```

### Deployment Architecture

```
┌──────────────────────────────────────────────────────────────┐
│ User Device (Mobile - iOS/Android via Expo)                  │
│ ├─ React Native App (Expo managed build)                    │
│ ├─ Local Storage (AsyncStorage for session)                 │
│ └─ Expo SDK (camera, contacts, notifications)              │
└────┬─────────────────────────────────────────────────────────┘
     │
     │ HTTPS + WSS (Secure WebSocket)
     │
┌────┴─────────────────────────────────────────────────────────┐
│ Supabase Cloud (Managed Service)                             │
│ ├─ Auth: Supabase Auth (hosted)                             │
│ ├─ Database: PostgreSQL 14+ (managed)                        │
│ ├─ Realtime: Realtime Server (WebSocket)                    │
│ ├─ API: PostgREST + RPC (auto-generated API)                │
│ └─ Storage: S3-compatible object storage (optional)          │
└──────────────────────────────────────────────────────────────┘
```

---

## 18. Important Implementation Details

### 1. Phone Number Normalization

**Challenge:** Users enter phone numbers in various formats.  
**Solution:** `normalize_phone()` function (SQL + TypeScript mirror)

```sql
-- SQL version (Supabase)
CREATE FUNCTION normalize_phone(input text)
RETURNS text AS $$
  SELECT regexp_replace(trim(input), '[^0-9+]', '', 'g')
$$;
```

```typescript
// TypeScript version (frontend)
export function normalizePhone(input: string) {
  const compact = input.replace(/[^\d+]/g, "");
  if (compact.startsWith("+")) return compact;
  if (compact.startsWith("00")) return `+${compact.slice(2)}`;
  const digitsOnly = compact.replace(/\D/g, "");
  if (digitsOnly.startsWith("216")) return `+${digitsOnly}`;
  return `${TUNISIA_DIAL_CODE}${digitsOnly}`;
}
```

**Accepted Formats:**
- `+21612345678` → `+21612345678`
- `00216 12 345 678` → `+21612345678`
- `216 12 345 678` → `+21612345678`
- `12 345 678` → `+21612345678`

### 2. Atomic Transaction Processing

**Challenge:** Prevent race conditions and balance inconsistencies.  
**Solution:** PostgreSQL locking + atomic updates

```sql
-- Lock sender wallet
SELECT * FROM wallets WHERE user_id = ? FOR UPDATE;

-- Verify balance
IF balance < transfer_amount THEN
  RAISE EXCEPTION 'Insufficient balance';
END IF;

-- Atomic updates (no interleaving)
UPDATE wallets SET balance = balance - transfer_amount WHERE id = sender_id;
UPDATE wallets SET balance = balance + transfer_amount WHERE id = receiver_id;
INSERT INTO transactions (...);
```

**Key Guarantees:**
- No race conditions: `FOR UPDATE` locks row
- All-or-nothing: Single transaction
- Consistent state: Both wallets updated atomically

### 3. Bulk Send with Batch ID

**Challenge:** Group related transactions and send to multiple recipients.  
**Solution:** Batch ID + loop with individual notifications

```sql
CREATE batch_id := gen_random_uuid();

FOR normalized_phone IN SELECT DISTINCT phone FROM unnest(recipients) LOOP
  -- For each recipient:
  -- 1. Fetch/create user
  -- 2. Fetch/create wallet
  -- 3. Add funds to wallet
  -- 4. Create transaction with batch_id
  -- 5. Create individual notification
END LOOP;

-- Create summary notification for sender
INSERT INTO notifications (..., bulk_batch_id = batch_id, ...);
```

**Frontend Grouping:**
```typescript
// Group transactions by bulk_batch_id
const grouped = new Map<string, ActivityHistoryItem>();
for (const item of items) {
  if (item.source === "bulk" && item.bulk_batch_id) {
    const existing = grouped.get(item.bulk_batch_id);
    if (existing) {
      existing.amount += item.amount;
      existing.grouped_recipients.push(item);
    } else {
      grouped.set(item.bulk_batch_id, item);
    }
  }
}
```

### 4. Realtime Subscriptions

**Challenge:** Keep UI in sync with database.  
**Solution:** PostgreSQL Pub/Sub + Supabase Realtime client

```typescript
export function subscribeToWalletRealtime(
  channelName: string,
  onChange: () => void,
  userId?: string
) {
  const client = supabase;
  const channel = client
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",           // INSERT, UPDATE, DELETE
        schema: "public",
        table: "wallets",
        ...(userId ? { filter: `user_id=eq.${userId}` } : {})
      },
      onChange
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "transactions"
      },
      onChange
    )
    .subscribe();

  return () => void client.removeChannel(channel);
}
```

**Subscription Lifecycle:**
1. Component mounts → Subscribe to channel
2. Database change → PostgreSQL broadcasts event
3. Client receives event → Call onChange callback
4. Callback refetches data → UI re-renders
5. Component unmounts → Unsubscribe (cleanup)

### 5. RLS Policies with User Isolation

**Challenge:** Prevent users from accessing other users' data.  
**Solution:** Row Level Security (RLS) policies

```sql
-- Users can only read own profile
CREATE POLICY "Users can read own profile" ON users
  FOR SELECT TO authenticated
  USING (id = auth.uid());

-- Users can only see transactions where they're involved
CREATE POLICY "Users can view their transactions" ON transactions
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR receiver_id = auth.uid());

-- Combined with SECURITY DEFINER on RPC functions
-- Functions run with elevated privilege but return only filtered data
```

**Query Example:**
```typescript
// Frontend calls:
const { data } = await supabase.rpc('get_my_activity');

// Supabase executes:
-- 1. Authenticates user (auth.uid())
-- 2. Runs RPC function (SECURITY DEFINER)
-- 3. Filters results by RLS policy (sender_id OR receiver_id = user_id)
-- 4. Returns only user's transactions
```

### 6. Frontend Validation vs Backend Validation

**Frontend (lib/utils.ts):**
- Immediate feedback to user
- Prevents unnecessary RPC calls
- Regex validation for format

**Backend (PostgreSQL):**
- Definitive business rules
- Prevent bypasses (direct API calls)
- Database constraints enforce rules

**Example (Amount Validation):**

```typescript
// Frontend
export function validateTransferAmount(input: string) {
  if (parsed > 5000) return "Demo limit 5000 TND";
  if (!/^\d+(\.\d{1,2})?$/.test(input)) 
    return "Max 2 decimal places";
}

-- Backend
IF transfer_amount > 5000 THEN
  RAISE EXCEPTION 'Demo limit exceeded';
END IF;
IF transfer_amount <> round(transfer_amount, 2) THEN
  RAISE EXCEPTION 'Invalid amount precision';
END IF;
```

### 7. Admin System User

**Challenge:** Admin needs to make adjustments without a personal wallet.  
**Solution:** System user with is_system flag

```sql
-- System user (auto-created)
INSERT INTO users (id, phone, name, is_system)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  '__ADMIN_SYSTEM__',
  'Admin System',
  true
);

-- Excluded from user counts
SELECT COUNT(*) FROM users WHERE NOT is_system;

-- Shows "Admin" in activity for admin adjustments
CASE WHEN source = 'admin_adjustment' THEN 'Admin'
     ELSE sender.name END AS other_name
```

### 8. Contact Upsert Strategy

**Challenge:** Save contacts without duplicates.  
**Solution:** PostgreSQL UPSERT (ON CONFLICT)

```sql
INSERT INTO contacts (owner_id, phone, name, last_name, company, favorite)
VALUES (?, ?, ?, ?, ?, ?)
ON CONFLICT (owner_id, phone)
DO UPDATE SET
  name = excluded.name,
  last_name = excluded.last_name,
  company = excluded.company,
  favorite = excluded.favorite;
```

**Behavior:**
- Same (owner, phone) → Updates fields (merge)
- New (owner, phone) → Inserts (add)
- No duplicates due to unique constraint

### 9. Realtime Notification Auto-Read

**Challenge:** Mark notifications as user views them.  
**Flow:**

```typescript
// Inbox screen loads
const [items, setItems] = useState<InboxNotification[]>([]);

// User clicks notification
const handleOpenNotification = async (item: InboxNotification) => {
  if (!item.is_read) {
    // Mark as read
    await markNotificationRead(item.id);
    // Update local state
    setItems(current =>
      current.map(entry =>
        entry.id === item.id ? { ...entry, is_read: true } : entry
      )
    );
  }
  // Navigate to transaction
  router.push({ pathname: "/transaction/[id]", params: { id: item.transaction_id } });
};
```

### 10. Balance Preview During Send

**Challenge:** Show preview of balance after transfer.  
**Solution:** Client-side calculation (optimistic update)

```typescript
// Send screen
const [amount, setAmount] = useState("");
const [currentBalance, setCurrentBalance] = useState(0);
const [previewBalance, setPreviewBalance] = useState<number | null>(null);

useEffect(() => {
  const parsedAmount = Number(amount);
  if (!amount || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    setPreviewBalance(null);
    return;
  }
  setPreviewBalance(Math.max(currentBalance - parsedAmount, 0));
}, [amount, currentBalance]);

// In form:
// Current balance: {formatCurrency(currentBalance)}
// After transfer: {formatCurrency(previewBalance)}
```

---

## 19. Uncertain or Missing Information

The following aspects have limited documentation or implementation visibility:

1. **Error Handling Gaps**
   - UNCERTAIN: Specific retry logic for network failures
   - UNCERTAIN: Timeout configurations for RPC calls
   - NOT IMPLEMENTED: Offline mode (would need local queue)

2. **Performance Metrics**
   - UNCERTAIN: Actual response times (no load testing data)
   - UNCERTAIN: Database query plans and optimization
   - UNCERTAIN: Realtime message latency in production

3. **Admin Authentication**
   - UNCERTAIN: How admin email/password is initially set
   - UNCERTAIN: Password reset flow for admin
   - UNCERTAIN: Multi-factor authentication support

4. **Scalability**
   - UNCERTAIN: Tested user limit (claims 10,000+)
   - UNCERTAIN: Transaction throughput capacity
   - UNCERTAIN: Realtime connection limit

5. **Data Retention**
   - UNCERTAIN: Transaction deletion policy
   - UNCERTAIN: Notification archival/deletion
   - UNCERTAIN: User data deletion (GDPR)

6. **API Rate Limiting**
   - UNCERTAIN: RPC call rate limits
   - UNCERTAIN: Auth rate limits (OTP brute-force protection)
   - UNCERTAIN: Realtime connection limits

7. **Notification Delivery**
   - UNCERTAIN: Push notification provider (Firebase Cloud Messaging, APNs)
   - UNCERTAIN: Notification delivery guarantees
   - UNCERTAIN: Deep link handling for notifications

8. **QR Code**
   - UNCERTAIN: QR code size/format details
   - UNCERTAIN: Validity duration of generated QR codes
   - UNCERTAIN: Malicious QR code detection

9. **Currency & Localization**
   - UNCERTAIN: Multiple currency support (hardcoded TND)
   - UNCERTAIN: Localization beyond en-GB date format
   - UNCERTAIN: RTL language support

10. **Testing Coverage**
    - UNCERTAIN: Unit test coverage percentage
    - UNCERTAIN: Integration test suite
    - UNCERTAIN: E2E test specifications

11. **Deployment**
    - UNCERTAIN: CI/CD pipeline details
    - UNCERTAIN: Development/staging/production environments
    - UNCERTAIN: Monitoring and alerting setup

12. **External Dependencies**
    - NOT MENTIONED: Analytics/tracking implementation
    - NOT MENTIONED: Crash reporting (Sentry, etc)
    - NOT MENTIONED: Feature flags system

---

## 20. Conclusion

This **Tunisian E-Wallet & P2P Payment System** is a well-architected React Native application implementing a closed-loop wallet simulation. The application demonstrates:

### Strengths
- **Clean Architecture:** Clear separation between UI, business logic, and data layers
- **Type Safety:** Full TypeScript with strict mode
- **Data Integrity:** Atomic transactions, RLS policies, database constraints
- **Real-time UX:** WebSocket-based balance and notification updates
- **Comprehensive Validation:** Both frontend and backend validation
- **Security:** OTP auth, RLS, SECURITY DEFINER functions, admin access control
- **Scalability:** Indexed queries, batch operations, efficient RPC design

### Key Technical Achievements
1. Atomic money transfers with zero race conditions
2. Automatic recipient user creation on first transfer
3. Bulk send with grouped transactions and batch notifications
4. Real-time balance updates via PostgreSQL Pub/Sub
5. QR code payment request generation and scanning
6. Contact management with favorite filtering
7. Comprehensive activity history with transaction grouping
8. Admin dashboard with user search and balance adjustments
9. Mobile-first UI with dark theme (Cash App style)

### Area for Enhancement
- Offline transaction queue
- More granular error handling
- Performance optimization for large datasets
- Enhanced notification delivery guarantees
- Admin multi-factor authentication
- Data retention and archival policies

**Overall Assessment:** The codebase demonstrates a solid understanding of modern mobile app architecture, backend integration patterns, and financial transaction handling principles. The system successfully balances simplicity (simulation) with correctness (atomic transactions, data integrity).

---

**End of Technical Analysis Report**

