import React, { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, TextInput, View } from "react-native";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import { isKnownPromo, priceOrder } from "../lib/catalog";
import { validatePaymentForm } from "../lib/validation";
import { Button } from "./ui";
import { FONTS } from "../theme";

const EMPTY_FORM = { email: "", cardName: "", cardNumber: "", cardExpiry: "", cardCvv: "" };

function formatExpiry(text) {
  const digits = text.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

function formatRemaining(ms) {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export default function PaymentModal({
  visible, details = [], ticketsTotal, snacksTotal, member = null, wheelPercent = 0, onClose, onConfirm, expiresAt, onExpire, stripe
}) {
  const { colors } = useApp();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!visible || !expiresAt) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [visible, expiresAt]);

  const remaining = expiresAt ? Math.max(0, expiresAt - now) : null;
  useEffect(() => {
    if (visible && remaining === 0 && !submitting.current) onExpire?.();
  }, [visible, remaining, onExpire]);
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, email: member?.email || "" }));
  useEffect(() => {
    if (visible && member?.email) setForm((prev) => (prev.email ? prev : { ...prev, email: member.email }));
  }, [visible, member?.email]);
  const [errors, setErrors] = useState({});
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState(null);
  const [promoNote, setPromoNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  const price = priceOrder({ ticketsTotal, snacksTotal, tier: member?.tier, wheelPercent, promo: promo || "" });
  const finalTotal = price.total;

  const setField = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  function close() {
    setForm({ ...EMPTY_FORM, email: member?.email || "" });
    setErrors({});
    setPromoInput("");
    setPromo(null);
    setPromoNote(null);
    onClose();
  }

  function applyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (promo) return setPromoNote({ ok: false, text: "Ai aplicat deja un cod." });
    if (!isKnownPromo(code)) return setPromoNote({ ok: false, text: "Cod promoțional invalid." });
    setPromo(code);
    setPromoNote({
      ok: true,
      text: wheelPercent
        ? `Codul ${code} este activ. Nu se cumulează cu reducerea de la roată, care îți rămâne pentru altă comandă de azi.`
        : `Codul ${code} este activ.`
    });
  }

  async function submit() {
    if (submitting.current) return;
    const all = validatePaymentForm(form);
    const found = stripe ? (all.email ? { email: all.email } : {}) : all;
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    submitting.current = true;
    setBusy(true);
    try {
      if (!stripe) await new Promise((resolve) => setTimeout(resolve, 1000));
      await onConfirm({ email: form.email.trim(), finalTotal, promo: promo || "", usesWheel: price.wheelDiscount > 0, points: price.points });
      setForm({ ...EMPTY_FORM, email: member?.email || "" });
      setPromo(null);
      setPromoInput("");
      setPromoNote(null);
    } catch (err) {
      setErrors({ submit: err?.message || "Plata nu a putut fi finalizată. Încearcă din nou." });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const line = (label, value, color = colors.text) => (
    <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
      <Text style={{ color: colors.muted, fontSize: 13, flex: 1, paddingRight: 10 }}>{label}</Text>
      <Text style={{ color, fontSize: 13, fontWeight: "700", flexShrink: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );

  const inputStyle = {
    borderWidth: 1, borderColor: colors.chipBorder, borderRadius: 8, padding: 13,
    color: colors.text, backgroundColor: colors.elevated, marginTop: 10, fontFamily: FONTS.body
  };
  const field = (key, placeholder, extra = {}) => (
    <View>
      <TextInput
        testID={`pay-${key}`}
        value={form[key]}
        onChangeText={extra.format ? (t) => setField(key)(extra.format(t)) : setField(key)}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={inputStyle}
        autoCapitalize="none"
        {...extra.props}
      />
      {errors[key] ? <Text style={{ color: colors.bad, marginTop: 4 }}>{errors[key]}</Text> : null}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "#000000aa" }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "90%", borderTopWidth: 2, borderTopColor: colors.accent }}
          contentContainerStyle={{ padding: 18 }}
        >
          <Text style={{ color: colors.text, fontSize: 24, fontFamily: FONTS.heading, letterSpacing: 1.5, textTransform: "uppercase" }}>
            {stripe ? "Plată cu cardul (Stripe)" : "Plată securizată (simulată)"}
          </Text>
          {remaining !== null ? (
            <Text testID="hold-timer" accessibilityLiveRegion="polite" style={{ color: remaining < 60000 ? colors.bad : colors.gold, fontWeight: "700", marginTop: 6 }}>
              ⏱ Locurile sunt rezervate pentru tine încă {formatRemaining(remaining)}
            </Text>
          ) : null}
          <View style={{ marginTop: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12 }}>
            {details.map(([label, value]) => line(label, value))}
            <View style={{ height: 6 }} />
            {line("Bilete", `${ticketsTotal} RON`)}
            {line("Snack bar", `${snacksTotal} RON`)}
            {price.ticketDiscount > 0 ? line(`Card nivel ${member.tier.level} (−${member.tier.ticketPercent}% la bilete)`, `−${price.ticketDiscount} RON`, colors.ok) : null}
            {price.snackDiscount > 0 ? line(`Card nivel ${member.tier.level} (−${member.tier.snackPercent}% la snack bar)`, `−${price.snackDiscount} RON`, colors.ok) : null}
            {price.wheelDiscount > 0 ? line(`Roata Norocului (−${wheelPercent}%)`, `−${price.wheelDiscount} RON`, colors.ok) : null}
            {price.promoDiscount > 0 ? line(`Cod ${promo}`, `−${price.promoDiscount} RON`, colors.ok) : null}
          </View>
          {field("email", "Email", { props: { keyboardType: "email-address" } })}
          {stripe ? (
            <Text style={{ color: colors.muted, marginTop: 10, fontSize: 13 }}>
              Datele cardului le introduci pe pagina securizată Stripe. Card de test: 4242 4242 4242 4242.
            </Text>
          ) : null}
          {!stripe && field("cardName", "Nume titular card", { props: { autoCapitalize: "words" } })}
          {!stripe && field("cardNumber", "Număr card (16 cifre)", {
            format: (t) => t.replace(/\D/g, "").slice(0, 16),
            props: { keyboardType: "number-pad" }
          })}
          {!stripe && <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              {field("cardExpiry", "LL/AA", { format: formatExpiry, props: { keyboardType: "number-pad" } })}
            </View>
            <View style={{ flex: 1 }}>
              {field("cardCvv", "CVV", {
                format: (t) => t.replace(/\D/g, "").slice(0, 3),
                props: { keyboardType: "number-pad", secureTextEntry: true }
              })}
            </View>
          </View>}

          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <TextInput
              testID="pay-promo"
              value={promoInput}
              onChangeText={setPromoInput}
              placeholder="Cod promoțional"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              style={[inputStyle, { flex: 1 }]}
            />
            <View style={{ marginTop: 10 }}>
              <Button title="Aplică" kind="outline" onPress={applyPromo} />
            </View>
          </View>
          {promoNote ? <Text style={{ color: promoNote.ok ? colors.ok : colors.bad, marginTop: 6 }}>{promoNote.text}</Text> : null}

          <Text testID="pay-total" style={{ color: colors.accent, fontSize: 26, fontFamily: FONTS.heading, marginTop: 14 }}>
            Total: {finalTotal.toFixed(2)} RON
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 14 }}>
            {member ? `Primești ${price.points} puncte pe cardul de membru.` : `Cu un cont ai fi primit ${price.points} puncte și reducere la snack bar.`}
          </Text>
          {errors.submit ? <Text style={{ color: colors.bad, marginBottom: 10 }}>{errors.submit}</Text> : null}
          <Button testID="pay-submit" title={busy ? "Se procesează..." : stripe ? "Plătește cu cardul" : "Plătește"} onPress={submit} disabled={busy} />
          <View style={{ height: 10 }} />
          <Button title="Anulează" kind="outline" onPress={close} disabled={busy} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
