import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppProvider, useApp } from "../context/AppContext";
import { configureNotifications } from "../lib/reminders";

configureNotifications();

function Shell() {
  const { ready, colors } = useApp();
  if (!ready) return null;
  return (
    <>
      <StatusBar style={colors.mode === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg }
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="film/[id]" options={{ title: "Rezervare" }} />
        <Stack.Screen name="bilet/[id]" options={{ title: "Biletul tău" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
