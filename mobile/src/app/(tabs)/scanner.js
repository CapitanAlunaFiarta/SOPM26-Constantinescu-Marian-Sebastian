import React, { useCallback, useRef, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useApp } from "../../context/AppContext";
import { verifyTicketQr } from "../../lib/tickets";
import { Button, Card } from "../../components/ui";

const REASONS = {
  ok: "Biletul este autentic.",
  missing: "Codul nu conține toate datele unui bilet.",
  unsigned: "Codul nu are semnătură.",
  tampered: "Datele nu corespund semnăturii: biletul a fost modificat.",
  foreign: "Acesta nu este un cod de bilet Cinema NIII7."
};

export default function ScannerScreen() {
  const { colors } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const [result, setResult] = useState(null);
  const locked = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  function handleScan({ data }) {
    if (locked.current) return;
    locked.current = true;
    setResult(verifyTicketQr(data));
  }

  function scanAgain() {
    locked.current = false;
    setResult(null);
  }

  if (!permission) return <View style={{ flex: 1 }} />;

  if (!permission.granted) {
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: "center" }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700", textAlign: "center" }}>
          Scannerul are nevoie de cameră
        </Text>
        <Text style={{ color: colors.muted, textAlign: "center", marginVertical: 12 }}>
          Validarea se face direct în aplicație, fără internet și fără a depinde de rețeaua calculatorului.
        </Text>
        {permission.canAskAgain ? (
          <Button title="Permite camera" onPress={requestPermission} />
        ) : (
          <Button title="Deschide setările telefonului" onPress={() => Linking.openSettings()} />
        )}
      </View>
    );
  }

  const fields = result?.fields;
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
      {!result ? (
        <View style={styles.hint} pointerEvents="none">
          <Text style={styles.hintText}>Îndreaptă camera spre codul QR al biletului</Text>
        </View>
      ) : (
        <View style={styles.sheet}>
          <Card style={{ borderColor: result.valid ? colors.ok : colors.bad, borderWidth: 2 }}>
            <Text
              testID="scan-verdict"
              style={{ color: result.valid ? colors.ok : colors.bad, fontSize: 22, fontWeight: "900" }}
            >
              {result.valid ? "✅ BILET VALID" : "❌ BILET INVALID"}
            </Text>
            <Text style={{ color: colors.muted, marginTop: 4 }}>{REASONS[result.reason]}</Text>
            {fields && fields.film ? (
              <View style={{ marginTop: 10 }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 17 }}>{fields.film}</Text>
                <Text style={{ color: colors.text }}>{fields.format} • {fields.data} • {fields.ora}</Text>
                <Text style={{ color: colors.text }}>Locuri: {fields.locuri}</Text>
                <Text style={{ color: colors.muted, marginTop: 2 }}>{fields.id}</Text>
              </View>
            ) : null}
            <View style={{ marginTop: 12 }}>
              <Button title="Scanează alt bilet" onPress={scanAgain} />
            </View>
          </Card>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { position: "absolute", bottom: 32, left: 0, right: 0, alignItems: "center" },
  hintText: { color: "#ffffff", backgroundColor: "#000000aa", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999 },
  sheet: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 16 }
});
