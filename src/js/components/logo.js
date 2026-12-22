/**
 * Inline SVG RoamMind Logo Component.
 * Concept: Map pin containing connected neural network nodes + orange curved roaming swoosh.
 * Wordmark: "Roam" (#0F766E light / #FFFFFF dark) + "Mind" (#F97316) in Poppins SemiBold.
 */

let gradCounter = 0;

export function renderLogo({ size = 38, withWordmark = true, variant = 'auto', animated = false } = {}) {
  gradCounter += 1;
  const gradId = `rmGrad_${gradCounter}`;
  const animClass = animated ? 'rm-logo-animated' : '';
  const variantClass = variant === 'dark' ? 'rm-logo-dark-bg' : '';
  const roamFill = variant === 'dark' ? '#FFFFFF' : 'var(--rm-logo-roam, #0F766E)';

  const symbolSvg = `
    <svg class="rm-logo-svg ${animClass}" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#0F766E"/>
          <stop offset="1" stop-color="#14B8A6"/>
        </linearGradient>
      </defs>
      <path d="M32 4C19 4 10 13.5 10 25c0 15 22 35 22 35s22-20 22-35C54 13.5 45 4 32 4z" fill="url(#${gradId})"/>
      <circle cx="32" cy="25" r="14" fill="#fff"/>
      <g stroke="#0F766E" stroke-width="1.6" stroke-linecap="round">
        <line x1="32" y1="16" x2="24" y2="31"/>
        <line x1="32" y1="16" x2="40" y2="31"/>
        <line x1="24" y1="31" x2="40" y2="31"/>
        <line x1="32" y1="16" x2="32" y2="25"/>
        <line x1="24" y1="31" x2="32" y2="25"/>
        <line x1="40" y1="31" x2="32" y2="25"/>
      </g>
      <g fill="#0F766E">
        <circle class="rm-node rm-node-1" cx="32" cy="16" r="2.8"/>
        <circle class="rm-node rm-node-2" cx="24" cy="31" r="2.8"/>
        <circle class="rm-node rm-node-3" cx="40" cy="31" r="2.8"/>
      </g>
      <circle class="rm-node rm-node-center" cx="32" cy="25" r="3.4" fill="#F97316"/>
      <path d="M5 50Q32 64 59 46" fill="none" stroke="#F97316" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `;

  if (!withWordmark) return symbolSvg;

  const fontSize = Math.round(size * 0.56);
  return `
    <span class="rm-logo-lockup ${variantClass}" style="display:inline-flex;align-items:center;gap:0.5rem;">
      ${symbolSvg}
      <span class="rm-logo-wordmark" style="font-family:'Poppins',sans-serif;font-weight:600;font-size:${fontSize}px;letter-spacing:-0.02em;line-height:1;">
        <span class="rm-wordmark-roam" style="color:${variant === 'dark' ? '#FFFFFF' : 'var(--rm-logo-roam-text, #0F766E)'};">Roam</span><span style="color:#F97316;">Mind</span>
      </span>
    </span>
  `;
}
