import { supabase } from "@/lib/supabase";
import {
  ActivityRow,
  BulkSendResult,
  ContactRow,
  Database,
  InboxNotification,
  WalletSnapshot,
} from "@/types";

export async function getWalletSnapshot(): Promise<WalletSnapshot & { error?: string }> {
  if (!supabase) {
    return { balance: 0, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("get_wallet_snapshot");

  if (error) {
    return { balance: 0, error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return (row as WalletSnapshot) ?? { balance: 0 };
}

export async function topUpDemoFunds(amount = 100) {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { error } = await supabase.rpc("add_demo_funds", { amount_to_add: amount } as never);
  return { error: error?.message };
}

export async function sendMoney(input: {
  recipientPhone: string;
  amount: number;
  note?: string;
  label?: string;
  source?: "manual" | "qr" | "bulk" | "topup_demo";
}): Promise<{ transaction?: Database["public"]["Tables"]["transactions"]["Row"]; error?: string }> {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("send_money", {
    recipient_phone: input.recipientPhone,
    transfer_amount: input.amount,
    transfer_note: input.note ?? null,
    transfer_label: input.label ?? null,
    transfer_source: input.source ?? "manual",
  } as never);

  if (error) {
    return { error: error.message };
  }

  return {
    transaction: (Array.isArray(data) ? data[0] : data) as Database["public"]["Tables"]["transactions"]["Row"],
  };
}

export async function bulkSendMoney(input: {
  recipientPhones: string[];
  amount: number;
  note?: string;
  label?: string;
}): Promise<{ result?: BulkSendResult; error?: string }> {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("bulk_send_money", {
    recipient_phones: input.recipientPhones,
    transfer_amount: input.amount,
    transfer_note: input.note ?? null,
    transfer_label: input.label ?? null,
  } as never);

  if (error) {
    return { error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return { result: row as BulkSendResult };
}

export async function getActivity(): Promise<{ items: ActivityRow[]; error?: string }> {
  if (!supabase) {
    return { items: [], error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("get_my_activity");

  if (error) {
    return { items: [], error: error.message };
  }

  return { items: (data as ActivityRow[]) ?? [] };
}

export async function getContacts(): Promise<{ items: ContactRow[]; error?: string }> {
  if (!supabase) {
    return { items: [], error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("get_my_contacts");

  if (error) {
    return { items: [], error: error.message };
  }

  return { items: (data as ContactRow[]) ?? [] };
}

export async function getNotifications(): Promise<{ items: InboxNotification[]; error?: string }> {
  if (!supabase) {
    return { items: [], error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("get_my_notifications");

  if (error) {
    return { items: [], error: error.message };
  }

  return { items: (data as InboxNotification[]) ?? [] };
}

export async function markNotificationRead(notificationId: string) {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { error } = await supabase.rpc("mark_notification_read", {
    notification_id: notificationId,
  } as never);

  return { error: error?.message };
}

export async function markAllNotificationsRead() {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { error } = await supabase.rpc("mark_all_notifications_read");
  return { error: error?.message };
}

export async function getUnreadNotificationCount(): Promise<{ count: number; error?: string }> {
  if (!supabase) {
    return { count: 0, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase.rpc("get_unread_notification_count");

  if (error) {
    return { count: 0, error: error.message };
  }

  const row = (Array.isArray(data) ? data[0] : data) as { unread_count?: number } | null;
  return { count: row?.unread_count ?? 0 };
}

export async function saveContact(input: {
  phone: string;
  name: string;
  lastName?: string;
  company?: string;
  favorite?: boolean;
}) {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { error } = await supabase.rpc("upsert_contact", {
    contact_phone: input.phone,
    contact_name: input.name,
    contact_last_name: input.lastName ?? null,
    contact_company: input.company ?? null,
    contact_favorite: input.favorite ?? false,
  } as never);

  return { error: error?.message };
}

export async function deleteContact(contactId: string) {
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { error } = await supabase.rpc("delete_contact", {
    target_contact_id: contactId,
  } as never);

  return { error: error?.message };
}

export function subscribeToWalletRealtime(
  channelName: string,
  onChange: () => void,
  userId?: string
) {
  if (!supabase) {
    return () => undefined;
  }

  const client = supabase;
  const channel = client
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "wallets",
        ...(userId ? { filter: `user_id=eq.${userId}` } : {}),
      },
      onChange
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "transactions",
      },
      onChange
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export function subscribeToNotificationsRealtime(
  channelName: string,
  onChange: () => void,
  userId?: string
) {
  if (!supabase) {
    return () => undefined;
  }

  const client = supabase;
  const channel = client
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "notifications",
        ...(userId ? { filter: `user_id=eq.${userId}` } : {}),
      },
      onChange
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
