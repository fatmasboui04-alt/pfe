import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { formatCurrency, formatPhoneDisplay } from "@/lib/utils";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function prepareNotifications() {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("transactions", {
      name: "Transactions",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: [0, 200, 120, 200],
      lightColor: "#00D54B",
    });
  }

  return finalStatus === "granted";
}

export async function notifyIncomingTransfer(amount: number, senderPhone: string) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Money received",
      body: `${formatCurrency(amount)} arrived from ${formatPhoneDisplay(senderPhone)}.`,
      sound: "default",
    },
    trigger: null,
  });
}
