import { Feather } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/lib/auth";

export default function TabsLayout() {
  const { appUser, session } = useAuth();
  const insets = useSafeAreaInsets();

  if (!session) {
    return <Redirect href="/login" />;
  }

  if (!appUser) {
    return <Redirect href="/complete-profile" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#00D54B",
        tabBarInactiveTintColor: "#7A7A7A",
        tabBarStyle: {
          backgroundColor: "#101010",
          borderTopColor: "#1F1F1F",
          height: 64 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 12),
          paddingTop: 10,
        },
        sceneStyle: {
          backgroundColor: "#0D0D0D",
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "700",
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused, size }) => (
            <Feather color={color} name="home" size={focused ? size + 1 : size} />
          ),
        }}
      />
      <Tabs.Screen
        name="send"
        options={{
          title: "Send",
          tabBarIcon: ({ color, focused, size }) => (
            <Feather color={color} name="send" size={focused ? size + 1 : size} />
          ),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: "Contacts",
          tabBarIcon: ({ color, focused, size }) => (
            <Feather color={color} name="users" size={focused ? size + 1 : size} />
          ),
        }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: "Inbox",
          tabBarIcon: ({ color, focused, size }) => (
            <Feather color={color} name="bell" size={focused ? size + 1 : size} />
          ),
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: "Activity",
          tabBarIcon: ({ color, focused, size }) => (
            <Feather color={color} name="clock" size={focused ? size + 1 : size} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused, size }) => (
            <Feather color={color} name="user" size={focused ? size + 1 : size} />
          ),
        }}
      />
    </Tabs>
  );
}
