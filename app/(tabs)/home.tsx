import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { Modal, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { Input } from "@/components/Input";
import { useAuth } from "@/lib/auth";
import {
  formatCurrency,
  formatPhoneDisplay,
  groupActivityForHistory,
  sanitizeAmountInput,
  validateTransferAmount,
} from "@/lib/utils";
import {
  getActivity,
  getWalletSnapshot,
  subscribeToWalletRealtime,
  topUpDemoFunds,
} from "@/lib/wallet";
import { ActivityHistoryItem, ActivityRow } from "@/types";

export default function HomeScreen() {
  const isFocused = useIsFocused();
  const { appUser } = useAuth();
  const [balance, setBalance] = useState(0);
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [funding, setFunding] = useState(false);
  const [topUpModalOpen, setTopUpModalOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [allActivity, setAllActivity] = useState<ActivityRow[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityHistoryItem[]>([]);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  const loadDashboard = async () => {
    const [walletResult, activityResult] = await Promise.all([getWalletSnapshot(), getActivity()]);

    if (walletResult.error) {
      setFeedback({ tone: "error", title: "Wallet error", message: walletResult.error });
      return;
    }

    if (activityResult.error) {
      setFeedback({ tone: "error", title: "Activity error", message: activityResult.error });
      return;
    }

    setBalance(walletResult.balance ?? 0);
    setAllActivity(activityResult.items);
    setRecentActivity(groupActivityForHistory(activityResult.items).slice(0, 3));
  };

  useEffect(() => {
    if (!isFocused) {
      return;
    }

    let active = true;

    const run = async () => {
      setLoading(true);
      await loadDashboard();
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

    return subscribeToWalletRealtime("home-realtime", () => {
      void loadDashboard();
    }, appUser.id);
  }, [appUser?.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDashboard();
    setRefreshing(false);
  };

  const handleAddDemoFunds = async () => {
    const amountError = validateTransferAmount(topUpAmount);

    if (amountError) {
      setFeedback({ tone: "error", title: "Top-up error", message: amountError });
      return;
    }

    setFunding(true);
    const result = await topUpDemoFunds(Number(topUpAmount));
    setFunding(false);

    if (result.error) {
      setFeedback({ tone: "error", title: "Funding error", message: result.error });
      return;
    }

    await loadDashboard();
    setTopUpModalOpen(false);
    setTopUpAmount("");
    setFeedback({
      tone: "success",
      title: "Wallet topped up",
      message: `${formatCurrency(Number(topUpAmount))} was added to your wallet.`,
    });
  };

  const incomingTotal = allActivity
    .filter((item) => item.direction === "received")
    .reduce((sum, item) => sum + item.amount, 0);
  const outgoingTotal = allActivity
    .filter((item) => item.direction === "sent")
    .reduce((sum, item) => sum + item.amount, 0);
  const topUpTotal = allActivity
    .filter((item) => item.source === "topup_demo")
    .reduce((sum, item) => sum + item.amount, 0);
  const recentMoveCount = allActivity.filter((item) => item.source !== "topup_demo").length;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 20 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#00D54B" />
      }
    >
      <View className="mt-10 overflow-hidden rounded-[30px] border border-[#163321] bg-[#101a13] px-6 py-10">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-semibold uppercase tracking-[3px] text-muted">
            Available balance
          </Text>
          <Pressable onPress={() => setBalanceVisible((value) => !value)}>
            <Text className="text-sm font-semibold text-primary">
              {balanceVisible ? "Hide" : "Show"}
            </Text>
          </Pressable>
        </View>
        <Text className="mt-4 text-5xl font-bold text-text">
          {loading ? "..." : balanceVisible ? formatCurrency(balance) : "Hidden"}
        </Text>
        <View className="mt-4 flex-row flex-wrap gap-2">
          <View className="rounded-full border border-border bg-card px-3 py-2">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
              Simulation wallet
            </Text>
          </View>
          <View className="rounded-full border border-border bg-card px-3 py-2">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
              No real bank linked
            </Text>
          </View>
        </View>
      </View>

      <View className="gap-3">
        {feedback ? (
          <FeedbackBanner
            message={feedback.message}
            onClose={() => setFeedback(null)}
            title={feedback.title}
            tone={feedback.tone}
          />
        ) : null}
        <Button onPress={() => router.push("/send")} title="Send Money" variant="ghost" />
        <Button
          title="Top Up Wallet"
          onPress={() => {
            setTopUpAmount("");
            setTopUpModalOpen(true);
          }}
        />
      </View>

      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
            Total In
          </Text>
          <Text className="mt-3 text-2xl font-bold text-primary">{formatCurrency(incomingTotal)}</Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
            Total Out
          </Text>
          <Text className="mt-3 text-2xl font-bold text-danger">{formatCurrency(outgoingTotal)}</Text>
        </Card>
      </View>

      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Top-ups</Text>
          <Text className="mt-3 text-2xl font-bold text-text">{formatCurrency(topUpTotal)}</Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
            Recent moves
          </Text>
          <Text className="mt-3 text-2xl font-bold text-text">{recentMoveCount}</Text>
        </Card>
      </View>

      <Card>
        <View className="flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-text">Recent activity</Text>
          <Pressable onPress={() => router.push("/activity")}>
            <Text className="text-sm font-semibold text-primary">See all</Text>
          </Pressable>
        </View>
        <View className="mt-3 gap-3">
          {recentActivity.length === 0 ? (
            <Text className="text-sm leading-6 text-muted">
              Your latest transfers and top-ups will appear here once money starts moving.
            </Text>
          ) : (
            recentActivity.map((item) => (
              <Pressable
                className="rounded-2xl border border-border bg-background px-4 py-3"
                key={item.id}
                onPress={() => router.push({ pathname: "/transaction/[id]", params: { id: item.id } })}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-4">
                    <Text className="text-sm font-semibold text-text">
                      {item.source === "topup_demo"
                        ? "Wallet top-up"
                        : item.label?.trim()
                        ? item.label
                        : `${item.direction === "received" ? "From" : "To"} ${
                            item.other_name?.trim() || formatPhoneDisplay(item.other_phone)
                          }`}
                    </Text>
                    {item.source === "topup_demo" ? (
                      <Text className="mt-1 text-xs text-muted">Simulated cash-in</Text>
                    ) : null}
                    {item.source === "bulk" && item.direction === "sent" ? (
                      <Text className="mt-1 text-xs text-muted">
                        {item.bulk_recipient_count ?? item.grouped_recipients.length} recipients
                      </Text>
                    ) : null}
                    {item.note?.trim() ? (
                      <Text className="mt-1 text-xs text-muted">{item.note}</Text>
                    ) : null}
                    <Text className="mt-1 text-xs text-muted">{item.created_at.slice(0, 10)}</Text>
                  </View>
                  <Text
                    className={`text-base font-bold ${
                      item.direction === "received" ? "text-primary" : "text-danger"
                    }`}
                  >
                    {item.direction === "received" ? "+" : "-"}
                    {formatCurrency(item.amount)}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>
      </Card>

      <Modal
        animationType="slide"
        onRequestClose={() => setTopUpModalOpen(false)}
        transparent
        visible={topUpModalOpen}
      >
        <View className="flex-1 justify-end bg-black/70">
          <View className="rounded-t-[32px] bg-background px-6 pb-10 pt-6">
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-bold text-text">Top up wallet</Text>
              <Pressable onPress={() => setTopUpModalOpen(false)}>
                <Text className="text-sm font-semibold text-primary">Close</Text>
              </Pressable>
            </View>

            <View className="mt-6 gap-4">
              <View className="rounded-2xl border border-[#163321] bg-[#101a13] px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  Simulated cash-in
                </Text>
                <Text className="mt-2 text-sm leading-6 text-text">
                  This credits your wallet balance for testing. No real bank or card is charged.
                </Text>
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Amount (TND)</Text>
                <Input
                  keyboardType="numeric"
                  onChangeText={(value) => setTopUpAmount(sanitizeAmountInput(value))}
                  placeholder="100"
                  selectTextOnFocus
                  value={topUpAmount}
                />
              </View>

              <View>
                <Text className="mb-3 text-sm font-semibold text-text">Quick amounts</Text>
                <View className="flex-row flex-wrap gap-2">
                  {[25, 50, 100, 200].map((quickAmount) => (
                    <Pressable
                      className="rounded-full border border-border bg-card px-4 py-2"
                      key={quickAmount}
                      onPress={() => setTopUpAmount(String(quickAmount))}
                    >
                      <Text className="text-sm font-semibold text-text">{quickAmount} TND</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View className="rounded-2xl border border-border bg-card px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  You will add
                </Text>
                <Text className="mt-2 text-2xl font-bold text-text">
                  {topUpAmount ? formatCurrency(Number(topUpAmount || "0")) : "Enter an amount"}
                </Text>
              </View>

              <Button isLoading={funding} onPress={handleAddDemoFunds} title="Confirm top-up" />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

