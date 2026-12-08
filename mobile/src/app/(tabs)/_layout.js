import React from "react";
import { Pressable } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../../components/T";
import { useApp } from "../../context/AppContext";
import { FONTS } from "../../theme";

const TABS = [
  { name: "index", title: "Program", icon: "film-outline" },
  { name: "bilete", title: "Biletele mele", icon: "ticket-outline" },
  { name: "scanner", title: "Scanner", icon: "qr-code-outline" },
  { name: "cont", title: "Cont", icon: "person-circle-outline" }
];

export default function TabsLayout() {
  const { colors, toggleTheme } = useApp();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: FONTS.heading, letterSpacing: 2, fontSize: 20 },
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={colors.mode === "dark" ? "Comută pe tema luminoasă" : "Comută pe tema întunecată"}
            onPress={toggleTheme}
            style={{ paddingHorizontal: 16 }}
          >
            <Text style={{ fontSize: 20 }}>{colors.mode === "dark" ? "☀️" : "🌙"}</Text>
          </Pressable>
        ),
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: FONTS.bodyBold, fontSize: 11 },
        sceneStyle: { backgroundColor: "transparent" }
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            headerTitle: () => (
              <Text style={{ fontFamily: FONTS.heading, fontSize: 22, letterSpacing: 2, color: colors.text }}>
                {tab.name === "index" ? (
                  <>
                    🎬 CINEMA <Text style={{ fontFamily: FONTS.heading, fontSize: 22, color: colors.accent }}>NIII7</Text>
                  </>
                ) : (
                  tab.title.toUpperCase()
                )}
              </Text>
            ),
            tabBarIcon: ({ color, size }) => <Ionicons name={tab.icon} color={color} size={size} />
          }}
        />
      ))}
    </Tabs>
  );
}
