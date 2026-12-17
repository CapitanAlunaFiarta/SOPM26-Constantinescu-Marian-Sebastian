import React, { forwardRef } from "react";
import { View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import QRCode from "react-native-qrcode-svg";
import { Text } from "./T";
import { FONTS } from "../theme";

function Info({ label, value }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: "#9ba1b0", fontSize: 10, letterSpacing: 1.5, fontFamily: FONTS.black }}>{label}</Text>
      <Text style={{ color: "#ffffff", fontSize: 14, marginTop: 2, fontFamily: FONTS.bodyBold }}>{value}</Text>
    </View>
  );
}

const TicketCard = forwardRef(function TicketCard({ ticket }, ref) {
  return (
    <View
      ref={ref}
      collapsable={false}
      testID="ticket-card"
      style={{ backgroundColor: "#12131a", borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" }}
    >
      <LinearGradient colors={["#ff6600", "#ff3300"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingVertical: 12, paddingHorizontal: 20 }}>
        <Text style={{ color: "#ffffff", fontFamily: FONTS.heading, letterSpacing: 3, fontSize: 16 }}>🎬 CINEMA NIII7 BRAȘOV</Text>
      </LinearGradient>

      <View style={{ padding: 20 }}>
        <Text style={{ color: "#ffffff", fontFamily: FONTS.heading, fontSize: 28, lineHeight: 32, textTransform: "uppercase" }}>
          {ticket.movieTitle}
        </Text>
        <View style={{ alignSelf: "flex-start", marginTop: 8, backgroundColor: "#ff6600", borderRadius: 4, paddingHorizontal: 10, paddingVertical: 3 }}>
          <Text style={{ color: "#000000", fontFamily: FONTS.heading, fontSize: 12 }}>{ticket.hall ? `${ticket.format} · SALA ${ticket.hall}` : `${ticket.format} EXPERIENCE`}</Text>
        </View>

        <View style={{ flexDirection: "row", marginTop: 18, gap: 10 }}>
          <Info label="DATA" value={ticket.date} />
          <Info label="ORA" value={ticket.time} />
        </View>
        <View style={{ marginTop: 14 }}>
          <Info label="LOCURI" value={ticket.seats} />
        </View>

        <View style={{ borderTopWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.25)", marginVertical: 18 }} />

        <View style={{ alignItems: "center" }}>
          <View style={{ backgroundColor: "#ffffff", padding: 12, borderRadius: 12 }}>
            <QRCode value={ticket.qrValue} size={190} backgroundColor="#ffffff" color="#000000" ecl="M" />
          </View>
          <Text selectable testID="ticket-code" style={{ color: "#ffffff", fontFamily: FONTS.bodyBold, letterSpacing: 1.5, marginTop: 12, fontSize: 13 }}>
            {ticket.id}
          </Text>
          <Text style={{ color: "#9ba1b0", marginTop: 6, fontSize: 12 }}>{ticket.snacksText}</Text>
          <Text style={{ color: "#ffb700", marginTop: 2, fontSize: 13, fontFamily: FONTS.bodyBold }}>Total plătit: {ticket.price} RON</Text>
        </View>
      </View>
    </View>
  );
});

export default TicketCard;
