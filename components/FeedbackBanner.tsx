import { Feather } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

type FeedbackBannerProps = {
  tone?: "success" | "error" | "info";
  title?: string;
  message: string;
  onClose?: () => void;
};

const TONE_STYLES = {
  success: {
    icon: "check-circle",
    iconColor: "#00D54B",
    border: "border-[#163321]",
    background: "bg-[#101a13]",
  },
  error: {
    icon: "alert-circle",
    iconColor: "#FF6B6B",
    border: "border-[#4A1F1F]",
    background: "bg-[#181112]",
  },
  info: {
    icon: "info",
    iconColor: "#A0A0A0",
    border: "border-border",
    background: "bg-card",
  },
} as const;

export function FeedbackBanner({
  tone = "info",
  title,
  message,
  onClose,
}: FeedbackBannerProps) {
  const styles = TONE_STYLES[tone];

  return (
    <View className={`rounded-[24px] border px-4 py-4 ${styles.border} ${styles.background}`}>
      <View className="flex-row items-start gap-3">
        <View className="pt-0.5">
          <Feather color={styles.iconColor} name={styles.icon as any} size={18} />
        </View>
        <View className="flex-1">
          {title ? <Text className="text-sm font-semibold text-text">{title}</Text> : null}
          <Text className={`${title ? "mt-1" : ""} text-sm leading-6 text-muted`}>{message}</Text>
        </View>
        {onClose ? (
          <Pressable className="rounded-full p-1" onPress={onClose}>
            <Feather color="#A0A0A0" name="x" size={16} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
