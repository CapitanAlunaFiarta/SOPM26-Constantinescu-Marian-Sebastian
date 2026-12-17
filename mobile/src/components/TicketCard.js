import React, { forwardRef } from "react";
import { View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Text } from "./T";
import { FONTS } from "../theme";

const TicketCard = forwardRef(function TicketCard({ ticket }, ref) {
  return (
    <View
      ref={ref}
      collapsable={false}
      testID="ticket-card"
      style={{ backgroundColor: "#0a0a0a", borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: "#ff751f" }}
    >
      <View style={{ backgroundColor: "#ff751f", paddingVertical: 12, paddingHorizontal: 18, flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: "#000000", fontWeight: "700", fontSize: 12.5, letterSpacing: 0.5 }}>
          CINEMA <Text style={{ color: "#000000", fontFamily: FONTS.black, fontSize: 12.5 }}>NIII7</Text> BRAȘOV
        </Text>
        <Text style={{ color: "#000000", fontWeight: "700", fontSize: 12.5 }}>{ticket.hall ? `${ticket.format} · Sala ${ticket.hall}` : ticket.format}</Text>
      </View>

      <View style={{ padding: 22, alignItems: "center" }}>
        <Text style={{ color: "#fffdfd", fontFamily: FONTS.heading, fontSize: 21, lineHeight: 26, textAlign: "center" }}>{ticket.movieTitle}</Text>
        <Text style={{ color: "#d0cece", fontSize: 14, marginTop: 6 }}>{ticket.date} | Ora {ticket.time}</Text>
        <View style={{ borderWidth: 1, borderColor: "#ff751f", borderRadius: 6, paddingVertical: 8, paddingHorizontal: 16, marginTop: 14 }}>
          <Text style={{ color: "#fffdfd", fontWeight: "700", fontSize: 14 }}>LOCURI: {ticket.seats}</Text>
        </View>
        {ticket.snacksText ? <Text style={{ color: "#a3a3a3", marginTop: 10, fontSize: 13.5, textAlign: "center" }}>{ticket.snacksText}</Text> : null}
        <Text style={{ color: "#a3a3a3", marginTop: 4, fontSize: 13.5 }}>Total plătit: {ticket.price} RON</Text>
        <Text selectable testID="ticket-code" style={{ color: "#a3a3a3", fontFamily: FONTS.mono, marginTop: 12, fontSize: 11.5 }}>
          {ticket.id}
        </Text>
      </View>

      <View style={{ borderTopWidth: 2, borderStyle: "dashed", borderColor: "#3a3a3a", marginHorizontal: 16 }} />

      <View style={{ padding: 20, alignItems: "center" }}>
        <View style={{ backgroundColor: "#ffffff", padding: 12, borderRadius: 8, marginBottom: 10 }}>
          <QRCode value={ticket.qrValue} size={180} backgroundColor="#ffffff" color="#000000" ecl="M" />
        </View>
        <Text style={{ color: "#a3a3a3", fontWeight: "700", fontSize: 10.5, letterSpacing: 0.9, textAlign: "center" }}>CORPUL N — ACCES PE BAZĂ DE SCANARE QR</Text>
      </View>
    </View>
  );
});

export default TicketCard;
