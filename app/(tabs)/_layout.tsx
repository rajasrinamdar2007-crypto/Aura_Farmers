import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Tabs } from "expo-router";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AssistantModal } from "@/components/AssistantModal";
import { HapticTab } from "@/components/haptic-tab";
import { colors } from "@/components/farmer-ui";
import { useApp } from "@/lib/app-context";

export default function TabLayout() {
  const { t, userRole, openAssistantWithQuery } = useApp();
  const insets = useSafeAreaInsets();
  const bottomPadding = Platform.OS === "web" ? 12 : Math.max(insets.bottom, 8);
  const isAdmin = userRole === "admin";

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.leaf,
          tabBarInactiveTintColor: colors.muted,
          tabBarButton: HapticTab,
          tabBarLabelStyle: styles.tabLabel,
          tabBarStyle: [styles.tabBar, { height: 66 + bottomPadding, paddingBottom: bottomPadding }],
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t("home"),
            href: isAdmin ? null : undefined,
            tabBarIcon: ({ color, size }) => (
              <MaterialIcons name="home-filled" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="schemes"
          options={{
            title: t("schemes"),
            href: isAdmin ? null : undefined,
            tabBarIcon: ({ color, size }) => (
              <MaterialIcons name="local-florist" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="autofill"
          options={{
            title: t("autofill"),
            href: isAdmin ? null : undefined,
            tabBarIcon: ({ color, size }) => (
              <MaterialIcons name="auto-awesome" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="vault"
          options={{
            title: t("vault"),
            href: isAdmin ? null : undefined,
            tabBarIcon: ({ color, size }) => (
              <MaterialIcons name="folder-special" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="database"
          options={{
            title: "Database",
            href: isAdmin ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <MaterialIcons name="storage" color={color as string} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: t("profile"),
            href: isAdmin ? null : undefined,
            tabBarIcon: ({ color, size }) => (
              <MaterialIcons name="person" color={color as string} size={size} />
            ),
          }}
        />
      </Tabs>

      {!isAdmin ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ask AI Doubt Assistant"
          onPress={() => openAssistantWithQuery()}
          style={[styles.fab, { bottom: 78 + bottomPadding }]}
        >
          <MaterialIcons name="support-agent" size={20} color="#FFFFFF" />
          <Text style={styles.fabText}>Ask AI</Text>
        </Pressable>
      ) : null}

      <AssistantModal />
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: { backgroundColor: colors.paper, borderTopColor: colors.line, borderTopWidth: 1, paddingTop: 8 },
  tabLabel: { fontSize: 10, fontWeight: "800" },
  fab: {
    position: "absolute",
    right: 16,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 23,
    backgroundColor: colors.leaf,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    shadowColor: "#14261C",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 6,
  },
  fabText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
});
