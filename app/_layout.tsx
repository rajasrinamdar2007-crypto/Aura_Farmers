import "@/global.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Redirect, Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { ActivityIndicator, View } from "react-native";
import "@/lib/_core/nativewind-pressable";
import { ThemeProvider } from "@/lib/theme-provider";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { trpc, createTRPCClient } from "@/lib/trpc";
import { initManusRuntime } from "@/lib/_core/manus-runtime";
import { AppProvider, useApp } from "@/lib/app-context";

export const unstable_settings = { anchor: "(tabs)" };

function AppNavigation() {
  const { profileLoaded, hasTestLogin, userRole } = useApp();
  const pathname = usePathname();
  if (!profileLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFDF7" }}>
        <ActivityIndicator color="#2F7654" />
      </View>
    );
  }
  if (!hasTestLogin && pathname !== "/login") return <Redirect href="/login" />;
  if (hasTestLogin && userRole === "admin" && pathname !== "/database") {
    return <Redirect href="/(tabs)/database" />;
  }
  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="advisory" />
        <Stack.Screen name="login" />
        <Stack.Screen name="oauth/callback" />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
      }),
  );
  const [trpcClient] = useState(() => createTRPCClient());

  useEffect(() => {
    initManusRuntime();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          <AppProvider>
            <ThemeProvider>
              <SafeAreaProvider>
                <AppNavigation />
              </SafeAreaProvider>
            </ThemeProvider>
          </AppProvider>
        </QueryClientProvider>
      </trpc.Provider>
    </GestureHandlerRootView>
  );
}
