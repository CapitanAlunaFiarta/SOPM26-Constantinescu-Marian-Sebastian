import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "./T";
import { useApp } from "../context/AppContext";
import {
  LOYALTY_TIERS, SIZED_SNACKS, SNACK_EXTRAS, SNACK_MENUS,
  cartTotal, menuFor, menuValue, priceOrder, resolveCart, snacksIncluded
} from "../lib/catalog";
import { addToCart, changeQty } from "../lib/cart";
import { Button, Card, Chip, SectionTitle } from "./ui";
import { FONTS } from "../theme";

function Chips({ options, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
      {options.map(([v, label]) => <Chip key={v} label={label} selected={v === value} onPress={() => onChange(v)} />)}
    </ScrollView>
  );
}

function Menu({ menu, recommended, people, onAdd }) {
  const { colors } = useApp();
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState(() => menu.items.map(([type]) => SIZED_SNACKS[type].options[0]));
  return (
    <Card style={recommended ? { borderColor: colors.accent } : undefined}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 18 }}>{menu.name}</Text>
        <Text style={{ color: colors.accentText, fontFamily: FONTS.heading, fontSize: 18 }}>{menu.price} RON</Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{menu.description}</Text>
      <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700", marginTop: 2 }}>Economisești {menuValue(menu) - menu.price} RON</Text>
      {recommended ? (
        <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: "700", marginTop: 4 }}>
          {people === 1 ? "Potrivit pentru locul ales" : `Potrivit pentru cele ${people} locuri alese`}
        </Text>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={{ marginTop: 8 }}>
        <Text style={{ color: colors.accentText, fontSize: 13, fontWeight: "700" }}>{open ? "▾" : "▸"} Alege gusturile</Text>
      </Pressable>
      {open
        ? menu.items.map(([type], i) => {
            const same = menu.items.filter(([t]) => t === type).length;
            const nth = menu.items.slice(0, i + 1).filter(([t]) => t === type).length;
            return (
              <View key={i} style={{ marginTop: 8 }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{SIZED_SNACKS[type].name}{same > 1 ? ` ${nth}` : ""}</Text>
                <Chips
                  options={SIZED_SNACKS[type].options.map((o) => [o, o])}
                  value={picks[i]}
                  onChange={(v) => setPicks((prev) => prev.map((p, k) => (k === i ? v : p)))}
                />
              </View>
            );
          })
        : null}
      <View style={{ height: 10 }} />
      <Button testID={`add-menu-${menu.id}`} title={`Adaugă ${menu.name}`} kind={recommended ? "primary" : "outline"} onPress={() => onAdd({ type: "menu", id: menu.id, picks })} />
    </Card>
  );
}

function SizedSnack({ type, freeRefill, onAdd }) {
  const { colors } = useApp();
  const product = SIZED_SNACKS[type];
  const [size, setSize] = useState("Mediu");
  const [option, setOption] = useState(product.options[0]);
  return (
    <Card>
      <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 18 }}>{product.name}</Text>
      <Chips options={Object.entries(product.sizes).map(([v, p]) => [v, `${v} · ${p} RON`])} value={size} onChange={setSize} />
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>{product.optionLabel}</Text>
      <Chips options={product.options.map((o) => [o, o])} value={option} onChange={setOption} />
      {freeRefill && type === "drink" ? <Text style={{ color: colors.ok, fontSize: 12, marginTop: 6 }}>Cu cardul tău, refill-ul la sucul mare este gratuit.</Text> : null}
      <View style={{ height: 10 }} />
      <Button title={`Adaugă ${product.name.toLowerCase()} · ${product.sizes[size]} RON`} kind="outline" onPress={() => onAdd({ type, size, option })} />
    </Card>
  );
}

