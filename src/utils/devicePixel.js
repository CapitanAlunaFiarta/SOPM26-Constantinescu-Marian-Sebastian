/**
 * Ține în variabila CSS --px mărimea unui pixel real de ecran (0.8px la scalare 125%).
 * Barele din logo se rotunjesc la ea, altfel browserul le desenează cu lățimi diferite.
 */
export function trackDevicePixel() {
  const ratio = window.devicePixelRatio || 1;
  document.documentElement.style.setProperty("--px", `${1 / ratio}px`);
  // Se schimbă la zoom sau când fereastra ajunge pe alt monitor.
  window.matchMedia?.(`(resolution: ${ratio}dppx)`).addEventListener?.("change", trackDevicePixel, { once: true });
}