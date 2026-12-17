import React from "react";
import { View } from "react-native";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Montserrat_500Medium } from "@expo-google-fonts/montserrat/500Medium";
import { Montserrat_700Bold } from "@expo-google-fonts/montserrat/700Bold";
import { Montserrat_800ExtraBold } from "@expo-google-fonts/montserrat/800ExtraBold";
import { AppProvider, useApp } from "../context/AppContext";
import { configureNotifications } from "../lib/reminders";
import { FONTS } from "../theme";

configureNotifications();

function Shell() {
  const { ready, colors } = useApp();
  const [fontsLoaded, fontError] = useFonts({
    Montserrat_500Medium,
    Montserrat_700Bold,
    Montserrat_800ExtraBold
  });
  if (!ready || !(fontsLoaded || fontError)) return null;
  const base = colors.mode === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: "transparent", card: colors.bg, text: colors.text, border: colors.border, primary: colors.accent }
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={colors.mode === "dark" ? "light" : "dark"} />
      <ThemeProvider value={navTheme}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: FONTS.heading, fontSize: 17 },
          contentStyle: { backgroundColor: "transparent" }
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="film/[id]" options={{ title: "Rezervare" }} />
        <Stack.Screen name="bilet/[id]" options={{ title: "Biletul tău" }} />
        <Stack.Screen name="admin" options={{ title: "Panou admin" }} />
        <Stack.Screen name="plata" options={{ title: "Plată" }} />
      </Stack>
      </ThemeProvider>
    </View>
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