function Extras({ title, products, onAdd }) {
  const { colors } = useApp();
  return (
    <Card>
      <Text style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 18, marginBottom: 4 }}>{title}</Text>
      {products.map((p) => (
        <View key={p.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 7 }}>
          <Text style={{ color: colors.text, flex: 1 }}>{p.name}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Adaugă ${p.name}`} onPress={() => onAdd({ type: "extra", id: p.id })}
            style={{ borderWidth: 1, borderColor: colors.accent, borderRadius: 6, paddingVertical: 5, paddingHorizontal: 10 }}>
            <Text style={{ color: colors.accentText, fontWeight: "700", fontSize: 12 }}>{p.price} RON +</Text>
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

export default function SnackBar({ cart, onChange, tier = null, people = 1, format = "" }) {
  const { colors } = useApp();
  const lines = resolveCart(cart) || [];
  const full = cartTotal(lines);
  const memberPrice = priceOrder({ ticketsTotal: 0, snacksTotal: full, tier: tier || LOYALTY_TIERS[0] });
  const total = tier ? memberPrice.total : full;
  const included = snacksIncluded(format);
  const suggested = menuFor(people);
  const extras = (group) => SNACK_EXTRAS.filter((p) => p.group === group && !(included && p.softDrink));
  const add = (item) => onChange(addToCart(cart, item));

  return (
    <View>
      {included ? (
        <Card style={{ borderColor: colors.accent }}>
          <Text style={{ color: colors.text, fontWeight: "700" }}>Popcornul, nachos și răcoritoarele sunt deja în biletul VIP.</Text>
          <Text style={{ color: colors.muted, marginTop: 4 }}>Le primești în lounge, cu 30 de minute înainte de film. De aici poți lua ceva în plus.</Text>
        </Card>
      ) : (
        <>
          <SectionTitle>Meniuri</SectionTitle>
          {SNACK_MENUS.map((m) => <Menu key={m.id} menu={m} recommended={m === suggested} people={people} onAdd={add} />)}
          <SectionTitle>Separat</SectionTitle>
          <SizedSnack type="popcorn" onAdd={add} />
          <SizedSnack type="nachos" onAdd={add} />
          <SizedSnack type="drink" freeRefill={tier?.freeRefill} onAdd={add} />
        </>
      )}
      <Extras title={included ? "Apă" : "La sticlă"} products={extras("bottle")} onAdd={add} />
      <Extras title="Dulciuri" products={extras("sweet")} onAdd={add} />

      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <SectionTitle>Coșul tău</SectionTitle>
          {lines.length > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => onChange([])}>
              <Text style={{ color: colors.accentText, fontWeight: "700", marginBottom: 12 }}>Golește</Text>
            </Pressable>
          ) : null}
        </View>
        {lines.length === 0 ? <Text style={{ color: colors.muted }}>Nu ai adăugat nimic încă.</Text> : null}
        {lines.map((l) => (
          <View key={l.key} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6 }}>
            <Text style={{ color: colors.text, flex: 1, fontSize: 13 }}>{l.name}</Text>
            <Qty label="−" name={`Scoate ${l.name}`} onPress={() => onChange(changeQty(cart, l.key, -1))} />
            <Text style={{ color: colors.text, width: 26, textAlign: "center", fontWeight: "800" }}>{l.qty}</Text>
            <Qty label="+" name={`Încă un ${l.name}`} onPress={() => onChange(changeQty(cart, l.key, 1))} />
            <Text style={{ color: colors.text, width: 64, textAlign: "right", fontWeight: "700" }}>{l.price * l.qty} RON</Text>
          </View>
        ))}
        {tier && full > 0 ? (
          <Text style={{ color: colors.ok, marginTop: 6 }}>Card nivel {tier.level} (−{tier.snackPercent}%): −{memberPrice.snackDiscount} RON</Text>
        ) : null}
        <Text testID="snacks-total" style={{ color: colors.text, fontFamily: FONTS.heading, fontSize: 20, marginTop: 8 }}>Total snack bar: {total} RON</Text>
        {!tier && full > 0 ? (
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>Cu un cont gratuit ai cardul de membru și plătești {memberPrice.total} RON.</Text>
        ) : null}
      </Card>
    </View>
  );
}

function Qty({ label, name, onPress }) {
  const { colors } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress}
      style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: colors.accent, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: colors.accentText, fontSize: 16, fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );
}
