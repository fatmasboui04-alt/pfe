import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { useAuth } from "@/lib/auth";
import { ActivityHistoryItem, ActivityRow } from "@/types";
import { formatCurrency, formatDate, formatPhoneDisplay, groupActivityForHistory } from "@/lib/utils";
import { getActivity, subscribeToWalletRealtime } from "@/lib/wallet";

function getActivityTitle(item: ActivityHistoryItem) {
  if (item.source === "topup_demo") {
    return "Wallet top-up";
  }

  if (item.label?.trim()) {
    return item.label;
  }

  return `${item.direction === "received" ? "Received from" : "Sent to"} ${
    item.other_name?.trim() || formatPhoneDisplay(item.other_phone)
  }`;
}

function getActivitySecondaryLabel(item: ActivityHistoryItem) {
  if (item.source === "topup_demo") {
    return "Simulated cash-in";
  }

  if (item.source === "bulk" && item.direction === "sent") {
    return `${item.bulk_recipient_count ?? item.grouped_recipients.length} recipients`;
  }

  if (item.other_name?.trim()) {
    return formatPhoneDisplay(item.other_phone);
  }

  return null;
}

export default function ActivityScreen() {
  const { appUser } = useAuth();
  const isFocused = useIsFocused();
  const [items, setItems] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<"all" | "sent" | "received">("all");
  const [feedback, setFeedback] = useState<{ title: string; message: string } | null>(null);

  const loadActivity = async () => {
    const result = await getActivity();

    if (result.error) {
      setFeedback({ title: "Activity error", message: result.error });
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
      await loadActivity();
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

    return subscribeToWalletRealtime("activity-realtime", () => {
      void loadActivity();
    }, appUser.id);
  }, [appUser?.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadActivity();
    setRefreshing(false);
  };

  const historyItems = groupActivityForHistory(items);
  const filteredItems =
    filter === "all" ? historyItems : historyItems.filter((item) => item.direction === filter);
  const sentTotal = items
    .filter((item) => item.direction === "sent")
    .reduce((sum, item) => sum + item.amount, 0);
  const receivedTotal = items
    .filter((item) => item.direction === "received")
    .reduce((sum, item) => sum + item.amount, 0);

  return (
    <View className="flex-1 bg-background px-6 pt-16">
      <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">Activity</Text>
      <Text className="mt-3 text-3xl font-bold text-text">Wallet history</Text>
      <Text className="mt-3 text-sm leading-6 text-muted">
        Review transfers, top-ups, and grouped bulk payouts in one place.
      </Text>

      {feedback ? (
        <View className="mt-6">
          <FeedbackBanner
            message={feedback.message}
            onClose={() => setFeedback(null)}
            title={feedback.title}
            tone="error"
          />
        </View>
      ) : null}

      <View className="mt-6 flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Received</Text>
          <Text className="mt-3 text-2xl font-bold text-primary">{formatCurrency(receivedTotal)}</Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Sent</Text>
          <Text className="mt-3 text-2xl font-bold text-danger">{formatCurrency(sentTotal)}</Text>
        </Card>
      </View>

      <View className="mt-6 flex-row gap-2">
        {(["all", "received", "sent"] as const).map((option) => {
          const active = filter === option;
          return (
            <Pressable
              className={`rounded-full px-4 py-2 ${active ? "bg-primary" : "border border-border bg-card"}`}
              key={option}
              onPress={() => setFilter(option)}
            >
              <Text className={`text-sm font-semibold ${active ? "text-background" : "text-text"}`}>
                {option === "all" ? "All" : option === "received" ? "Received" : "Sent"}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        className="mt-8"
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
        data={filteredItems}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#00D54B" />
        }
        renderItem={({ item }: { item: ActivityHistoryItem }) => {
          const incoming = item.direction === "received";
          const secondaryLabel = getActivitySecondaryLabel(item);

          return (
            <Pressable onPress={() => router.push({ pathname: "/transaction/[id]", params: { id: item.id } })}>
              <Card className="flex-row items-center justify-between">
                <View className="flex-1 pr-4">
                  <Text className="text-base font-semibold text-text">{getActivityTitle(item)}</Text>
                  {secondaryLabel ? (
                    <Text className="mt-1 text-xs text-muted">{secondaryLabel}</Text>
                  ) : null}
                  {item.note?.trim() ? (
                    <Text className="mt-1 text-sm text-muted">{item.note}</Text>
                  ) : null}
                  <Text className="mt-1 text-sm text-muted">{formatDate(item.created_at)}</Text>
                </View>
                <Text className={`text-lg font-bold ${incoming ? "text-primary" : "text-danger"}`}>
                  {incoming ? "+" : "-"}
                  {formatCurrency(item.amount)}
                </Text>
              </Card>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <Card className="items-center mt-2">
            <Text className="text-base font-semibold text-text">
              {loading ? "Loading..." : "No transactions for this filter"}
            </Text>
            <Text className="mt-2 text-center text-sm leading-6 text-muted">
              Transfers and top-ups will appear here once wallet activity exists.
            </Text>
          </Card>
        }
      />
    </View>
  );
}
