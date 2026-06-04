export type AppUser = {
  id: string;
  phone: string;
  name: string | null;
  created_at: string;
  is_system?: boolean;
};

export type WalletSnapshot = {
  balance: number;
};

export type BulkSendResult = {
  sent_count: number;
  total_amount: number;
  batch_id: string;
  first_transaction_id: string;
};

export type ActivityRow = {
  id: string;
  amount: number;
  direction: "sent" | "received";
  other_phone: string;
  other_name: string | null;
  note: string | null;
  label: string | null;
  source: "manual" | "qr" | "bulk" | "topup_demo" | "admin_adjustment";
  status: "completed";
  bulk_batch_id: string | null;
  bulk_recipient_count: number | null;
  created_at: string;
};

export type ActivityHistoryItem = ActivityRow & {
  grouped_transaction_ids: string[];
  grouped_recipients: Array<{ phone: string; name: string | null }>;
};

export type ContactRow = {
  id: string;
  phone: string;
  name: string;
  last_name: string | null;
  company: string | null;
  favorite: boolean;
  created_at: string;
};

export type InboxNotification = {
  id: string;
  transaction_id: string | null;
  bulk_batch_id: string | null;
  title: string;
  body: string;
  kind: "money_received" | "money_sent" | "bulk_sent";
  is_read: boolean;
  created_at: string;
};

export type AdminDashboardMetrics = {
  total_users: number;
  total_wallet_balance: number;
  total_transactions: number;
  wallets_with_balance: number;
  transactions_today: number;
};

export type AdminUserRow = {
  id: string;
  phone: string;
  name: string | null;
  balance: number;
  transaction_count: number;
  last_transaction_at: string | null;
  created_at: string;
};

export type AdminRecentTransaction = {
  id: string;
  amount: number;
  source: "manual" | "qr" | "bulk" | "topup_demo" | "admin_adjustment";
  status: "completed";
  label: string | null;
  note: string | null;
  created_at: string;
  sender_id: string;
  sender_name: string | null;
  sender_phone: string;
  receiver_id: string;
  receiver_name: string | null;
  receiver_phone: string;
};

export type Database = {
  public: {
    Tables: {
      users: {
        Row: AppUser;
        Insert: {
          id?: string;
          phone: string;
          name?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          phone?: string;
          name?: string | null;
          created_at?: string;
        };
      };
      wallets: {
        Row: {
          id: string;
          user_id: string;
          balance: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          balance?: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          balance?: number;
        };
      };
      transactions: {
        Row: {
          id: string;
          sender_id: string;
          receiver_id: string;
          amount: number;
          note: string | null;
          label: string | null;
          source: "manual" | "qr" | "bulk" | "topup_demo" | "admin_adjustment";
          status: "completed";
          bulk_batch_id: string | null;
          bulk_recipient_count: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          sender_id: string;
          receiver_id: string;
          amount: number;
          note?: string | null;
          label?: string | null;
          source?: "manual" | "qr" | "bulk" | "topup_demo" | "admin_adjustment";
          status?: "completed";
          bulk_batch_id?: string | null;
          bulk_recipient_count?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          sender_id?: string;
          receiver_id?: string;
          amount?: number;
          note?: string | null;
          label?: string | null;
          source?: "manual" | "qr" | "bulk" | "topup_demo" | "admin_adjustment";
          status?: "completed";
          bulk_batch_id?: string | null;
          bulk_recipient_count?: number | null;
          created_at?: string;
        };
      };
    };
    Functions: {
      bootstrap_current_user: {
        Args: {
          profile_phone?: string | null;
        };
        Returns: AppUser;
      };
      is_current_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      get_wallet_snapshot: {
        Args: Record<PropertyKey, never>;
        Returns: WalletSnapshot[];
      };
      add_demo_funds: {
        Args: {
          amount_to_add?: number;
        };
        Returns: Database["public"]["Tables"]["wallets"]["Row"];
      };
      send_money: {
        Args: {
          recipient_phone: string;
          transfer_amount: number;
          transfer_note?: string | null;
          transfer_label?: string | null;
          transfer_source?: "manual" | "qr" | "bulk" | "topup_demo" | null;
        };
        Returns: Database["public"]["Tables"]["transactions"]["Row"];
      };
      bulk_send_money: {
        Args: {
          recipient_phones: string[];
          transfer_amount: number;
          transfer_note?: string | null;
          transfer_label?: string | null;
        };
        Returns: BulkSendResult[];
      };
      get_my_activity: {
        Args: Record<PropertyKey, never>;
        Returns: ActivityRow[];
      };
      get_my_notifications: {
        Args: Record<PropertyKey, never>;
        Returns: InboxNotification[];
      };
      mark_notification_read: {
        Args: {
          notification_id: string;
        };
        Returns: null;
      };
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>;
        Returns: null;
      };
      get_unread_notification_count: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{ unread_count: number }>;
      };
      update_current_user_phone: {
        Args: {
          new_phone: string;
        };
        Returns: AppUser;
      };
      update_current_user_name: {
        Args: {
          new_name: string;
        };
        Returns: AppUser;
      };
      update_current_user_profile: {
        Args: {
          new_name: string;
          new_phone: string;
        };
        Returns: AppUser;
      };
      upsert_contact: {
        Args: {
          contact_name: string;
          contact_phone: string;
          contact_last_name?: string | null;
          contact_company?: string | null;
          contact_favorite?: boolean | null;
        };
        Returns: ContactRow;
      };
      get_my_contacts: {
        Args: Record<PropertyKey, never>;
        Returns: ContactRow[];
      };
      delete_contact: {
        Args: {
          target_contact_id: string;
        };
        Returns: null;
      };
      admin_get_dashboard_metrics: {
        Args: Record<PropertyKey, never>;
        Returns: AdminDashboardMetrics[];
      };
      admin_list_users: {
        Args: {
          search_query?: string | null;
        };
        Returns: AdminUserRow[];
      };
      admin_get_recent_transactions: {
        Args: {
          limit_count?: number | null;
        };
        Returns: AdminRecentTransaction[];
      };
      admin_adjust_wallet_balance: {
        Args: {
          target_user_id: string;
          adjustment_amount: number;
          adjustment_note?: string | null;
        };
        Returns: Database["public"]["Tables"]["transactions"]["Row"];
      };
    };
  };
};
