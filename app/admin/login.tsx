import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { Input } from "@/components/Input";
import { getAdminAccess, signInAdminWithPassword } from "@/lib/admin";
import { useAuth } from "@/lib/auth";
import { validateEmail } from "@/lib/utils";

export default function AdminLoginScreen() {
  const { session, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(Boolean(session));
  const [isAdmin, setIsAdmin] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    title: string;
    message: string;
  } | null>(null);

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
      setCheckingAccess(false);

      if (result.error) {
        setFeedback({
          tone: "error",
          title: "Access check failed",
          message: result.error,
        });
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [session]);

  const handleSignIn = async () => {
    const emailError = validateEmail(email);

    if (emailError) {
      setFeedback({ tone: "error", title: "Email error", message: emailError });
      return;
    }

    if (!password.trim()) {
      setFeedback({
        tone: "error",
        title: "Password error",
        message: "Password is required.",
      });
      return;
    }

    setSubmitting(true);
    const result = await signInAdminWithPassword(email.trim().toLowerCase(), password);
    setSubmitting(false);

    if (result.error) {
      setFeedback({
        tone: "error",
        title: "Login failed",
        message: result.error,
      });
      return;
    }

    setFeedback({
      tone: "success",
      title: "Signed in",
      message: "Admin session created. Checking dashboard access now.",
    });
  };

  if (session && checkingAccess) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <ActivityIndicator color="#00D54B" size="large" />
        <Text className="mt-4 text-base font-semibold text-text">Checking admin access...</Text>
      </View>
    );
  }

  if (session && isAdmin) {
    return <Redirect href={"/admin/dashboard" as never} />;
  }

  return (
    <View className="flex-1 bg-background px-6 py-10">
      <View className="mx-auto w-full max-w-[540px] flex-1 justify-center">
        <Card className="gap-6">
          <View>
            <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
              Admin dashboard
            </Text>
            <Text className="mt-3 text-4xl font-bold text-text">Sign in</Text>
            <Text className="mt-3 text-sm leading-6 text-muted">
              This web surface uses the same Supabase project as the wallet app. Admin accounts
              must already exist in Supabase Auth and in the admin role table.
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

          <View className="gap-4">
            <View>
              <Text className="mb-2 text-sm font-semibold text-text">Admin email</Text>
              <Input
                autoCapitalize="none"
                keyboardType="email-address"
                onChangeText={setEmail}
                placeholder="admin@company.com"
                value={email}
              />
            </View>
            <View>
              <Text className="mb-2 text-sm font-semibold text-text">Password</Text>
              <Input
                autoCapitalize="none"
                onChangeText={setPassword}
                placeholder="Enter admin password"
                secureTextEntry
                value={password}
              />
            </View>
          </View>

          <View className="gap-3">
            <Button isLoading={submitting} onPress={handleSignIn} title="Sign in" />

            {session && !isAdmin ? (
              <Button onPress={signOut} title="Sign out current session" variant="ghost" />
            ) : null}
          </View>
        </Card>
      </View>
    </View>
  );
}
