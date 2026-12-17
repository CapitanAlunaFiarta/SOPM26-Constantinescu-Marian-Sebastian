import React, { useState } from "react";
import {
  LOYALTY_TIERS, MAX_SNACK_QTY, SIZED_SNACKS, SNACK_EXTRAS, SNACK_MENUS,
  cartTotal, menuFor, menuValue, priceOrder, resolveCart, resolveSnack, snacksIncluded
} from "../data/catalog";
import { ron } from "../utils/money";

/** Adaugă un produs în coș; același produs, cu aceleași opțiuni, își mărește cantitatea. */
export function addToCart(cart, item) {
  const key = resolveSnack(item)?.key;
  if (!key) return cart;
  const exists = cart.some((c) => resolveSnack(c).key === key);
  return exists
    ? cart.map((c) => (resolveSnack(c).key === key ? { ...c, qty: Math.min(MAX_SNACK_QTY, c.qty + 1) } : c))
    : [...cart, { ...item, qty: 1 }];
}

export function changeQty(cart, key, delta) {
  return cart
    .map((c) => (resolveSnack(c).key === key ? { ...c, qty: Math.min(MAX_SNACK_QTY, c.qty + delta) } : c))
    .filter((c) => c.qty > 0);
}

function Choice({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="choice">
      <legend className="field-label">{legend}</legend>
      <div className="choice-options">
        {options.map((o) => (
          <label key={o.value} className={`choice-option ${o.value === value ? "active" : ""}`}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const asOptions = (list) => list.map((value) => ({ value, label: value }));

function SizedSnack({ type, icon, freeRefill, onAdd }) {
  const product = SIZED_SNACKS[type];
  const [size, setSize] = useState("Mediu");
  const [option, setOption] = useState(product.options[0]);
  const item = { type, size, option };
  const chosen = resolveSnack(item);
  return (
    <article className="snack-card">
      <h4><i className={`fa-solid ${icon}`} aria-hidden="true" /> {product.name}</h4>
      <Choice
        legend="Mărime"
        name={`${type}-size`}
        options={Object.entries(product.sizes).map(([value, price]) => ({ value, label: `${value} · ${price} RON` }))}
        value={size}
        onChange={setSize}
      />
      <Choice legend={product.optionLabel} name={`${type}-option`} options={asOptions(product.options)} value={option} onChange={setOption} />
      {freeRefill && type === "drink" && <p className="snack-note">Cu cardul tău, refill-ul la sucul mare este gratuit.</p>}
      <button type="button" className="btn-outline-cc" onClick={() => onAdd(item)}>
        Adaugă {product.name.toLowerCase()} · {chosen.price} RON
      </button>
    </article>
  );
}

/** „Popcorn”, „Suc 1”, „Suc 2”: numărul apare doar când produsul se repetă în meniu. */
function slotLabel(menu, index) {
  const [type] = menu.items[index];
  const same = menu.items.filter(([t]) => t === type).length;
  const nth = menu.items.slice(0, index + 1).filter(([t]) => t === type).length;
  return same > 1 ? `${SIZED_SNACKS[type].name} ${nth}` : SIZED_SNACKS[type].name;
}

function Menu({ menu, recommended, people, onAdd }) {
  const [picks, setPicks] = useState(() => menu.items.map(([type]) => SIZED_SNACKS[type].options[0]));
  return (
    <article className={`snack-card snack-combo ${recommended ? "is-recommended" : ""}`}>
      <div className="snack-combo-head">
        <h4>{menu.name}</h4>
        <strong>{menu.price} RON</strong>
      </div>
      <p className="snack-note">
        {menu.description}
        <b>Economisești {menuValue(menu) - menu.price} RON</b>
      </p>
      {recommended && (
        <p className="snack-fit">{people === 1 ? "Potrivit pentru locul ales" : `Potrivit pentru cele ${people} locuri alese`}</p>
      )}
      <details className="snack-picks">
        <summary>Alege gusturile</summary>
        <div>
          {menu.items.map(([type], i) => (
            <label key={i}>
              <span>{slotLabel(menu, i)}</span>
              <select value={picks[i]} onChange={(e) => setPicks((prev) => prev.map((p, k) => (k === i ? e.target.value : p)))}>
                {SIZED_SNACKS[type].options.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          ))}
        </div>
      </details>
      <button type="button" className={recommended ? "btn-cinema" : "btn-outline-cc"} onClick={() => onAdd({ type: "menu", id: menu.id, picks })}>
        Adaugă {menu.name}
      </button>
    </article>
  );
}

function Extras({ title, icon, products, onAdd }) {
  return (
    <article className="snack-card">
      <h4><i className={`fa-solid ${icon}`} aria-hidden="true" /> {title}</h4>
      <ul className="snack-list">
        {products.map((p) => (
          <li key={p.id}>
            <span>{p.name}</span>
            <button type="button" aria-label={`Adaugă ${p.name}`} onClick={() => onAdd({ type: "extra", id: p.id })}>
              {p.price} RON <i className="fa-solid fa-plus" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function SnackBar({ cart, onChange, tier = null, people = 1, format = "" }) {
  const lines = resolveCart(cart) || [];
  const full = cartTotal(lines);
  // Cine nu are card vede cât ar plăti cu nivelul 1, primit imediat ce își face cont.
  const memberPrice = priceOrder({ ticketsTotal: 0, snacksTotal: full, tier: tier || LOYALTY_TIERS[0] });
  const total = tier ? memberPrice.total : full;
  const included = snacksIncluded(format);
  const suggested = menuFor(people);
  const extras = (group) => SNACK_EXTRAS.filter((p) => p.group === group && !(included && p.softDrink));
  const add = (item) => onChange((prev) => addToCart(prev, item));

  return (
    <div className="snack-bar">
      <div className="snack-offer">
        {included ? (
          <p className="snack-included">
            <b>Popcornul, nachos și răcoritoarele sunt deja în biletul VIP.</b> Le primești în lounge, cu 30 de minute înainte de film. De aici poți lua ceva în plus.
          </p>
        ) : (
          <>
            <h3>Meniuri</h3>
            <div className="snack-menu">
              {SNACK_MENUS.map((menu) => (
                <Menu key={menu.id} menu={menu} recommended={menu === suggested} people={people} onAdd={add} />
              ))}
            </div>
            <h3>Separat</h3>
          </>
        )}
        <div className="snack-menu">
          {!included && (
            <>
              <SizedSnack type="popcorn" icon="fa-bowl-food" onAdd={add} />
              <SizedSnack type="nachos" icon="fa-pepper-hot" onAdd={add} />
              <SizedSnack type="drink" icon="fa-glass-water" freeRefill={tier?.freeRefill} onAdd={add} />
            </>
          )}
          <Extras title={included ? "Apă" : "La sticlă"} icon="fa-bottle-water" products={extras("bottle")} onAdd={add} />
          <Extras title="Dulciuri" icon="fa-cookie-bite" products={extras("sweet")} onAdd={add} />
        </div>
      </div>

      <aside className="snack-cart" aria-label="Coșul de la snack bar">
        <div className="snack-cart-head">
          <h3>Coșul tău</h3>
          {lines.length > 0 && (
            <button type="button" className="link-btn" onClick={() => onChange([])}>Golește</button>
          )}
        </div>
        {lines.length === 0 ? (
          <p className="empty-note">Nu ai adăugat nimic încă.</p>
        ) : (
          <ul className="snack-cart-lines">
            {lines.map((l) => (
              <li key={l.key}>
                <span className="snack-cart-name">{l.name}</span>
                <span className="qty-ctrl">
                  <button type="button" aria-label={`Scoate ${l.name}`} onClick={() => onChange((prev) => changeQty(prev, l.key, -1))}>
                    <i className="fa-solid fa-minus" aria-hidden="true" />
                  </button>
                  <b>{l.qty}</b>
                  <button
                    type="button"
                    aria-label={`Încă un ${l.name}`}
                    disabled={l.qty >= MAX_SNACK_QTY}
                    onClick={() => onChange((prev) => changeQty(prev, l.key, 1))}
                  >
                    <i className="fa-solid fa-plus" aria-hidden="true" />
                  </button>
                </span>
                <strong>{ron(l.price * l.qty)}</strong>
              </li>
            ))}
          </ul>
        )}
        {tier && full > 0 && (
          <div className="summary-line discount">
            <span>Card nivel {tier.level} (−{tier.snackPercent}%)</span>
            <strong>−{ron(memberPrice.snackDiscount)}</strong>
          </div>
        )}
        <div className="summary-total">
          <span>Total snack bar</span>
          <strong className="highlight-text" data-testid="snacks-total">{ron(total)}</strong>
        </div>
        {!tier && full > 0 && (
          <p className="snack-note">Cu un cont gratuit ai cardul de membru și plătești <b>{ron(memberPrice.total)}</b>.</p>
        )}
      </aside>
    </div>
  );
}
