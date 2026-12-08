import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Text } from "../components/T";
import { useApp } from "../context/AppContext";
import { confirmCheckout, serverTicketToLocal } from "../lib/backend";
import { Button } from "../components/ui";

export default function PaymentReturnScreen() {
  const { session_id: sessionId, status } = useLocalSearchParams();
  const { colors, addTicketFromServer } = useApp();
  const router = useRouter();
  const [message, setMessage] = useState("Se confirmă plata...");

  useEffect(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (!sessionId || status === "canceled") {
      setMessage("Plata a fost anulată.");
      return;
    }
    confirmCheckout(String(sessionId)).then(async (res) => {
      if (res.status !== "created") {
        setMessage("Plata nu a putut fi confirmată.");
        return;
      }
      const ticket = serverTicketToLocal(res.ticket, res.ticket.sig);
      await addTicketFromServer(ticket);
      router.replace(`/bilet/${ticket.id}`);
    });
  }, []);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}>
      <Text style={{ color: colors.text, fontSize: 18, textAlign: "center" }}>{message}</Text>
      <Button title="Înapoi la program" kind="outline" onPress={() => router.replace("/")} />
    </View>
  );
}
