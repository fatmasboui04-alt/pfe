import { supabase } from "@/lib/supabase";
import {
  AdminDashboardMetrics,
  AdminRecentTransaction,
  AdminUserRow,
  Database,
} from "@/types";

export async function signInAdminWithPassword(email: string, password: string) {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  return { error: error?.message };
}

export async function getAdminAccess() {
  if (!supabase) {
    return { isAdmin: false, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("is_current_admin");

  if (error) {
    return { isAdmin: false, error: error.message };
  }

  const value = Array.isArray(data) ? data[0] : data;
  return { isAdmin: Boolean(value) };
}

export async function getAdminDashboardMetrics() {
  if (!supabase) {
    return { metrics: null, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("admin_get_dashboard_metrics");

  if (error) {
    return { metrics: null, error: error.message };
  }

  const row = (Array.isArray(data) ? data[0] : data) as AdminDashboardMetrics | null;
  return { metrics: row };
}

export async function getAdminUsers(searchQuery = "") {
  if (!supabase) {
    return { items: [], error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("admin_list_users", {
    search_query: searchQuery.trim() || null,
  } as never);

  if (error) {
    return { items: [], error: error.message };
  }

  return { items: (data as AdminUserRow[]) ?? [] };
}

export async function getAdminRecentTransactions(limitCount = 25) {
  if (!supabase) {
    return { items: [], error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("admin_get_recent_transactions", {
    limit_count: limitCount,
  } as never);

  if (error) {
    return { items: [], error: error.message };
  }

  return { items: (data as AdminRecentTransaction[]) ?? [] };
}

export async function adjustWalletBalance(input: {
  userId: string;
  amount: number;
  note?: string;
}) {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("admin_adjust_wallet_balance", {
    target_user_id: input.userId,
    adjustment_amount: input.amount,
    adjustment_note: input.note?.trim() || null,
  } as never);

  if (error) {
    return { error: error.message };
  }

  return {
    transaction: (Array.isArray(data) ? data[0] : data) as Database["public"]["Tables"]["transactions"]["Row"],
  };
}
