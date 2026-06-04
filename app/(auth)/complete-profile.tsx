import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { Input } from "@/components/Input";
import { PhoneInput } from "@/components/PhoneInput";
import { useAuth } from "@/lib/auth";
import {
  TUNISIA_DIAL_CODE,
  formatPhoneDisplay,
  normalizePhone,
  validateName,
  validateWalletPhone,
} from "@/lib/utils";

export default function CompleteProfileScreen() {
  const { authBusy, createProfile } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(TUNISIA_DIAL_CODE);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  const handleContinue = async () => {
    const nameError = validateName(name);
    const normalizedPhone = normalizePhone(phone);
    const validationError = validateWalletPhone(normalizedPhone);

    if (nameError) {
      setFeedback({ tone: "error", title: "Name error", message: nameError });
      return;
    }

    if (validationError) {
      setFeedback({ tone: "error", title: "Phone error", message: validationError });
      return;
    }

    const error = await createProfile({
      name: name.trim(),
      phone: normalizedPhone,
    });

    if (error) {
      setFeedback({ tone: "error", title: "Profile error", message: error });
      return;
    }

    router.replace("/home");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      className="flex-1 bg-background"
    >
      <View className="flex-1 px-6 pb-10 pt-12">
        <View className="rounded-[32px] border border-border bg-card px-6 py-8">
          <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
            One more step
          </Text>
          <Text className="mt-4 text-4xl font-bold leading-tight text-text">
            Finish the wallet identity that people will pay.
          </Text>
          <Text className="mt-4 text-base leading-6 text-muted">
            Authentication uses email for now, but transfers still happen by phone number to match
            the wallet model in this project.
          </Text>
          <View className="mt-5 flex-row flex-wrap gap-2">
            <View className="rounded-full border border-border bg-background px-3 py-2">
              <Text className="text-[11px] font-semibold uppercase tracking-[1.8px] text-muted">
                Tunisia only
              </Text>
            </View>
            <View className="rounded-full border border-border bg-background px-3 py-2">
              <Text className="text-[11px] font-semibold uppercase tracking-[1.8px] text-muted">
                Fixed +216
              </Text>
            </View>
          </View>
        </View>

        <Card className="mt-6 gap-4">
          {feedback ? (
            <FeedbackBanner
              message={feedback.message}
              onClose={() => setFeedback(null)}
              title={feedback.title}
              tone={feedback.tone}
            />
          ) : null}
          <View>
            <Text className="mb-2 text-sm font-semibold text-text">Your name</Text>
            <Input
              autoCapitalize="words"
              onChangeText={setName}
              placeholder="Fatma Ben Ali"
              value={name}
            />
          </View>

          <View>
            <Text className="mb-2 text-sm font-semibold text-text">Wallet phone number</Text>
            <PhoneInput autoComplete="tel" onChangeText={setPhone} value={phone} />
            <Text className="mt-2 text-xs leading-5 text-muted">
              Tunisian format only. Example: {formatPhoneDisplay(`${TUNISIA_DIAL_CODE}12345678`)}
            </Text>
          </View>

          <Button isLoading={authBusy} onPress={handleContinue} title="Create wallet" />
        </Card>

        <View className="mt-auto pt-6">
          <Text className="text-center text-xs leading-5 text-muted">
            This phone number becomes your transfer identity inside the wallet.
          </Text>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
