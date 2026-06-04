import { TextInput, TextInputProps } from "react-native";

export function Input(props: TextInputProps) {
  return (
    <TextInput
      {...props}
      className="min-h-[58px] rounded-[22px] border border-border bg-background px-4 text-base font-medium text-text"
      placeholderTextColor="#6F6F6F"
      selectionColor="#00D54B"
    />
  );
}
