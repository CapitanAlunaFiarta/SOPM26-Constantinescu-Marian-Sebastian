import React, { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Text } from "../../components/T";
import { useFocusEffect } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useApp } from "../../context/AppContext";
import { serverTicketToLocal } from "../../lib/backend";
import { evaluateScan } from "../../lib/scan";
import { loadJson, saveJson } from "../../lib/storage";
import { Button, Card, StatusNote } from "../../components/ui";
import { FONTS } from "../../theme";

const PIN_KEY = "cinema_staff_pin";

const VERDICTS = {
  valid: { icon: "✅ BILET VALID", tone: "ok" },
  entered: { icon: "✅ INTRARE ACCEPTATĂ", tone: "ok" },
  used: { icon: "⚠️ BILET DEJA FOLOSIT", tone: "bad" },
  invalid: { icon: "❌ BILET INVALID", tone: "bad" },
  offline: { icon: "📡 FĂRĂ INTERNET", tone: "bad" },
  error: { icon: "❌ EROARE", tone: "bad" }
};

export default function ScannerScreen() {
  const { colors, tickets, addTicketFromServer } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const [result, setResult] = useState(null);
  const [staffOn, setStaffOn] = useState(false);
  const [pin, setPin] = useState("");
  const [importNote, setImportNote] = useState(null);
  const locked = useRef(false);

  useEffect(() => {
    loadJson(PIN_KEY, "", (v) => typeof v === "string").then(setPin);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  function changePin(value) {
    const clean = value.replace(/\D/g, "").slice(0, 6);
    setPin(clean);
    saveJson(PIN_KEY, clean);
  }

  async function handleScan({ data }) {
    if (locked.current) return;
    locked.current = true;
    setResult({ verdict: "checking" });
    setResult(await evaluateScan(data, { staffPin: staffOn && pin.length === 6 ? pin : "" }));
  }

  function scanAgain() {
    locked.current = false;
    setResult(null);
    setImportNote(null);
  }

  async function importTicket() {
    const local = serverTicketToLocal(result.ticket, result.sig);
    const added = await addTicketFromServer(local);
    setImportNote({ ok: true, text: added ? "Biletul a fost adăugat la biletele tale." : "Biletul e deja în lista ta." });
  }

  if (!permission) return <View style={{ flex: 1 }} />;

  if (!permission.granted) {
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: "center" }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700", textAlign: "center" }}>
          Scannerul are nevoie de cameră
        </Text>
        <Text style={{ color: colors.muted, textAlign: "center", marginVertical: 12 }}>
          Camera citește codul QR al biletului; verificarea se face pe server.
        </Text>
        {permission.canAskAgain ? (
          <Button title="Permite camera" onPress={requestPermission} />
        ) : (
          <Button title="Deschide setările telefonului" onPress={() => Linking.openSettings()} />
        )}
      </View>
    );
  }

  const verdict = result && VERDICTS[result.verdict];
  const fields = result?.fields;
  const owned = result?.ticket && tickets.some((t) => t.id === result.ticket.id);
  const showing = result && result.verdict !== "checking";

  return (
    <View style={{ flex: 1 }}>
      {focused ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={result ? undefined : handleScan}
        />
      ) : null}

      <View style={styles.top}>
        <Pressable
          testID="staff-toggle"
          accessibilityRole="switch"
          accessibilityState={{ checked: staffOn }}
          onPress={() => setStaffOn((v) => !v)}
          style={[styles.pill, { backgroundColor: staffOn ? colors.accent : "#000000aa" }]}
        >
          <Text style={{ color: "#ffffff", fontWeight: "700" }}>
            Mod personal la intrare: {staffOn ? "PORNIT" : "oprit"}
          </Text>
        </Pressable>
        {staffOn ? (
          <View style={{ marginTop: 8 }}>
            <TextInput
              testID="staff-pin"
              value={pin}
              onChangeText={changePin}
              placeholder="PIN personal (6 cifre)"
              placeholderTextColor="#cccccc"
              keyboardType="number-pad"
              secureTextEntry
              style={styles.pin}
            />
            <Text style={styles.hintText}>
              {pin.length === 6
                ? "Scanarea marchează biletul ca folosit."
                : "Introdu PIN-ul ca scanarea să marcheze biletele."}
            </Text>
          </View>
        ) : null}
      </View>

      {!result ? (
        <View style={styles.frameWrap} pointerEvents="none">
          <View style={styles.frame}>
            {["tl", "tr", "bl", "br"].map((c) => (
              <View
                key={c}
                style={[
                  styles.corner,
                  { borderColor: colors.accent },
                  c[0] === "t" ? { top: -2, borderTopWidth: 4 } : { bottom: -2, borderBottomWidth: 4 },
                  c[1] === "l" ? { left: -2, borderLeftWidth: 4 } : { right: -2, borderRightWidth: 4 }
                ]}
              />
            ))}
          </View>
        </View>
      ) : null}

      {!result ? (
        <View style={styles.hint} pointerEvents="none">
          <Text style={styles.hintText}>Îndreaptă camera spre codul QR al biletului</Text>
        </View>
      ) : (
        <View style={styles.sheet}>
          <Card style={{ borderColor: verdict ? (verdict.tone === "ok" ? colors.ok : colors.bad) : colors.border, borderWidth: 2, backgroundColor: colors.card, shadowColor: verdict?.tone === "ok" ? colors.ok : colors.bad, shadowOpacity: 0.6, shadowRadius: 20 }}>
            {showing ? (
              <>
                <Text
                  testID="scan-verdict"
                  style={{ color: verdict.tone === "ok" ? colors.ok : colors.bad, fontSize: 26, fontFamily: FONTS.heading, letterSpacing: 1 }}
                >
                  {verdict.icon}
                </Text>
                <Text style={{ color: colors.muted, marginTop: 4 }}>
                  {result.verdict === "offline"
                    ? "Biletele noi se verifică pe server. Conectează-te la internet și scanează din nou."
                    : result.detail}
                </Text>
                {fields && fields.film ? (
                  <View style={{ marginTop: 10 }}>
                    <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 22, textTransform: "uppercase" }}>{fields.film}</Text>
                    <Text style={{ color: colors.text }}>{fields.format} • {fields.data} • {fields.ora}</Text>
                    <Text style={{ color: colors.text }}>Locuri: {fields.locuri}</Text>
                    <Text style={{ color: colors.muted, marginTop: 2 }}>{fields.id}</Text>
                  </View>
                ) : null}
              </>
            ) : (
              <Text style={{ color: colors.text, fontWeight: "700" }}>Se verifică...</Text>
            )}
            <View style={{ marginTop: 12, gap: 8 }}>
              {showing && result.ticket && !owned && !importNote ? (
                <Button title="Adaugă la biletele mele" kind="outline" onPress={importTicket} />
              ) : null}
              <StatusNote note={importNote} />
              {showing ? <Button title="Scanează alt bilet" onPress={scanAgain} /> : null}
            </View>
          </Card>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: "absolute", top: 12, left: 12, right: 12 },
  pill: { alignSelf: "flex-start", borderRadius: 6, paddingVertical: 8, paddingHorizontal: 14 },
  frameWrap: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  frame: { width: 240, height: 240 },
  corner: { position: "absolute", width: 36, height: 36 },
  pin: { backgroundColor: "#000000cc", color: "#ffffff", borderRadius: 10, padding: 10 },
  hint: { position: "absolute", bottom: 32, left: 0, right: 0, alignItems: "center" },
  hintText: { color: "#ffffff", backgroundColor: "#000000aa", paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, marginTop: 6, alignSelf: "flex-start", overflow: "hidden" },
  sheet: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 16 }
});
