import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { getAdminAccess } from "@/lib/admin";
import { useAuth } from "@/lib/auth";

export default function IndexScreen() {
  const { appUser, session } = useAuth();
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!session || appUser) {
      setCheckingAdmin(false);
      setIsAdmin(false);
      return;
    }

    let active = true;

    const run = async () => {
      setCheckingAdmin(true);
      const result = await getAdminAccess();

      if (!active) {
        return;
      }

      setIsAdmin(result.isAdmin);
      setCheckingAdmin(false);
    };

    void run();

    return () => {
      active = false;
    };
  }, [appUser, session]);

  if (!session) {
    return <Redirect href="/login" />;
  }

  if (appUser) {
    return <Redirect href="/home" />;
  }

  if (checkingAdmin) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <ActivityIndicator color="#00D54B" size="large" />
        <Text className="mt-4 text-base font-semibold text-text">Loading account...</Text>
      </View>
    );
  }

  if (isAdmin) {
    return <Redirect href={"/admin/dashboard" as never} />;
  }

  return <Redirect href="/complete-profile" />;
}
