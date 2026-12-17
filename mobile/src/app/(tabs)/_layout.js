import React from "react";
import { Pressable } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../../context/AppContext";
import { FONTS } from "../../theme";
import { HeaderLogo } from "../../components/BrandLogo";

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
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: FONTS.heading, fontSize: 20 },
        headerTitleAlign: "left",
        headerStyle: { backgroundColor: colors.bg },
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={colors.mode === "dark" ? "Comută pe tema luminoasă" : "Comută pe tema întunecată"}
            onPress={toggleTheme}
            style={({ pressed }) => ({ width: 40, height: 40, marginRight: 16, borderRadius: 8, borderWidth: 1, borderColor: pressed ? colors.accent : colors.border, backgroundColor: colors.elevated, alignItems: "center", justifyContent: "center" })}
          >
            <Ionicons name={colors.mode === "dark" ? "sunny-outline" : "moon-outline"} size={18} color={colors.accentText} />
          </Pressable>
        ),
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: FONTS.bodyBold, fontSize: 9.5, letterSpacing: 0.3, textTransform: "uppercase" },
        sceneStyle: { backgroundColor: "transparent" }
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            headerTitle: () => <HeaderLogo color={colors.text} />,
            tabBarIcon: ({ color, size }) => <Ionicons name={tab.icon} color={color} size={size} />
          }}
        />
      ))}
    </Tabs>
  );
}
