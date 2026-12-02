
import {
  Stack,
  ThemeProvider,
  DarkTheme,
  DefaultTheme,
} from "expo-router";

import "../global.css";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useColorScheme } from "react-native";
import { AnimatedSplashOverlay } from "@/components/animated-icon";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SafeAreaProvider>
      <ThemeProvider
        value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
      >
        <AnimatedSplashOverlay />

        <Stack
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
            gestureEnabled: true,
            animationDuration: 250,
          }}
        >
          <Stack.Screen name="index" />

          <Stack.Screen
            name="login"
            options={{
              animation: "fade",
              gestureEnabled: false,
            }}
          />

          <Stack.Screen name="register" />

          <Stack.Screen name="services" />

          <Stack.Screen
            name="(tabs)"
            options={{
              gestureEnabled: false,
            }}
          />

          <Stack.Screen
            name="customer/[id]"
            options={{
              headerShown: false,
              animation: "slide_from_right",
              gestureEnabled: true,
            }}
          />

          <Stack.Screen name="explore" />
        </Stack>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
