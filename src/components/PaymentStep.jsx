import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { isKnownPromo, priceOrder } from "../data/catalog";
import { validatePaymentForm } from "../utils/validation";
import { pointsText, ron } from "../utils/money";

export default function PaymentStep({
  details = [],
  ticketsTotal,
  snacksTotal,
  member = null,
  wheelPercent = 0,
  defaultEmail = "",
  onBack,
  onConfirmPayment,
  processingDelayMs = 1200,
  expiresAt = null,
  onExpire,
  stripe = false,
  localOnly = false
}) {
  const [now, setNow] = useState(Date.now());
  const [promoCode, setPromoCode] = useState("");
  const [appliedPromo, setAppliedPromo] = useState("");
  const [promoFeedback, setPromoFeedback] = useState(null);

  const [email, setEmail] = useState(defaultEmail);
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [errors, setErrors] = useState({});
  const [isProcessing, setIsProcessing] = useState(false);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!expiresAt) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const remaining = expiresAt ? Math.max(0, expiresAt - now) : null;
  useEffect(() => {
    if (remaining === 0 && !submittingRef.current) onExpire?.();
  }, [remaining, onExpire]);

  const price = priceOrder({
    ticketsTotal,
    snacksTotal,
    tier: member?.tier,
    wheelPercent,
    promo: appliedPromo
  });

  function handleApplyPromo() {
    const code = promoCode.trim().toUpperCase();
    if (appliedPromo) {
      setPromoFeedback({ ok: false, text: "Ai aplicat deja un cod la această comandă!" });
    } else if (!isKnownPromo(code)) {
      setPromoFeedback({ ok: false, text: "Cod promoțional invalid!" });
    } else {
      setAppliedPromo(code);
      setPromoFeedback({
        ok: true,
        text: wheelPercent
          ? `Codul ${code} este activ. Nu se cumulează cu reducerea de la roată, care îți rămâne pentru altă comandă de azi.`
          : `Codul ${code} este activ.`
      });
    }
  }

  function removePromo() {
    setAppliedPromo("");
    setPromoCode("");
    setPromoFeedback(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submittingRef.current) return;

    const allErrors = validatePaymentForm({ email, cardName, cardNumber, cardExpiry, cardCvv });
    const validationErrors = stripe ? (allErrors.email ? { email: allErrors.email } : {}) : allErrors;
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    submittingRef.current = true;
    setErrors({});
    setIsProcessing(true);
    try {
      if (processingDelayMs > 0 && !stripe) {
        await new Promise((r) => setTimeout(r, processingDelayMs));
      }
      await onConfirmPayment({
        email: email.trim(),
        cardName: cardName.trim(),
        finalTotal: price.total,
        promo: appliedPromo,
        usesWheel: price.wheelDiscount > 0,
        points: price.points
      });
    } catch (err) {
      if (mountedRef.current) {
        setErrors({ submit: err?.message || "Plata nu a putut fi finalizată. Încearcă din nou." });
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setIsProcessing(false);
    }
  }

  function clearError(field) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  const firstError = Object.values(errors).find(Boolean);

  return (
    <div className="payment-step">
      <section className="order-summary-box" aria-label="Rezumatul comenzii">
        <h3>Rezumatul comenzii</h3>
        <dl className="order-details">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <div className="summary-line">
          <span>Bilete</span>
          <strong>{ron(ticketsTotal)}</strong>
        </div>
        <div className="summary-line">
          <span>Snack bar</span>
          <strong>{ron(snacksTotal)}</strong>
        </div>
        {price.ticketDiscount > 0 && (
          <div className="summary-line discount">
            <span>Card nivel {member.tier.level} (−{member.tier.ticketPercent}% la bilete)</span>
            <strong>−{ron(price.ticketDiscount)}</strong>
          </div>
        )}
        {price.snackDiscount > 0 && (
          <div className="summary-line discount">
            <span>Card nivel {member.tier.level} (−{member.tier.snackPercent}% la snack bar)</span>
            <strong>−{ron(price.snackDiscount)}</strong>
          </div>
        )}
        {price.wheelDiscount > 0 && (
          <div className="summary-line discount">
            <span>Roata Norocului (−{wheelPercent}%)</span>
            <strong>−{ron(price.wheelDiscount)}</strong>
          </div>
        )}
        {price.promoDiscount > 0 && (
          <div className="summary-line discount">
            <span>
              Cod {appliedPromo}{" "}
              <button type="button" className="link-btn" onClick={removePromo}>Scoate</button>
            </span>
            <strong>−{ron(price.promoDiscount)}</strong>
          </div>
        )}

        <div className="promo-box">
          <input
            type="text"
            aria-label="Cod promoțional"
            placeholder="Cod promoțional"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value)}
          />
          <button type="button" className="btn-promo" onClick={handleApplyPromo}>
            Aplică
          </button>
        </div>
        {promoFeedback && (
          <p role="status" className={`promo-feedback ${promoFeedback.ok ? "ok" : "err"}`}>
            {promoFeedback.text}
          </p>
        )}

        <div className="summary-total">
          <span>Total de plată</span>
          <strong className="highlight-text" data-testid="payment-final-total">{ron(price.total)}</strong>
        </div>
        <p className="points-note">
          {member ? (
            <>Primești <b>{pointsText(price.points)}</b> pe cardul de membru.</>
          ) : (
            <>Cu un <Link to="/club">card de membru</Link> ai fi primit {pointsText(price.points)} și reducere la snack bar.</>
          )}
        </p>
      </section>

      <form className="payment-form" onSubmit={handleSubmit} noValidate autoComplete="off" aria-label="Plata">
        <h3>Datele de plată</h3>
        {remaining !== null && (
          <p className={`hold-timer ${remaining < 60000 ? "urgent" : ""}`}>
            <i className="fa-regular fa-clock" aria-hidden="true" /> Locurile sunt rezervate pentru tine încă{" "}
            {Math.floor(Math.ceil(remaining / 1000) / 60)}:{String(Math.ceil(remaining / 1000) % 60).padStart(2, "0")}
          </p>
        )}
        {localOnly && (
          <p className="stripe-note local-note">
            Mod demonstrativ: plata este simulată, iar biletul rămâne doar în acest browser. Nu introduce datele unui card real.
          </p>
        )}

        {firstError && (
          <div role="alert" className="form-error-msg">{firstError}</div>
        )}

        <div className="input-group">
          <label htmlFor="email-input">Adresa de email</label>
          <input
            id="email-input"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            className={errors.email ? "input-error" : ""}
            placeholder="nume@student.unitbv.ro"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError("email");
            }}
          />
        </div>

        {stripe ? (
          <p className="stripe-note">
            <i className="fa-brands fa-stripe" aria-hidden="true" /> Datele cardului le introduci pe pagina
            securizată Stripe. Card de test: 4242 4242 4242 4242.
          </p>
        ) : (
          <>
            <div className="input-group">
              <label htmlFor="card-name">Numele de pe card</label>
              <input
                id="card-name"
                type="text"
                autoComplete="cc-name"
                aria-invalid={Boolean(errors.cardName)}
                className={errors.cardName ? "input-error" : ""}
                placeholder="Ex: POPESCU ION"
                value={cardName}
                onChange={(e) => {
                  setCardName(e.target.value);
                  clearError("cardName");
                }}
              />
            </div>

            <div className="input-group">
              <label htmlFor="card-number">Număr card (16 cifre)</label>
              <input
                id="card-number"
                type="text"
                inputMode="numeric"
                autoComplete="cc-number"
                aria-invalid={Boolean(errors.cardNumber)}
                className={errors.cardNumber ? "input-error" : ""}
                placeholder="0000000000000000"
                value={cardNumber}
                onChange={(e) => {
                  setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 16));
                  clearError("cardNumber");
                }}
              />
            </div>

            <div className="input-pair">
              <div className="input-group">
                <label htmlFor="card-expiry">Expirare (LL/AA)</label>
                <input
                  id="card-expiry"
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  aria-invalid={Boolean(errors.cardExpiry)}
                  className={errors.cardExpiry ? "input-error" : ""}
                  placeholder="12/28"
                  value={cardExpiry}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                    setCardExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                    clearError("cardExpiry");
                  }}
                />
              </div>

              <div className="input-group">
                <label htmlFor="card-cvv">CVV</label>
                <input
                  id="card-cvv"
                  type="password"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  aria-invalid={Boolean(errors.cardCvv)}
                  className={errors.cardCvv ? "input-error" : ""}
                  placeholder="123"
                  value={cardCvv}
                  onChange={(e) => {
                    setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 3));
                    clearError("cardCvv");
                  }}
                />
              </div>
            </div>
          </>
        )}

        <div className="modal-buttons">
          <button type="button" className="btn-cancel" disabled={isProcessing} onClick={onBack}>
            Înapoi la snack bar
          </button>
          <button type="submit" className="btn-cinema" disabled={isProcessing}>
            {isProcessing ? "Se procesează..." : stripe ? "Plătește cu cardul" : "Confirmă plata"}
          </button>
        </div>
      </form>
    </div>
  );
}
