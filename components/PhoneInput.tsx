import { Text, TextInput, TextInputProps, View } from "react-native";

import { TUNISIA_DIAL_CODE, TUNISIA_FLAG, getLocalPhoneDigits } from "@/lib/utils";

type PhoneInputProps = Omit<TextInputProps, "value" | "onChangeText"> & {
  value: string;
  onChangeText: (value: string) => void;
};

export function PhoneInput({ value, onChangeText, ...props }: PhoneInputProps) {
  return (
    <View className="min-h-14 flex-row items-center rounded-2xl border border-border bg-background px-4">
      <View className="mr-3 flex-row items-center gap-2 border-r border-border pr-3">
        <Text className="text-lg">{TUNISIA_FLAG}</Text>
        <Text className="text-base font-semibold text-text">{TUNISIA_DIAL_CODE}</Text>
      </View>
      <TextInput
        {...props}
        className="flex-1 text-base text-text"
        keyboardType="number-pad"
        maxLength={8}
        onChangeText={(text) => {
          const digits = text.replace(/\D/g, "").slice(0, 8);
          onChangeText(`${TUNISIA_DIAL_CODE}${digits}`);
        }}
        placeholder="12 345 678"
        placeholderTextColor="#6F6F6F"
        selectionColor="#00D54B"
        value={getLocalPhoneDigits(value)}
      />
    </View>
  );
}
