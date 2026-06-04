import { Redirect } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { Input } from "@/components/Input";
import {
  adjustWalletBalance,
  getAdminAccess,
  getAdminDashboardMetrics,
  getAdminRecentTransactions,
  getAdminUsers,
} from "@/lib/admin";
import { useAuth } from "@/lib/auth";
import { formatCurrency, formatDate, sanitizeAmountInput, validateTransferAmount } from "@/lib/utils";
import { AdminDashboardMetrics, AdminRecentTransaction, AdminUserRow } from "@/types";

function formatAdminSource(source: AdminRecentTransaction["source"]) {
  switch (source) {
    case "qr":
      return "QR";
    case "bulk":
      return "Bulk";
    case "topup_demo":
      return "Top-up";
    case "admin_adjustment":
      return "Admin";
    default:
      return "Manual";
  }
}

function getTransactionHeading(item: AdminRecentTransaction) {
  if (item.label?.trim()) {
    return item.label;
  }

  return `${item.sender_name?.trim() || item.sender_phone} → ${
    item.receiver_name?.trim() || item.receiver_phone
  }`;
}

export default function AdminDashboardScreen() {
  const { session, signOut } = useAuth();
  const { width } = useWindowDimensions();
  const desktopLayout = width >= 1120;
  const [checkingAccess, setCheckingAccess] = useState(Boolean(session));
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [transactions, setTransactions] = useState<AdminRecentTransaction[]>([]);
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentNote, setAdjustmentNote] = useState("");
  const [submittingAdjustment, setSubmittingAdjustment] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    title: string;
    message: string;
  } | null>(null);

  const selectedUser = useMemo(
    () => users.find((item) => item.id === selectedUserId) ?? null,
    [selectedUserId, users]
  );

  const loadAdminData = async (searchQuery = search) => {
    const [metricsResult, usersResult, transactionsResult] = await Promise.all([
      getAdminDashboardMetrics(),
      getAdminUsers(searchQuery),
      getAdminRecentTransactions(16),
    ]);

    if (metricsResult.error) {
      setFeedback({ tone: "error", title: "Metrics error", message: metricsResult.error });
    } else {
      setMetrics(metricsResult.metrics);
    }

    if (usersResult.error) {
      setFeedback({ tone: "error", title: "Users error", message: usersResult.error });
    } else {
      setUsers(usersResult.items);
      if (selectedUserId) {
        const nextSelectedUser = usersResult.items.find((item) => item.id === selectedUserId);
        if (!nextSelectedUser) {
          setSelectedUserId(null);
        }
      }
    }

    if (transactionsResult.error) {
      setFeedback({
        tone: "error",
        title: "Transactions error",
        message: transactionsResult.error,
      });
    } else {
      setTransactions(transactionsResult.items);
    }
  };

  useEffect(() => {
    if (!session) {
      setCheckingAccess(false);
      setIsAdmin(false);
      return;
    }

    let active = true;

    const run = async () => {
      setCheckingAccess(true);
      const accessResult = await getAdminAccess();

      if (!active) {
        return;
      }

      setIsAdmin(accessResult.isAdmin);
      setCheckingAccess(false);

      if (accessResult.error) {
        setFeedback({
          tone: "error",
          title: "Access error",
          message: accessResult.error,
        });
        return;
      }

      if (!accessResult.isAdmin) {
        return;
      }

      setLoading(true);
      await loadAdminData();
      if (active) {
        setLoading(false);
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }

    const timeoutId = setTimeout(() => {
      void loadAdminData(search);
    }, 250);

    return () => clearTimeout(timeoutId);
  }, [isAdmin, search]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAdminData();
    setRefreshing(false);
  };

  const runAdjustment = async (direction: "credit" | "debit") => {
    if (!selectedUser) {
      setFeedback({
        tone: "error",
        title: "Selection required",
        message: "Choose a wallet user before changing funds.",
      });
      return;
    }

    const amountError = validateTransferAmount(adjustmentAmount);

    if (amountError) {
      setFeedback({ tone: "error", title: "Amount error", message: amountError });
      return;
    }

    const numericAmount = Number(adjustmentAmount);
    const signedAmount = direction === "credit" ? numericAmount : -numericAmount;

    setSubmittingAdjustment(true);
    const result = await adjustWalletBalance({
      userId: selectedUser.id,
      amount: signedAmount,
      note: adjustmentNote,
    });
    setSubmittingAdjustment(false);

    if (result.error) {
      setFeedback({
        tone: "error",
        title: "Adjustment failed",
        message: result.error,
      });
      return;
    }

    await loadAdminData();
    setAdjustmentAmount("");
    setAdjustmentNote("");
    setFeedback({
      tone: "success",
      title: direction === "credit" ? "Wallet credited" : "Wallet debited",
      message: `${formatCurrency(numericAmount)} was ${
        direction === "credit" ? "added to" : "removed from"
      } ${selectedUser.name?.trim() || selectedUser.phone}.`,
    });
  };

  if (!session) {
    return <Redirect href={"/admin/login" as never} />;
  }

  if (checkingAccess || loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <ActivityIndicator color="#00D54B" size="large" />
        <Text className="mt-4 text-base font-semibold text-text">Loading admin dashboard...</Text>
      </View>
    );
  }

  if (!isAdmin) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Card className="w-full max-w-[520px] items-center gap-4">
          <Text className="text-center text-3xl font-bold text-text">Admin access required</Text>
          <Text className="text-center text-sm leading-6 text-muted">
            This session is valid, but it is not mapped to an admin role in Supabase.
          </Text>
          <View className="w-full gap-3">
            <Button onPress={signOut} title="Sign out" />
            <Button onPress={signOut} title="Back to login" variant="ghost" />
          </View>
        </Card>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#00D54B" />
      }
    >
      <View className="mx-auto w-full max-w-[1400px] gap-6">
        <View className="mt-6 flex-row flex-wrap items-start justify-between gap-4">
          <View className="max-w-[760px]">
            <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
              Admin dashboard
            </Text>
            <Text className="mt-3 text-4xl font-bold text-text">Wallet operations</Text>
            <Text className="mt-3 text-sm leading-6 text-muted">
              Monitor wallet users, review recent movement, and apply controlled balance
              adjustments without exposing a service key in the browser.
            </Text>
          </View>

          <View className="min-w-[220px] gap-3">
            <Button onPress={handleRefresh} title="Refresh data" variant="ghost" />
            <Button onPress={signOut} title="Sign out" />
          </View>
        </View>

        {feedback ? (
          <FeedbackBanner
            message={feedback.message}
            onClose={() => setFeedback(null)}
            title={feedback.title}
            tone={feedback.tone}
          />
        ) : null}

        <View className="flex-row flex-wrap gap-4">
          <Card className="min-w-[200px] flex-1">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
              Total users
            </Text>
            <Text className="mt-3 text-3xl font-bold text-text">{metrics?.total_users ?? 0}</Text>
          </Card>
          <Card className="min-w-[220px] flex-1">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
              Wallet float
            </Text>
            <Text className="mt-3 text-3xl font-bold text-primary">
              {formatCurrency(metrics?.total_wallet_balance ?? 0)}
            </Text>
          </Card>
          <Card className="min-w-[220px] flex-1">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
              Transactions
            </Text>
            <Text className="mt-3 text-3xl font-bold text-text">
              {metrics?.total_transactions ?? 0}
            </Text>
          </Card>
          <Card className="min-w-[220px] flex-1">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
              Wallets funded
            </Text>
            <Text className="mt-3 text-3xl font-bold text-text">
              {metrics?.wallets_with_balance ?? 0}
            </Text>
            <Text className="mt-1 text-xs text-muted">
              {metrics?.transactions_today ?? 0} moves today
            </Text>
          </Card>
        </View>

        <View
          className={`gap-6 ${desktopLayout ? "flex-row items-start" : ""}`}
          style={desktopLayout ? { alignItems: "flex-start" } : undefined}
        >
          <View className={desktopLayout ? "flex-1" : ""} style={desktopLayout ? { flex: 1.4 } : undefined}>
            <Card className="gap-5">
              <View className="flex-row flex-wrap items-center justify-between gap-3">
                <View>
                  <Text className="text-xl font-bold text-text">Wallet users</Text>
                  <Text className="mt-1 text-sm text-muted">
                    Search by wallet phone or profile name.
                  </Text>
                </View>
                <View className="min-w-[280px] flex-1" style={{ maxWidth: 420 }}>
                  <Input
                    onChangeText={setSearch}
                    placeholder="Search users"
                    value={search}
                  />
                </View>
              </View>

              <View className="gap-3">
                {users.length === 0 ? (
                  <View className="rounded-2xl border border-border bg-background px-4 py-5">
                    <Text className="text-base font-semibold text-text">No wallet users found</Text>
                    <Text className="mt-2 text-sm leading-6 text-muted">
                      Adjust the search query or create a user from the wallet app first.
                    </Text>
                  </View>
                ) : (
                  users.map((user) => {
                    const selected = selectedUserId === user.id;

                    return (
                      <Pressable
                        className={`rounded-2xl border px-4 py-4 ${
                          selected ? "border-primary bg-[#101a13]" : "border-border bg-background"
                        }`}
                        key={user.id}
                        onPress={() => setSelectedUserId(user.id)}
                      >
                        <View className="flex-row flex-wrap items-start justify-between gap-3">
                          <View className="flex-1">
                            <Text className="text-base font-semibold text-text">
                              {user.name?.trim() || user.phone}
                            </Text>
                            <Text className="mt-1 text-sm text-muted">{user.phone}</Text>
                            <Text className="mt-3 text-xs uppercase tracking-[2px] text-muted">
                              Created {formatDate(user.created_at)}
                            </Text>
                          </View>

                          <View className="items-end">
                            <Text className="text-lg font-bold text-text">
                              {formatCurrency(user.balance)}
                            </Text>
                            <Text className="mt-2 text-xs text-muted">
                              {user.transaction_count} transactions
                            </Text>
                            <Text className="mt-1 text-xs text-muted">
                              {user.last_transaction_at
                                ? `Last move ${formatDate(user.last_transaction_at)}`
                                : "No activity yet"}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            </Card>
          </View>

          <View className={desktopLayout ? "w-[400px]" : ""} style={desktopLayout ? { width: 400 } : undefined}>
            <Card className="gap-5">
              <View>
                <Text className="text-xl font-bold text-text">Manage funds</Text>
                <Text className="mt-1 text-sm text-muted">
                  Credit or debit one wallet with a recorded admin adjustment.
                </Text>
              </View>

              {selectedUser ? (
                <>
                  <View className="rounded-2xl border border-border bg-background px-4 py-4">
                    <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                      Selected wallet
                    </Text>
                    <Text className="mt-2 text-lg font-semibold text-text">
                      {selectedUser.name?.trim() || selectedUser.phone}
                    </Text>
                    <Text className="mt-1 text-sm text-muted">{selectedUser.phone}</Text>
                    <Text className="mt-4 text-3xl font-bold text-primary">
                      {formatCurrency(selectedUser.balance)}
                    </Text>
                  </View>

                  <View>
                    <Text className="mb-2 text-sm font-semibold text-text">Amount (TND)</Text>
                    <Input
                      keyboardType="numeric"
                      onChangeText={(value) => setAdjustmentAmount(sanitizeAmountInput(value))}
                      placeholder="50.00"
                      value={adjustmentAmount}
                    />
                  </View>

                  <View>
                    <Text className="mb-2 text-sm font-semibold text-text">Internal note</Text>
                    <Input
                      onChangeText={setAdjustmentNote}
                      placeholder="Reason for this adjustment"
                      value={adjustmentNote}
                    />
                  </View>

                  <View className="rounded-2xl border border-border bg-background px-4 py-4">
                    <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                      Preview
                    </Text>
                    <Text className="mt-2 text-sm leading-6 text-text">
                      {adjustmentAmount
                        ? `${formatCurrency(Number(adjustmentAmount || "0"))} will be applied to this wallet after confirmation.`
                        : "Enter an amount to prepare a balance adjustment."}
                    </Text>
                  </View>

                  <View className="gap-3">
                    <Button
                      isLoading={submittingAdjustment}
                      onPress={() => runAdjustment("credit")}
                      title="Credit wallet"
                    />
                    <Button
                      disabled={submittingAdjustment}
                      onPress={() => runAdjustment("debit")}
                      title="Debit wallet"
                      variant="danger"
                    />
                  </View>
                </>
              ) : (
                <View className="rounded-2xl border border-border bg-background px-4 py-5">
                  <Text className="text-base font-semibold text-text">Select a wallet user</Text>
                  <Text className="mt-2 text-sm leading-6 text-muted">
                    Choose someone from the user list to load their balance and enable fund
                    adjustments.
                  </Text>
                </View>
              )}
            </Card>
          </View>
        </View>

        <Card className="gap-4">
          <View>
            <Text className="text-xl font-bold text-text">Recent transactions</Text>
            <Text className="mt-1 text-sm text-muted">
              Latest movement across the shared wallet system, including admin adjustments.
            </Text>
          </View>

          <View className="gap-3">
            {transactions.length === 0 ? (
              <View className="rounded-2xl border border-border bg-background px-4 py-5">
                <Text className="text-base font-semibold text-text">No transactions available</Text>
                <Text className="mt-2 text-sm leading-6 text-muted">
                  Once the wallet app starts moving money, recent activity will show up here.
                </Text>
              </View>
            ) : (
              transactions.map((item) => (
                <View className="rounded-2xl border border-border bg-background px-4 py-4" key={item.id}>
                  <View className="flex-row flex-wrap items-start justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-base font-semibold text-text">
                        {getTransactionHeading(item)}
                      </Text>
                      <Text className="mt-1 text-sm text-muted">
                        {item.sender_name?.trim() || item.sender_phone} to{" "}
                        {item.receiver_name?.trim() || item.receiver_phone}
                      </Text>
                      {item.note?.trim() ? (
                        <Text className="mt-2 text-sm text-muted">{item.note}</Text>
                      ) : null}
                    </View>

                    <View className="items-end">
                      <View className="rounded-full border border-border bg-card px-3 py-2">
                        <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                          {formatAdminSource(item.source)}
                        </Text>
                      </View>
                      <Text className="mt-3 text-lg font-bold text-text">
                        {formatCurrency(item.amount)}
                      </Text>
                      <Text className="mt-1 text-xs text-muted">{formatDate(item.created_at)}</Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}
