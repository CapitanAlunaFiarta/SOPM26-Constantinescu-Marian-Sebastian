import React, { forwardRef } from "react";
import { Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

const TicketCard = forwardRef(function TicketCard({ ticket }, ref) {
  return (
    <View
      ref={ref}
      collapsable={false}
      testID="ticket-card"
      style={{ backgroundColor: "#ffffff", borderRadius: 18, padding: 20, alignItems: "center" }}
    >
      <Text style={{ color: "#ff7a00", fontWeight: "800", letterSpacing: 2 }}>CINEMA NIII7 BRAȘOV</Text>
      <Text style={{ color: "#14141f", fontSize: 22, fontWeight: "800", marginTop: 8, textAlign: "center" }}>
        {ticket.movieTitle}
      </Text>
      <Text style={{ color: "#5c5c72", marginTop: 4 }}>
        {ticket.format} • {ticket.date} • {ticket.time}
      </Text>
      <Text style={{ color: "#14141f", fontWeight: "700", marginTop: 8, textAlign: "center" }}>
        Locuri: {ticket.seats}
      </Text>
      <View style={{ marginVertical: 16, padding: 8, backgroundColor: "#ffffff" }}>
        <QRCode value={ticket.qrValue} size={200} backgroundColor="#ffffff" color="#000000" ecl="M" />
      </View>
      <Text selectable testID="ticket-code" style={{ color: "#14141f", fontWeight: "700", letterSpacing: 1 }}>
        {ticket.id}
      </Text>
      <Text style={{ color: "#5c5c72", marginTop: 4 }}>{ticket.snacksText}</Text>
      <Text style={{ color: "#5c5c72", marginTop: 2 }}>Total plătit: {ticket.price} RON</Text>
    </View>
  );
});

export default TicketCard;
