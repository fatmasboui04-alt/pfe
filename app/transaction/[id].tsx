import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { useAuth } from "@/lib/auth";
import { formatCurrency, formatDate, formatPhoneDisplay } from "@/lib/utils";
import { getActivity, subscribeToWalletRealtime } from "@/lib/wallet";
import { ActivityRow } from "@/types";

function formatSourceLabel(source: ActivityRow["source"]) {
  switch (source) {
    case "qr":
      return "QR payment";
    case "bulk":
      return "Bulk send";
    case "topup_demo":
      return "Simulated top-up";
    case "admin_adjustment":
      return "Admin adjustment";
    default:
      return "Manual transfer";
  }
}

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { appUser } = useAuth();
  const [item, setItem] = useState<ActivityRow | null>(null);
  const [relatedItems, setRelatedItems] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/activity");
  };

  const loadItem = async () => {
    const result = await getActivity();

    if (result.error) {
      setItem(null);
      setRelatedItems([]);
      return;
    }

    const selected = result.items.find((entry) => entry.id === id) ?? null;
    setItem(selected);

    if (selected?.source === "bulk" && selected.direction === "sent" && selected.bulk_batch_id) {
      setRelatedItems(
        result.items.filter(
          (entry) => entry.bulk_batch_id === selected.bulk_batch_id && entry.direction === "sent"
        )
      );
      return;
    }

    setRelatedItems(selected ? [selected] : []);
  };

  useEffect(() => {
    let active = true;

    const run = async () => {
      setLoading(true);
      await loadItem();
      if (active) {
        setLoading(false);
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!appUser?.id) {
      return;
    }

    return subscribeToWalletRealtime(
      `transaction-detail-${id}`,
      () => {
        void loadItem();
      },
      appUser.id
    );
  }, [appUser?.id, id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadItem();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <ActivityIndicator color="#00D54B" size="large" />
        <Text className="mt-4 text-base font-semibold text-text">Loading transaction...</Text>
      </View>
    );
  }

  if (!item) {
    return (
      <View className="flex-1 bg-background px-6 pt-16">
        <Pressable onPress={handleBack}>
          <Text className="text-sm font-semibold text-primary">Back</Text>
        </Pressable>
        <Card className="mt-6 items-center">
          <Text className="text-lg font-semibold text-text">Transaction not found</Text>
          <Text className="mt-2 text-center text-sm leading-6 text-muted">
            This payment may no longer be available in your activity feed.
          </Text>
        </Card>
      </View>
    );
  }

  const incoming = item.direction === "received";
  const counterpartyTitle = incoming ? "Received from" : "Sent to";
  const isBulkGroup = item.source === "bulk" && item.direction === "sent" && relatedItems.length > 1;
  const displayAmount = isBulkGroup
    ? relatedItems.reduce((sum, entry) => sum + entry.amount, 0)
    : item.amount;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 20 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#00D54B" />
      }
    >
      <View className="mt-10">
        <Pressable onPress={handleBack}>
          <Text className="text-sm font-semibold text-primary">Back</Text>
        </Pressable>
        <Text className="mt-4 text-sm font-semibold uppercase tracking-[3px] text-primary">
          {isBulkGroup ? "Bulk send" : "Transaction"}
        </Text>
        <Text className={`mt-3 text-4xl font-bold ${incoming ? "text-primary" : "text-danger"}`}>
          {incoming ? "+" : "-"}
          {formatCurrency(displayAmount)}
        </Text>
        <Text className="mt-3 text-sm leading-6 text-muted">{formatDate(item.created_at)}</Text>
      </View>

      <Card className="gap-4">
        <View>
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Direction</Text>
          <Text className="mt-2 text-base font-semibold text-text">
            {incoming ? "Money received" : "Money sent"}
          </Text>
        </View>
        {isBulkGroup ? (
          <View>
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Recipients</Text>
            <Text className="mt-2 text-base font-semibold text-text">
              {item.bulk_recipient_count ?? relatedItems.length} contacts
            </Text>
            <Text className="mt-1 text-sm text-muted">
              One backend batch executed this entire send.
            </Text>
          </View>
        ) : (
          <View>
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">{counterpartyTitle}</Text>
            <Text className="mt-2 text-base font-semibold text-text">
              {item.other_name?.trim() || formatPhoneDisplay(item.other_phone)}
            </Text>
            <Text className="mt-1 text-sm text-muted">{formatPhoneDisplay(item.other_phone)}</Text>
          </View>
        )}
      </Card>

      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Source</Text>
          <Text className="mt-2 text-base font-semibold text-text">{formatSourceLabel(item.source)}</Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Status</Text>
          <Text className="mt-2 text-base font-semibold text-text">Completed</Text>
        </Card>
      </View>

      {item.label?.trim() ? (
        <Card>
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Label</Text>
          <Text className="mt-2 text-base font-semibold text-text">{item.label}</Text>
        </Card>
      ) : null}

      {item.note?.trim() ? (
        <Card>
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Note</Text>
          <Text className="mt-2 text-base font-semibold text-text">{item.note}</Text>
        </Card>
      ) : null}

      {isBulkGroup ? (
        <Card>
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Recipients in batch</Text>
          <View className="mt-3 gap-3">
            {relatedItems.map((entry) => (
              <View
                className="rounded-2xl border border-border bg-background px-4 py-3"
                key={entry.id}
              >
                <Text className="text-sm font-semibold text-text">
                  {entry.other_name?.trim() || formatPhoneDisplay(entry.other_phone)}
                </Text>
                <Text className="mt-1 text-xs text-muted">{formatPhoneDisplay(entry.other_phone)}</Text>
                <Text className="mt-2 text-sm font-semibold text-primary">
                  {formatCurrency(entry.amount)}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <Card>
        <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
          {isBulkGroup ? "Batch reference" : "Transaction ID"}
        </Text>
        <Text className="mt-2 text-sm leading-6 text-text">
          {isBulkGroup ? item.bulk_batch_id ?? item.id : item.id}
        </Text>
      </Card>
    </ScrollView>
  );
}
