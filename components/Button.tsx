import { ActivityIndicator, Pressable, Text } from "react-native";

type ButtonProps = {
  title: string;
  onPress: () => void | Promise<void>;
  isLoading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "ghost" | "danger";
};

export function Button({
  title,
  onPress,
  isLoading = false,
  disabled = false,
  variant = "primary",
}: ButtonProps) {
  const ghost = variant === "ghost";
  const danger = variant === "danger";
  const isDisabled = disabled || isLoading;

  return (
    <Pressable
      className={`min-h-[58px] items-center justify-center rounded-[22px] px-5 ${
        ghost
          ? "border border-border bg-card"
          : danger
            ? "border border-[#7F1D1D] bg-danger"
            : "border border-[#21F46D] bg-primary"
      } ${isDisabled ? "opacity-60" : ""}`}
      disabled={isDisabled}
      onPress={() => void onPress()}
    >
      {isLoading ? (
        <ActivityIndicator color={ghost ? "#FFFFFF" : "#0D0D0D"} />
      ) : (
        <Text className={`text-[15px] font-bold tracking-[0.2px] ${ghost ? "text-text" : "text-background"}`}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}
