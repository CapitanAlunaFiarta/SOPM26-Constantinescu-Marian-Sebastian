import React from "react";
import { View } from "react-native";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { Oswald_500Medium } from "@expo-google-fonts/oswald/500Medium";
import { Oswald_700Bold } from "@expo-google-fonts/oswald/700Bold";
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
    [FONTS.headingMd]: Oswald_500Medium,
    [FONTS.heading]: Oswald_700Bold,
    [FONTS.body]: Montserrat_500Medium,
    [FONTS.bodyBold]: Montserrat_700Bold,
    [FONTS.black]: Montserrat_800ExtraBold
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
      <LinearGradient
        pointerEvents="none"
        colors={[colors.backdrop, "transparent"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 380 }}
      />
      <ThemeProvider value={navTheme}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: FONTS.heading, letterSpacing: 2 },
          contentStyle: { backgroundColor: "transparent" }
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="film/[id]" options={{ title: "REZERVARE" }} />
        <Stack.Screen name="bilet/[id]" options={{ title: "BILETUL TĂU" }} />
        <Stack.Screen name="admin" options={{ title: "PANOU ADMIN" }} />
        <Stack.Screen name="plata" options={{ title: "PLATĂ" }} />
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
