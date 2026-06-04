import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { formatCurrency, formatPhoneDisplay } from "@/lib/utils";

export default function ReceiptScreen() {
  const params = useLocalSearchParams<{
    type?: "single" | "bulk";
    id?: string;
    amount?: string;
    total?: string;
    count?: string;
    recipient?: string;
    label?: string;
    note?: string;
  }>();

  const type = params.type === "bulk" ? "bulk" : "single";
  const amount = Number(params.amount ?? "0");
  const total = Number(params.total ?? params.amount ?? "0");
  const count = Number(params.count ?? "1");
  const recipient = params.recipient ?? "";
  const label = params.label?.trim() ?? "";
  const note = params.note?.trim() ?? "";
  const sourceLabel =
    type === "bulk" ? "Backend batch" : label ? "Labelled transfer" : "Single transfer";

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 20, justifyContent: "center", flexGrow: 1 }}
    >
      <Card className="items-center gap-5">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-[#101a13]">
          <Feather color="#00D54B" name="check" size={34} />
        </View>

        <View className="items-center">
          <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
            Payment complete
          </Text>
          <Text className="mt-3 text-center text-3xl font-bold text-text">
            {type === "bulk" ? "Bulk send finished" : "Transfer finished"}
          </Text>
          <Text className="mt-3 text-center text-sm leading-6 text-muted">
            {type === "bulk"
              ? `${count} contacts were paid in one backend batch.`
              : "Your transfer was recorded successfully."}
          </Text>
          <View className="mt-4 rounded-full border border-border bg-card px-4 py-2">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
              {sourceLabel}
            </Text>
          </View>
        </View>

        <View className="w-full rounded-2xl border border-[#163321] bg-[#101a13] px-4 py-5">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
            {type === "bulk" ? "Total sent" : "Amount sent"}
          </Text>
          <Text className="mt-2 text-3xl font-bold text-text">
            {formatCurrency(type === "bulk" ? total : amount)}
          </Text>
        </View>

        {type === "bulk" ? (
          <View className="w-full flex-row gap-3">
            <Card className="flex-1">
              <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Recipients</Text>
              <Text className="mt-2 text-lg font-semibold text-text">{count}</Text>
            </Card>
            <Card className="flex-1">
              <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Amount each</Text>
              <Text className="mt-2 text-lg font-semibold text-text">{formatCurrency(amount)}</Text>
            </Card>
          </View>
        ) : recipient ? (
          <Card className="w-full">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Recipient</Text>
            <Text className="mt-2 text-base font-semibold text-text">{formatPhoneDisplay(recipient)}</Text>
          </Card>
        ) : null}

        {label ? (
          <Card className="w-full">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Label</Text>
            <Text className="mt-2 text-base font-semibold text-text">{label}</Text>
          </Card>
        ) : null}

        {note ? (
          <Card className="w-full">
            <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Note</Text>
            <Text className="mt-2 text-base font-semibold text-text">{note}</Text>
          </Card>
        ) : null}

        <View className="w-full gap-3">
          <Button
            onPress={() => {
              if (!params.id) {
                router.replace("/activity");
                return;
              }

              router.replace({
                pathname: "/transaction/[id]",
                params: { id: params.id },
              });
            }}
            title={type === "bulk" ? "View batch details" : "View transaction"}
          />
          <Button onPress={() => router.replace("/home")} title="Done" variant="ghost" />
        </View>
      </Card>

      <Pressable className="items-center" onPress={() => router.replace("/activity")}>
        <Text className="text-sm font-semibold text-primary">Go to activity</Text>
      </Pressable>
    </ScrollView>
  );
}
