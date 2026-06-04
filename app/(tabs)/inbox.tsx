import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotificationsRealtime,
} from "@/lib/wallet";
import { InboxNotification } from "@/types";

const KIND_LABELS: Record<InboxNotification["kind"], string> = {
  money_received: "Received",
  money_sent: "Sent",
  bulk_sent: "Bulk",
};

export default function InboxScreen() {
  const { appUser } = useAuth();
  const isFocused = useIsFocused();
  const [items, setItems] = useState<InboxNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [feedback, setFeedback] = useState<{ title: string; message: string } | null>(null);

  const loadInbox = async () => {
    const result = await getNotifications();

    if (result.error) {
      setFeedback({ title: "Inbox error", message: result.error });
      return;
    }

    setItems(result.items);
  };

  useEffect(() => {
    if (!isFocused) {
      return;
    }

    let active = true;

    const run = async () => {
      setLoading(true);
      await loadInbox();
      if (active) {
        setLoading(false);
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [isFocused]);

  useEffect(() => {
    if (!appUser?.id) {
      return;
    }

    return subscribeToNotificationsRealtime("inbox-realtime", () => {
      void loadInbox();
    }, appUser.id);
  }, [appUser?.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadInbox();
    setRefreshing(false);
  };

  const handleOpenNotification = async (item: InboxNotification) => {
    if (!item.is_read) {
      await markNotificationRead(item.id);
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, is_read: true } : entry))
      );
    }

    if (item.transaction_id) {
      router.push({
        pathname: "/transaction/[id]",
        params: { id: item.transaction_id },
      });
    }
  };

  const unreadCount = items.filter((item) => !item.is_read).length;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 20 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#00D54B" />
      }
    >
      <View className="mt-10">
        <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">Inbox</Text>
        <Text className="mt-3 text-3xl font-bold text-text">Money updates</Text>
        <Text className="mt-3 text-sm leading-6 text-muted">
          Transfers, top-ups, and bulk-send summaries appear here as they happen.
        </Text>
      </View>

      {feedback ? (
        <FeedbackBanner
          message={feedback.message}
          onClose={() => setFeedback(null)}
          title={feedback.title}
          tone="error"
        />
      ) : null}

      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Unread</Text>
          <Text className="mt-3 text-2xl font-bold text-primary">{unreadCount}</Text>
        </Card>
        <Pressable
          className={`flex-1 rounded-[28px] border px-5 py-5 ${
            unreadCount === 0 ? "border-border bg-card" : "border-[#163321] bg-[#101a13]"
          }`}
          disabled={markingAll || unreadCount === 0}
          onPress={async () => {
            setMarkingAll(true);
            const result = await markAllNotificationsRead();
            setMarkingAll(false);

            if (result.error) {
              setFeedback({ title: "Inbox error", message: result.error });
              return;
            }

            setItems((current) => current.map((entry) => ({ ...entry, is_read: true })));
          }}
        >
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Action</Text>
          <Text className="mt-3 text-base font-semibold text-text">
            {markingAll ? "Updating..." : unreadCount === 0 ? "All caught up" : "Mark all read"}
          </Text>
        </Pressable>
      </View>

      <View className="gap-3">
        {items.length === 0 ? (
          <Card className="items-center">
            <Text className="text-base font-semibold text-text">
              {loading ? "Loading..." : "No notifications yet"}
            </Text>
            <Text className="mt-2 text-center text-sm leading-6 text-muted">
              New transfer updates will land here as soon as money starts moving.
            </Text>
          </Card>
        ) : (
          items.map((item) => (
            <Pressable key={item.id} onPress={() => void handleOpenNotification(item)}>
              <Card className={`${item.is_read ? "opacity-90" : "border-primary bg-[#101a13]"}`}>
                <View className="flex-row items-start justify-between gap-3">
                  <View className="flex-1">
                    <View className="mb-3 flex-row items-center gap-2">
                      <View className="rounded-full border border-border bg-background px-3 py-1">
                        <Text className="text-[11px] font-semibold uppercase tracking-[1.5px] text-muted">
                          {KIND_LABELS[item.kind]}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-base font-semibold text-text">{item.title}</Text>
                    <Text className="mt-2 text-sm leading-6 text-muted">{item.body}</Text>
                    <Text className="mt-3 text-xs text-muted">{formatDate(item.created_at)}</Text>
                  </View>
                  {!item.is_read ? (
                    <View className="mt-1 h-3 w-3 rounded-full bg-primary" />
                  ) : null}
                </View>
              </Card>
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  );
}
