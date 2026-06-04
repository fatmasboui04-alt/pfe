import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { Input } from "@/components/Input";
import { useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { validateEmail } from "@/lib/utils";

export default function LoginScreen() {
  const { authBusy, signInWithOtp, verifyOtp } = useAuth();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    title: string;
    message: string;
  } | null>(null);

  const handleSendOtp = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const validationError = validateEmail(normalizedEmail);

    if (validationError) {
      setFeedback({ tone: "error", title: "Email error", message: validationError });
      return;
    }

    const error = await signInWithOtp(normalizedEmail);

    if (error) {
      setFeedback({ tone: "error", title: "OTP error", message: error });
      return;
    }

    setEmail(normalizedEmail);
    setOtpSent(true);
    setFeedback({
      tone: "success",
      title: "Code sent",
      message: `We requested an OTP for ${normalizedEmail}.`,
    });
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6,8}$/.test(otp.trim())) {
      setFeedback({
        tone: "error",
        title: "Code error",
        message: "Enter the 6 to 8 digit code from your email.",
      });
      return;
    }

    const error = await verifyOtp(email, otp);

    if (error) {
      setFeedback({ tone: "error", title: "Verification error", message: error });
      return;
    }

    setOtp("");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      className="flex-1 bg-background"
    >
      <View className="flex-1 px-6 pb-10 pt-12">
        <View className="rounded-[32px] border border-[#163321] bg-[#101a13] px-6 py-8">
          <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">TuniCash</Text>
          <Text className="mt-4 text-4xl font-bold leading-tight text-text">
            Tunisian wallet flows, tightened into one clean demo.
          </Text>
          <Text className="mt-4 text-base leading-6 text-muted">
            Use email OTP to enter the app, then attach a wallet phone number for internal
            transfers.
          </Text>
          <View className="mt-5 flex-row flex-wrap gap-2">
            <View className="rounded-full border border-border bg-card px-3 py-2">
              <Text className="text-[11px] font-semibold uppercase tracking-[1.8px] text-muted">
                Email OTP
              </Text>
            </View>
            <View className="rounded-full border border-border bg-card px-3 py-2">
              <Text className="text-[11px] font-semibold uppercase tracking-[1.8px] text-muted">
                Wallet phone
              </Text>
            </View>
            <View className="rounded-full border border-border bg-card px-3 py-2">
              <Text className="text-[11px] font-semibold uppercase tracking-[1.8px] text-muted">
                P2P demo
              </Text>
            </View>
          </View>
        </View>

        <Card className="mt-6">
          {!isSupabaseConfigured ? (
            <View className="gap-3">
              <Text className="text-lg font-semibold text-text">Missing Supabase config</Text>
              <Text className="text-sm leading-6 text-muted">
                Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to a `.env`
                file, then restart Expo.
              </Text>
            </View>
          ) : (
            <View className="gap-4">
              {feedback ? (
                <FeedbackBanner
                  message={feedback.message}
                  onClose={() => setFeedback(null)}
                  title={feedback.title}
                  tone={feedback.tone}
                />
              ) : null}
              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Email</Text>
                <Input
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  value={email}
                />
                <Text className="mt-2 text-xs leading-5 text-muted">
                  Supabase will email you a one-time code.
                </Text>
              </View>

              {otpSent ? (
                <View>
                  <Text className="mb-2 text-sm font-semibold text-text">OTP code</Text>
                  <Input
                    keyboardType="number-pad"
                    maxLength={8}
                    onChangeText={setOtp}
                    placeholder="12345678"
                    value={otp}
                  />
                  <Text className="mt-2 text-xs leading-5 text-muted">
                    Paste the numeric code exactly as it appears in your email.
                  </Text>
                </View>
              ) : null}

              <Button
                isLoading={authBusy}
                onPress={otpSent ? handleVerifyOtp : handleSendOtp}
                title={otpSent ? "Verify code" : "Send OTP"}
              />

              {otpSent ? (
                <Pressable disabled={authBusy} onPress={handleSendOtp}>
                  <Text className="text-center text-sm font-semibold text-primary">Resend code</Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </Card>

        <View className="mt-auto pt-6">
          <Text className="text-center text-xs leading-5 text-muted">
            This app simulates wallet balances inside Supabase only. No banks or cards are linked.
          </Text>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
