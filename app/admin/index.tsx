import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { getAdminAccess } from "@/lib/admin";
import { useAuth } from "@/lib/auth";

export default function AdminIndexScreen() {
  const { session, signOut } = useAuth();
  const [checkingAccess, setCheckingAccess] = useState(Boolean(session));
  const [isAdmin, setIsAdmin] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      setCheckingAccess(false);
      setIsAdmin(false);
      return;
    }

    let active = true;

    const run = async () => {
      setCheckingAccess(true);
      const result = await getAdminAccess();

      if (!active) {
        return;
      }

      setIsAdmin(result.isAdmin);
      setAccessError(result.error ?? null);
      setCheckingAccess(false);
    };

    void run();

    return () => {
      active = false;
    };
  }, [session]);

  if (!session) {
    return <Redirect href={"/admin/login" as never} />;
  }

  if (checkingAccess) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <ActivityIndicator color="#00D54B" size="large" />
        <Text className="mt-4 text-base font-semibold text-text">Checking admin access...</Text>
      </View>
    );
  }

  if (isAdmin) {
    return <Redirect href={"/admin/dashboard" as never} />;
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-6">
      <Card className="w-full max-w-[520px] items-center gap-4">
        <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
          Admin
        </Text>
        <Text className="text-center text-3xl font-bold text-text">Access denied</Text>
        <Text className="text-center text-sm leading-6 text-muted">
          This account is signed in but it is not registered in the admin dashboard role table.
        </Text>
        {accessError ? <Text className="text-center text-sm text-danger">{accessError}</Text> : null}
        <View className="w-full gap-3">
          <Button onPress={signOut} title="Sign out" />
          <Button onPress={signOut} title="Back to admin login" variant="ghost" />
        </View>
      </Card>
    </View>
  );
}
