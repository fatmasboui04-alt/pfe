import { PropsWithChildren } from "react";
import { View } from "react-native";

type CardProps = PropsWithChildren<{
  className?: string;
}>;

export function Card({ children, className = "" }: CardProps) {
  return (
    <View className={`overflow-hidden rounded-[28px] border border-border bg-card p-5 ${className}`}>
      {children}
    </View>
  );
}
