import { useEffect, useState } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { Input } from "@/components/Input";
import { PhoneInput } from "@/components/PhoneInput";
import { useAuth } from "@/lib/auth";
import {
  TUNISIA_DIAL_CODE,
  formatDate,
  formatPhoneDisplay,
  normalizePhone,
  validateName,
  validateWalletPhone,
} from "@/lib/utils";
import { getActivity, getWalletSnapshot, subscribeToWalletRealtime } from "@/lib/wallet";
import { ActivityRow } from "@/types";

export default function ProfileScreen() {
  const { appUser, authBusy, refreshProfile, session, signOut, updateProfile } = useAuth();
  const [name, setName] = useState(appUser?.name ?? "");
  const [phone, setPhone] = useState(appUser?.phone ?? TUNISIA_DIAL_CODE);
  const [refreshing, setRefreshing] = useState(false);
  const [balance, setBalance] = useState(0);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    setName(appUser?.name ?? "");
    setPhone(appUser?.phone ?? TUNISIA_DIAL_CODE);
  }, [appUser?.name, appUser?.phone]);

  useEffect(() => {
    const loadProfileData = async () => {
      const [walletResult, activityResult] = await Promise.all([getWalletSnapshot(), getActivity()]);

      if (!walletResult.error) {
        setBalance(walletResult.balance ?? 0);
      }

      if (!activityResult.error) {
        setActivity(activityResult.items);
      }
    };

    void loadProfileData();
  }, []);

  useEffect(() => {
    if (!appUser?.id) {
      return;
    }

    return subscribeToWalletRealtime(
      "profile-realtime",
      async () => {
        const [walletResult, activityResult] = await Promise.all([getWalletSnapshot(), getActivity()]);
        if (!walletResult.error) {
          setBalance(walletResult.balance ?? 0);
        }
        if (!activityResult.error) {
          setActivity(activityResult.items);
        }
      },
      appUser.id
    );
  }, [appUser?.id]);

  const handleSaveProfile = async () => {
    const nameValidationError = validateName(name);
    const normalizedPhone = normalizePhone(phone);
    const phoneValidationError = validateWalletPhone(normalizedPhone);

    if (nameValidationError) {
      setFeedback({ tone: "error", title: "Name error", message: nameValidationError });
      return false;
    }

    if (phoneValidationError) {
      setFeedback({ tone: "error", title: "Phone error", message: phoneValidationError });
      return false;
    }

    const error = await updateProfile({
      name: name.trim(),
      phone: normalizedPhone,
    });

    if (error) {
      setFeedback({ tone: "error", title: "Profile error", message: error });
      return false;
    }

    setName(name.trim());
    setPhone(normalizedPhone);
    setFeedback({
      tone: "success",
      title: "Profile updated",
      message: "Your wallet identity was updated.",
    });
    return true;
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshProfile();
    const [walletResult, activityResult] = await Promise.all([getWalletSnapshot(), getActivity()]);
    if (!walletResult.error) {
      setBalance(walletResult.balance ?? 0);
    }
    if (!activityResult.error) {
      setActivity(activityResult.items);
    }
    setRefreshing(false);
  };

  const receivedCount = activity.filter((item) => item.direction === "received").length;
  const sentCount = activity.filter((item) => item.direction === "sent").length;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 20 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#00D54B" />
      }
    >
      <View className="mt-10">
        <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">Profile</Text>
        <Text className="mt-3 text-3xl font-bold text-text">
          Your wallet identity and account settings.
        </Text>
      </View>

      {feedback ? (
        <FeedbackBanner
          message={feedback.message}
          onClose={() => setFeedback(null)}
          title={feedback.title}
          tone={feedback.tone}
        />
      ) : null}

      <View className="overflow-hidden rounded-[30px] border border-[#163321] bg-[#101a13] px-6 py-6">
        <View className="flex-row items-center gap-4">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-primary">
            <Text className="text-xl font-bold text-background">
              {(appUser?.name?.trim()?.[0] ?? session?.user.email?.[0] ?? "U").toUpperCase()}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="text-xl font-bold text-text">
              {appUser?.name?.trim() || "Wallet user"}
            </Text>
            <Text className="mt-1 text-sm text-muted">
              {session?.user.email ?? "No email"}
            </Text>
          </View>
        </View>
      </View>

      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Balance</Text>
          <Text className="mt-3 text-2xl font-bold text-text">{balance.toFixed(2)} TND</Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Transfers</Text>
          <Text className="mt-3 text-2xl font-bold text-text">{activity.length}</Text>
        </Card>
      </View>

      <Card className="gap-4">
        <View>
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Name</Text>
          <Text className="mt-2 text-base font-semibold text-text">
            {appUser?.name?.trim() ? appUser.name : "Not set"}
          </Text>
        </View>
        <View>
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Email</Text>
          <Text className="mt-2 text-base font-semibold text-text">
            {session?.user.email ?? "No email"}
          </Text>
        </View>
        <View>
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Wallet phone</Text>
          <Text className="mt-2 text-base font-semibold text-text">
            {appUser?.phone ? formatPhoneDisplay(appUser.phone) : "Not set"}
          </Text>
        </View>
        <View>
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Wallet created</Text>
          <Text className="mt-2 text-base font-semibold text-text">
            {appUser?.created_at ? formatDate(appUser.created_at) : "Not available"}
          </Text>
        </View>
      </Card>

      <View className="flex-row gap-3">
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Received</Text>
          <Text className="mt-3 text-2xl font-bold text-primary">{receivedCount}</Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Sent</Text>
          <Text className="mt-3 text-2xl font-bold text-danger">{sentCount}</Text>
        </Card>
      </View>

      <View className="gap-3">
        <Button onPress={() => setProfileModalOpen(true)} title="Edit profile" variant="ghost" />
        <Button onPress={signOut} title="Sign out" variant="ghost" />
      </View>

      <Modal
        animationType="slide"
        onRequestClose={() => setProfileModalOpen(false)}
        transparent
        visible={profileModalOpen}
      >
        <View className="flex-1 justify-end bg-black/70">
          <View className="rounded-t-[32px] bg-background px-6 pb-10 pt-6">
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-bold text-text">Edit profile</Text>
              <Pressable onPress={() => setProfileModalOpen(false)}>
                <Text className="text-sm font-semibold text-primary">Close</Text>
              </Pressable>
            </View>

            <View className="mt-6 gap-4">
              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Name</Text>
                <Input
                  autoCapitalize="words"
                  onChangeText={setName}
                  placeholder="Fatma Ben Ali"
                  value={name}
                />
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Wallet phone</Text>
              <PhoneInput autoComplete="tel" onChangeText={setPhone} value={phone} />
              </View>

              <Text className="text-xs leading-5 text-muted">
                This number is how other users send you money inside the app.
              </Text>
              <Button
                isLoading={authBusy}
                onPress={async () => {
                  const success = await handleSaveProfile();
                  if (success) {
                    setProfileModalOpen(false);
                  }
                }}
                title="Save profile"
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
