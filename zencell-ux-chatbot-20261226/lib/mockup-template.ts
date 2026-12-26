export type MockupProduct = {
  code: string;
  name: string;
  slug: string;
  composition: string;
  form?: string | null;
  category: string;
  packaging: string;
  veterinary?: boolean;
  exportOnly?: boolean;
  manufacturer?: string | null;
};

export type CategoryTheme = {
  label: string;
  primary: string;
  dark: string;
  mid: string;
  light: string;
  tint: string;
  accent: string;
  accentLight: string;
  wallTop: string;
  wallBot: string;
  floorTop: string;
  floorBot: string;
  cap: string;
};

export const CATEGORY_THEMES: Record<string, CategoryTheme> = {
  tablets: {
    label: "TABLETS",
    primary: "#0B6E78",
    dark: "#053B42",
    mid: "#0E8490",
    light: "#27B2C0",
    tint: "#EAF5F6",
    accent: "#C5A15B",
    accentLight: "#F2E0B2",
    wallTop: "#F6FAFB",
    wallBot: "#DFECEE",
    floorTop: "#E8F1F2",
    floorBot: "#CFDDE0",
    cap: "#084D54",
  },
  capsules: {
    label: "CAPSULES",
    primary: "#1C4985",
    dark: "#0E274A",
    mid: "#245EA8",
    light: "#4B8ED4",
    tint: "#ECF2FA",
    accent: "#CFA65A",
    accentLight: "#F3E2BA",
    wallTop: "#F6F9FD",
    wallBot: "#DCE5F3",
    floorTop: "#E6ECF6",
    floorBot: "#C9D6EA",
    cap: "#10325E",
  },
  "oral-liquids": {
    label: "ORAL LIQUIDS",
    primary: "#742956",
    dark: "#421330",
    mid: "#8D356A",
    light: "#B8538E",
    tint: "#F6ECF2",
    accent: "#CEA054",
    accentLight: "#F3DEB2",
    wallTop: "#FBF7F9",
    wallBot: "#EADDE4",
    floorTop: "#F1E8ED",
    floorBot: "#D9C7D1",
    cap: "#4F193A",
  },
  "external-preparations": {
    label: "EXTERNAL PREPARATIONS",
    primary: "#1A654D",
    dark: "#0D3A2B",
    mid: "#227E60",
    light: "#3DAE89",
    tint: "#E9F5F0",
    accent: "#C5A15B",
    accentLight: "#F1DFB2",
    wallTop: "#F5FAF8",
    wallBot: "#D9EAE3",
    floorTop: "#E5F0EC",
    floorBot: "#C8DCD4",
    cap: "#124937",
  },
  "medicated-soaps": {
    label: "MEDICATED SOAPS",
    primary: "#9E5316",
    dark: "#5C2D08",
    mid: "#BA651F",
    light: "#DD8B3D",
    tint: "#FAF1E7",
    accent: "#D9B06C",
    accentLight: "#F7E6C4",
    wallTop: "#FCF8F4",
    wallBot: "#EEE1D2",
    floorTop: "#F4ECE2",
    floorBot: "#DFCDBA",
    cap: "#6B350B",
  },
  veterinary: {
    label: "VETERINARY",
    primary: "#365B24",
    dark: "#1E3613",
    mid: "#467330",
    light: "#699B4C",
    tint: "#EDF4E9",
    accent: "#C49844",
    accentLight: "#EEDBA8",
    wallTop: "#F6F9F4",
    wallBot: "#DDE9D7",
    floorTop: "#E8EFE4",
    floorBot: "#CBDAC3",
    cap: "#254018",
  },
  "veterinary-powder": {
    label: "VETERINARY POWDER",
    primary: "#76481A",
    dark: "#46290C",
    mid: "#915B24",
    light: "#BE8341",
    tint: "#F6EFE7",
    accent: "#CEA862",
    accentLight: "#F2DFB4",
    wallTop: "#FBF8F4",
    wallBot: "#EBDFCF",
    floorTop: "#F2EAE0",
    floorBot: "#DACBB7",
    cap: "#523110",
  },
};

// Subtle matte paperboard micro-grain SVG data URI (no external file dependency)
const PAPER_GRAIN_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.032'/%3E%3C/svg%3E\")";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderBadges(p: MockupProduct): string {
  const badges: string[] = [];
  if (p.veterinary) {
    badges.push(
      `<div class="badge badge-vet">For Veterinary Use Only — Not for Human Use</div>`
    );
  }
  if (p.exportOnly) {
    badges.push(`<div class="badge badge-export">For Export Only</div>`);
  }
  return badges.join("");
}

function renderCarton(p: MockupProduct, theme: CategoryTheme, wide = false): string {
  const formText = escapeHtml((p.form || theme.label).toUpperCase());
  const compText = escapeHtml(p.composition);
  const mfgText = escapeHtml(p.manufacturer || "Zencell Healthcare Pvt. Ltd.");
  const badges = renderBadges(p);

  return `
  <div class="carton-wrap${wide ? " carton-wide" : ""}">
    <div class="carton-cast-shadow"></div>
    <div class="carton-ao-shadow"></div>
    <div class="carton-3d">
      <!-- Top die-cut tuck flap -->
      <div class="carton-top">
        <div class="tuck-crease"></div>
        <div class="tuck-notch"></div>
        <div class="top-brand">BRAND NAME</div>
        <div class="top-gloss"></div>
      </div>

      <!-- Right shaded depth panel -->
      <div class="carton-side">
        <div class="side-sheen"></div>
        <div class="side-gold"></div>
        <div class="side-text">
          <span class="side-brand">BRAND NAME</span>
          <span class="side-sep">•</span>
          <span class="side-form">${formText}</span>
          <span class="side-sep">•</span>
          <span class="side-mfg">Mfg. by: ${mfgText}</span>
        </div>
        <div class="side-sample">Sample Mock-up</div>
      </div>

      <!-- Main front coated-board face -->
      <div class="carton-front">
        <div class="paper-grain"></div>
        <div class="front-rim-light"></div>

        <div class="front-header">
          <div class="header-orb"></div>
          <div class="header-arc"></div>
          <div class="header-sheen"></div>
          <div class="front-header-row">
            <span class="rx-pill">${escapeHtml(theme.label)}</span>
            <span class="form-tag">${formText}</span>
          </div>
        </div>
        <div class="gold-rule"></div>

        <div class="front-body">
          <div class="brand-lockup">
            <div class="brand-name">BRAND NAME</div>
            <div class="brand-sub">${formText}</div>
          </div>

          <div class="comp-box" data-autofit="carton-comp">
            <span class="comp-text">${compText}</span>
          </div>

          ${badges ? `<div class="badges-stack">${badges}</div>` : ""}
        </div>

        <div class="front-footer">
          <div class="mfg-line"><strong>Mfg. by:</strong> ${mfgText}</div>
          <div class="sample-pill">Sample Mock-up — Not for Sale</div>
        </div>
      </div>
    </div>
  </div>`;
}

function renderPrimaryPack(p: MockupProduct, theme: CategoryTheme): string {
  const formText = escapeHtml((p.form || theme.label).toUpperCase());
  const compText = escapeHtml(p.composition);
  const mfgText = escapeHtml(p.manufacturer || "Zencell Healthcare Pvt. Ltd.");
  const vetChip = p.veterinary
    ? `<div class="lbl-vet">For Veterinary Use Only — Not for Human Use</div>`
    : "";
  const expChip = p.exportOnly ? `<div class="lbl-exp">For Export Only</div>` : "";

  switch (p.packaging) {
    case "alu-alu-strip-box":
      return `
      <div class="pack-alualu">
        <div class="pack-cast alualu-cast"></div>
        <div class="pack-ao alualu-ao"></div>
        <div class="blister-foil">
          <div class="foil-side-edge"></div>
          <div class="foil-sheen-sweep"></div>
          <div class="foil-crimp-top"></div>
          <div class="foil-print-strip">
            <span class="foil-brand">BRAND NAME</span>
            <span class="foil-form">${formText}</span>
          </div>
          <div class="foil-gold-hairline"></div>
          <div class="blister-grid">
            ${Array.from({ length: 10 })
              .map(
                () =>
                  `<div class="cavity"><div class="cavity-trench"><div class="cavity-dome"><div class="dome-spec"></div></div></div></div>`
              )
              .join("")}
          </div>
          <div class="foil-comp-area" data-autofit="label-comp">
            <span class="comp-text">${compText}</span>
          </div>
          ${vetChip ? `<div class="foil-badge-wrap">${vetChip}</div>` : ""}
          ${expChip ? `<div class="foil-badge-wrap">${expChip}</div>` : ""}
          <div class="foil-foot">
            <span><strong>Mfg. by:</strong> ${mfgText}</span>
            <span class="foil-sample">Sample Mock-up — Not for Sale</span>
          </div>
          <div class="foil-crimp-bot"></div>
        </div>
      </div>`;

    case "bolus-strip-box":
      return `
      <div class="pack-bolus">
        <div class="pack-cast bolus-cast"></div>
        <div class="pack-ao bolus-ao"></div>
        <div class="bolus-foil">
          <div class="foil-side-edge"></div>
          <div class="foil-sheen-sweep"></div>
          <div class="foil-crimp-top"></div>
          <div class="foil-print-strip bolus-header">
            <span class="foil-brand">BRAND NAME</span>
            <span class="foil-form">${formText}</span>
          </div>
          <div class="foil-gold-hairline"></div>
          <div class="bolus-grid">
            ${Array.from({ length: 4 })
              .map(
                () =>
                  `<div class="bolus-cavity"><div class="bolus-trench"><div class="bolus-dome"><div class="dome-spec bolus-spec"></div></div></div></div>`
              )
              .join("")}
          </div>
          <div class="foil-comp-area bolus-comp" data-autofit="label-comp">
            <span class="comp-text">${compText}</span>
          </div>
          ${vetChip ? `<div class="foil-badge-wrap">${vetChip}</div>` : ""}
          ${expChip ? `<div class="foil-badge-wrap">${expChip}</div>` : ""}
          <div class="foil-foot">
            <span><strong>Mfg. by:</strong> ${mfgText}</span>
            <span class="foil-sample">Sample Mock-up — Not for Sale</span>
          </div>
          <div class="foil-crimp-bot"></div>
        </div>
      </div>`;

    case "bottle-carton":
      return `
      <div class="pack-bottle">
        <div class="pack-cast bottle-cast"></div>
        <div class="pack-ao bottle-ao"></div>
        <div class="bottle-cap">
          <div class="cap-top-bevel"></div>
          <div class="cap-ribs"></div>
          <div class="cap-gloss"></div>
        </div>
        <div class="bottle-tamper"></div>
        <div class="bottle-neck"></div>
        <div class="bottle-shoulder">
          <div class="shoulder-spec"></div>
          <div class="shoulder-rim"></div>
        </div>
        <div class="bottle-body">
          <div class="glass-softbox-l"></div>
          <div class="glass-softbox-r"></div>
          <div class="glass-bounce"></div>
          <div class="wrap-label">
            <div class="label-cylinder-shade"></div>
            <div class="wrap-band">
              <span class="lbl-form">${formText}</span>
            </div>
            <div class="wrap-gold"></div>
            <div class="wrap-body">
              <div class="lbl-brand">BRAND NAME</div>
              <div class="lbl-comp" data-autofit="label-comp">
                <span class="comp-text">${compText}</span>
              </div>
              ${vetChip}${expChip}
              <div class="lbl-mfg"><strong>Mfg. by:</strong> ${mfgText}</div>
              <div class="lbl-sample">Sample Mock-up — Not for Sale</div>
            </div>
          </div>
        </div>
        <div class="bottle-punt">
          <div class="punt-glint"></div>
        </div>
      </div>`;

    case "dropper-bottle-carton":
      return `
      <div class="pack-dropper">
        <div class="pack-cast dropper-cast"></div>
        <div class="pack-ao dropper-ao"></div>
        <div class="dropper-bulb">
          <div class="bulb-sheen"></div>
        </div>
        <div class="dropper-collar">
          <div class="cap-ribs"></div>
          <div class="cap-gloss"></div>
        </div>
        <div class="dropper-collar-ring"></div>
        <div class="dropper-neck"></div>
        <div class="dropper-shoulder">
          <div class="shoulder-spec dropper-spec"></div>
        </div>
        <div class="dropper-body">
          <div class="glass-softbox-l"></div>
          <div class="glass-softbox-r"></div>
          <div class="wrap-label dropper-label">
            <div class="label-cylinder-shade"></div>
            <div class="wrap-band">
              <span class="lbl-form">${formText}</span>
            </div>
            <div class="wrap-gold"></div>
            <div class="wrap-body">
              <div class="lbl-brand">BRAND NAME</div>
              <div class="lbl-comp" data-autofit="label-comp">
                <span class="comp-text">${compText}</span>
              </div>
              ${vetChip}${expChip}
              <div class="lbl-mfg"><strong>Mfg. by:</strong> ${mfgText}</div>
              <div class="lbl-sample">Sample Mock-up — Not for Sale</div>
            </div>
          </div>
        </div>
        <div class="dropper-punt"></div>
      </div>`;

    case "tube-carton":
      return `
      <div class="pack-tube">
        <div class="pack-cast tube-cast"></div>
        <div class="pack-ao tube-ao"></div>
        <div class="tube-crimp">
          <div class="crimp-emboss"></div>
        </div>
        <div class="tube-body">
          <div class="tube-shade-cyl"></div>
          <div class="tube-softbox"></div>
          <div class="tube-band">
            <span>${formText}</span>
          </div>
          <div class="tube-gold"></div>
          <div class="tube-print">
            <div class="lbl-brand">BRAND NAME</div>
            <div class="lbl-comp tube-comp" data-autofit="label-comp">
              <span class="comp-text">${compText}</span>
            </div>
            ${vetChip}${expChip}
            <div class="lbl-mfg"><strong>Mfg. by:</strong> ${mfgText}</div>
            <div class="lbl-sample">Sample Mock-up — Not for Sale</div>
          </div>
        </div>
        <div class="tube-shoulder">
          <div class="tube-shoulder-shine"></div>
        </div>
        <div class="tube-cap">
          <div class="cap-ribs"></div>
          <div class="cap-gloss"></div>
        </div>
      </div>`;

    case "soap-wrapper-carton":
      return `
      <div class="pack-soap">
        <div class="pack-cast soap-cast"></div>
        <div class="pack-ao soap-ao"></div>
        <div class="soap-bar-3d">
          <div class="soap-thickness"></div>
          <div class="soap-bar">
            <div class="soap-gloss-streak"></div>
            <div class="soap-fold-left">
              <div class="pleat-top"></div>
              <div class="pleat-bot"></div>
            </div>
            <div class="soap-face">
              <div class="soap-accent-bar"></div>
              <div class="soap-brand">BRAND NAME</div>
              <div class="soap-form">${formText}</div>
              <div class="soap-comp" data-autofit="label-comp">
                <span class="comp-text">${compText}</span>
              </div>
              ${vetChip}${expChip}
              <div class="soap-foot">
                <span><strong>Mfg. by:</strong> ${mfgText}</span>
                <span class="soap-sample">Sample Mock-up — Not for Sale</span>
              </div>
            </div>
            <div class="soap-fold-right">
              <div class="pleat-top"></div>
              <div class="pleat-bot"></div>
            </div>
          </div>
        </div>
      </div>`;

    case "powder-container-carton":
    default:
      return `
      <div class="pack-jar">
        <div class="pack-cast jar-cast"></div>
        <div class="pack-ao jar-ao"></div>
        <div class="jar-lid">
          <div class="lid-top-lip"></div>
          <div class="cap-ribs"></div>
          <div class="cap-gloss"></div>
        </div>
        <div class="jar-neck"></div>
        <div class="jar-shoulder">
          <div class="jar-shoulder-gloss"></div>
        </div>
        <div class="jar-body">
          <div class="hdpe-softbox-l"></div>
          <div class="hdpe-softbox-r"></div>
          <div class="wrap-label jar-label">
            <div class="label-cylinder-shade"></div>
            <div class="wrap-band">
              <span class="lbl-form">${formText}</span>
            </div>
            <div class="wrap-gold"></div>
            <div class="wrap-body">
              <div class="lbl-brand">BRAND NAME</div>
              <div class="lbl-comp jar-comp" data-autofit="label-comp">
                <span class="comp-text">${compText}</span>
              </div>
              ${vetChip}${expChip}
              <div class="lbl-mfg"><strong>Mfg. by:</strong> ${mfgText}</div>
              <div class="lbl-sample">Sample Mock-up — Not for Sale</div>
            </div>
          </div>
        </div>
        <div class="jar-base-rim"></div>
      </div>`;
  }
}

export function buildMockupHtml(p: MockupProduct): string {
  const theme = CATEGORY_THEMES[p.category] || CATEGORY_THEMES.tablets;
  const isWideCarton =
    p.packaging === "soap-wrapper-carton" || p.packaging === "bolus-strip-box";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  :root {
    --primary: ${theme.primary};
    --dark: ${theme.dark};
    --mid: ${theme.mid};
    --light: ${theme.light};
    --tint: ${theme.tint};
    --accent: ${theme.accent};
    --accent-light: ${theme.accentLight};
    --cap: ${theme.cap};
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 1200px;
    overflow: hidden;
    font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
    background: linear-gradient(180deg, ${theme.wallTop} 0%, ${theme.wallBot} 72%, ${theme.floorTop} 72.5%, ${theme.floorBot} 100%);
    position: relative;
  }

  /* Studio cyclorama lighting */
  .studio-key-light {
    position: absolute;
    width: 1200px; height: 900px;
    left: -180px; top: -180px;
    background: radial-gradient(ellipse at 45% 42%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.35) 38%, transparent 68%);
    pointer-events: none;
  }
  .studio-rim-glow {
    position: absolute;
    width: 780px; height: 780px;
    right: -140px; top: 80px;
    background: radial-gradient(circle, ${theme.light}26 0%, transparent 65%);
    pointer-events: none;
  }
  .studio-sweep-horizon {
    position: absolute;
    left: 0; right: 0; top: 72.2%;
    height: 24px;
    background: linear-gradient(180deg, rgba(11,31,58,0.065) 0%, rgba(255,255,255,0.45) 45%, transparent 100%);
    filter: blur(5px);
    pointer-events: none;
  }
  .floor-reflection {
    position: absolute;
    left: 80px; right: 80px; bottom: 0; height: 220px;
    background: radial-gradient(ellipse at 48% 0%, rgba(255,255,255,0.52) 0%, transparent 72%);
    pointer-events: none;
  }

  /* Minimal corner tags */
  .top-pill {
    position: absolute; top: 44px; left: 54px; z-index: 10;
    display: inline-flex; align-items: center; gap: 10px;
    padding: 9px 18px; border-radius: 999px;
    background: rgba(255,255,255,0.9);
    border: 1px solid ${theme.primary}28;
    font-size: 12px; font-weight: 800; letter-spacing: 0.16em;
    color: var(--dark); text-transform: uppercase;
    box-shadow: 0 8px 24px rgba(11,31,58,0.08), inset 0 1px 0 #fff;
  }
  .top-dot { width: 8px; height: 8px; border-radius: 999px; background: var(--primary); }
  .corner-code {
    position: absolute; top: 52px; right: 56px; z-index: 10;
    font-size: 13px; font-weight: 600; letter-spacing: 0.08em;
    color: #4E6072; font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
  }

  .stage { position: relative; width: 1200px; height: 1200px; z-index: 2; }

  /* 3D CARTON WITH MULTI-LAYER SHADOWS */
  .carton-wrap {
    position: absolute;
    left: 104px;
    bottom: 168px;
    width: 492px;
    height: 775px;
    z-index: 3;
  }
  .carton-wrap.carton-wide {
    left: 88px;
    bottom: 205px;
    width: 525px;
    height: 685px;
  }
  .carton-cast-shadow {
    position: absolute;
    left: -18px; right: -120px; bottom: -46px; height: 92px;
    border-radius: 50%;
    background: radial-gradient(ellipse at 42% 48%, rgba(11,31,58,0.34) 0%, rgba(11,31,58,0.14) 46%, transparent 74%);
    filter: blur(13px);
  }
  .carton-ao-shadow {
    position: absolute;
    left: 8px; right: 4px; bottom: -18px; height: 34px;
    border-radius: 50%;
    background: radial-gradient(ellipse at center, rgba(11,31,58,0.42) 0%, transparent 72%);
    filter: blur(5px);
  }
  .carton-3d {
    position: relative; width: 100%; height: 100%;
    transform: perspective(1800px) rotateY(-4deg);
  }
  .carton-top {
    position: absolute;
    left: 28px; top: 0;
    width: 444px; height: 46px;
    background: linear-gradient(175deg, ${theme.light} 0%, ${theme.primary} 62%, ${theme.dark} 100%);
    transform: skewX(-42deg);
    transform-origin: bottom left;
    border-radius: 5px 5px 0 0;
    box-shadow: inset 0 2px 3px rgba(255,255,255,0.42), inset 0 -2px 6px rgba(0,0,0,0.2);
    display: flex; align-items: center; justify-content: center;
    overflow: hidden;
  }
  .carton-wide .carton-top { width: 472px; }
  .tuck-crease {
    position: absolute; top: 10px; left: 16px; right: 16px; height: 1.5px;
    background: rgba(255,255,255,0.35);
    box-shadow: 0 1px 0 rgba(0,0,0,0.2);
  }
  .tuck-notch {
    position: absolute; top: 0; left: 50%; width: 58px; height: 10px;
    transform: translateX(-50%);
    border-radius: 0 0 12px 12px;
    border: 1px solid rgba(0,0,0,0.25);
    border-top: none;
    background: rgba(0,0,0,0.08);
  }
  .top-brand {
    color: rgba(255,255,255,0.9); font-size: 13px; font-weight: 800;
    letter-spacing: 0.22em; transform: skewX(42deg);
  }
  .top-gloss {
    position: absolute; inset: 0;
    background: linear-gradient(90deg, rgba(255,255,255,0.22), transparent 45%, rgba(255,255,255,0.12));
  }

  .carton-side {
    position: absolute;
    left: 444px; top: 46px;
    width: 78px; height: calc(100% - 46px);
    background: linear-gradient(90deg, #041C21 0%, ${theme.dark} 16%, ${theme.primary} 56%, ${theme.dark} 100%);
    transform: skewY(-29deg);
    transform-origin: top left;
    border-radius: 0 6px 6px 0;
    box-shadow: inset 6px 0 16px rgba(0,0,0,0.38), inset -2px 0 6px rgba(255,255,255,0.12);
    display: flex; flex-direction: column;
    justify-content: space-between; align-items: center;
    padding: 26px 6px;
    overflow: hidden;
  }
  .carton-wide .carton-side { left: 472px; }
  .side-sheen {
    position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(255,255,255,0.12) 0%, transparent 32%, rgba(0,0,0,0.2) 100%);
  }
  .side-gold {
    width: 100%; height: 6px; position: relative; z-index: 2;
    background: linear-gradient(90deg, var(--accent), var(--accent-light), var(--accent));
  }
  .side-text {
    position: relative; z-index: 2;
    writing-mode: vertical-rl; transform: rotate(180deg);
    display: flex; align-items: center; gap: 12px;
    color: rgba(255,255,255,0.93); white-space: nowrap;
  }
  .side-brand { font-size: 14px; font-weight: 800; letter-spacing: 0.14em; }
  .side-sep { opacity: 0.45; font-size: 10px; }
  .side-form { font-size: 10px; font-weight: 600; letter-spacing: 0.14em; opacity: 0.88; }
  .side-mfg { font-size: 9px; opacity: 0.8; }
  .side-sample {
    position: relative; z-index: 2;
    writing-mode: vertical-rl; transform: rotate(180deg);
    font-size: 9px; letter-spacing: 0.1em;
    color: rgba(255,255,255,0.72); text-transform: uppercase; white-space: nowrap;
  }

  .carton-front {
    position: absolute; left: 0; top: 46px;
    width: 444px; height: calc(100% - 46px);
    background: linear-gradient(162deg, #FFFFFF 0%, #FBFDFE 52%, ${theme.tint} 100%);
    border-radius: 5px;
    box-shadow:
      inset 0 0 0 1px rgba(11,31,58,0.08),
      inset 6px 0 18px rgba(255,255,255,0.95),
      inset -4px 0 14px rgba(11,31,58,0.05),
      -14px 20px 44px rgba(11,31,58,0.14);
    display: flex; flex-direction: column; overflow: hidden;
  }
  .carton-wide .carton-front { width: 472px; }
  .paper-grain {
    position: absolute; inset: 0; background-image: ${PAPER_GRAIN_URI};
    pointer-events: none; z-index: 1;
  }
  .front-rim-light {
    position: absolute; top: 0; bottom: 0; right: 0; width: 3px;
    background: linear-gradient(180deg, rgba(255,255,255,0.95), rgba(255,255,255,0.4));
    z-index: 5; pointer-events: none;
  }

  .front-header {
    position: relative; z-index: 2;
    background: linear-gradient(135deg, ${theme.light} 0%, ${theme.primary} 38%, ${theme.dark} 100%);
    padding: 30px 30px 28px; overflow: hidden;
  }
  .header-orb {
    position: absolute; right: -46px; top: -66px; width: 220px; height: 220px;
    border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,0.18), transparent 68%);
  }
  .header-arc {
    position: absolute; right: -55px; bottom: -85px; width: 280px; height: 150px;
    border-radius: 50%; border: 2px solid rgba(255,255,255,0.16);
  }
  .header-sheen {
    position: absolute; inset: 0;
    background: linear-gradient(115deg, rgba(255,255,255,0.18) 0%, transparent 42%);
  }
  .front-header-row {
    position: relative; z-index: 2;
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
  }
  .rx-pill { font-size: 11px; font-weight: 800; letter-spacing: 0.16em; color: #fff; text-transform: uppercase; }
  .form-tag {
    background: rgba(255,255,255,0.18);
    border: 1px solid rgba(255,255,255,0.36);
    color: #fff; padding: 5px 12px; border-radius: 999px;
    font-size: 11px; font-weight: 700; letter-spacing: 0.1em;
    text-transform: uppercase; white-space: nowrap;
  }
  .gold-rule {
    position: relative; z-index: 2; height: 7px;
    background: linear-gradient(90deg, var(--accent) 0%, var(--accent-light) 34%, var(--accent) 68%, var(--accent-light) 100%);
    box-shadow: 0 1px 3px rgba(0,0,0,0.12);
  }

  .front-body {
    position: relative; z-index: 2; flex: 1;
    padding: 36px 32px 20px; display: flex; flex-direction: column;
    gap: 20px; min-height: 0;
  }
  .brand-lockup { border-left: 5px solid var(--primary); padding-left: 16px; }
  .brand-name {
    font-size: 52px; line-height: 0.96; font-weight: 900;
    letter-spacing: -0.025em; color: var(--dark);
    text-shadow: 0 1px 0 rgba(255,255,255,0.8);
  }
  .brand-sub {
    margin-top: 8px; font-size: 13px; font-weight: 800;
    letter-spacing: 0.18em; color: var(--primary); text-transform: uppercase;
  }
  .comp-box {
    flex: 1; min-height: 92px; max-height: 280px;
    border-radius: 10px;
    border: 1px solid ${theme.primary}22;
    background: rgba(255,255,255,0.92);
    box-shadow: inset 0 1px 4px rgba(11,31,58,0.04);
    padding: 18px 20px; overflow: hidden;
    display: flex; align-items: center;
  }
  .comp-box .comp-text {
    display: block; font-size: 17px; line-height: 1.42;
    font-weight: 500; color: #192B3D; word-break: break-word;
  }
  .badges-stack { display: flex; flex-direction: column; gap: 8px; }
  .badge {
    border-radius: 6px; padding: 8px 12px;
    font-size: 11.5px; font-weight: 800; letter-spacing: 0.04em;
    text-align: center; text-transform: uppercase;
    box-shadow: 0 2px 6px rgba(0,0,0,0.14);
  }
  .badge-vet { background: linear-gradient(180deg, #D32F2F, #B71C1C); color: #fff; }
  .badge-export { background: linear-gradient(180deg, #16335B, #0B1F3A); color: #fff; }

  .front-footer {
    position: relative; z-index: 2;
    border-top: 1px solid ${theme.primary}1F;
    background: rgba(255,255,255,0.78);
    padding: 18px 30px 22px;
    display: flex; flex-direction: column; gap: 8px;
  }
  .mfg-line { font-size: 14px; color: #1D3042; }
  .mfg-line strong { color: var(--dark); }
  .sample-pill {
    align-self: flex-start;
    border: 1px dashed #6B7C8D; color: #485868;
    background: #F3F6F8; border-radius: 4px;
    padding: 4px 10px; font-size: 10.5px; font-weight: 700;
    letter-spacing: 0.08em; text-transform: uppercase;
  }

  /* SHARED WRAP LABEL STYLES */
  .wrap-label {
    position: relative; z-index: 3;
    background: #FFFFFF;
    box-shadow: 0 4px 14px rgba(0,0,0,0.28);
    display: flex; flex-direction: column; overflow: hidden;
  }
  .label-cylinder-shade {
    position: absolute; inset: 0; z-index: 6; pointer-events: none;
    background: linear-gradient(90deg,
      rgba(11,31,58,0.28) 0%,
      rgba(255,255,255,0.26) 18%,
      rgba(255,255,255,0.06) 34%,
      rgba(255,255,255,0) 56%,
      rgba(11,31,58,0.08) 78%,
      rgba(11,31,58,0.32) 100%);
  }
  .wrap-band {
    background: linear-gradient(90deg, var(--dark) 0%, var(--primary) 26%, var(--light) 48%, var(--dark) 100%);
    padding: 12px 18px; text-align: center;
  }
  .wrap-gold {
    height: 4px;
    background: linear-gradient(90deg, var(--accent), var(--accent-light), var(--accent));
  }
  .wrap-body {
    position: relative; z-index: 2; flex: 1;
    padding: 16px 20px 14px; display: flex; flex-direction: column;
    gap: 7px; min-height: 0;
  }
  .lbl-brand { font-size: 20px; font-weight: 900; color: var(--dark); letter-spacing: -0.02em; line-height: 1.04; }
  .lbl-form { font-size: 10px; font-weight: 800; color: #FFFFFF; letter-spacing: 0.14em; text-transform: uppercase; }
  .lbl-comp { flex: 1; min-height: 44px; overflow: hidden; font-size: 11px; line-height: 1.32; color: #192B3D; font-weight: 500; word-break: break-word; }
  .lbl-vet {
    background: #C62828; color: #fff; font-size: 8px; font-weight: 800;
    text-transform: uppercase; text-align: center; padding: 3px 5px; border-radius: 3px; line-height: 1.2;
  }
  .lbl-exp {
    background: #0B1F3A; color: #fff; font-size: 8px; font-weight: 800;
    text-transform: uppercase; text-align: center; padding: 3px 5px; border-radius: 3px;
  }
  .lbl-mfg { font-size: 9px; color: #24374A; line-height: 1.25; }
  .lbl-sample {
    font-size: 8px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
    color: #536373; border-top: 1px dashed #B5C1CC; padding-top: 4px;
  }

  /* SHARED PACK SHADOWS */
  .pack-cast {
    position: absolute; bottom: -40px; left: -16px; right: -56px; height: 74px;
    border-radius: 50%;
    background: radial-gradient(ellipse at 40% 48%, rgba(11,31,58,0.34) 0%, rgba(11,31,58,0.12) 50%, transparent 76%);
    filter: blur(11px);
  }
  .pack-ao {
    position: absolute; bottom: -14px; left: 8px; right: 8px; height: 28px;
    border-radius: 50%;
    background: radial-gradient(ellipse at center, rgba(11,31,58,0.44) 0%, transparent 72%);
    filter: blur(4px);
  }

  /* 1. ULTRA-REALISTIC ALU-ALU BLISTER STRIP */
  .pack-alualu {
    position: absolute; right: 84px; bottom: 150px; width: 400px; height: 618px;
    transform: perspective(1500px) rotateY(8deg) rotateX(4deg) rotateZ(7deg);
    z-index: 4;
  }
  .blister-foil {
    position: relative; width: 100%; height: 100%; border-radius: 18px;
    background: linear-gradient(128deg, #FFFFFF 0%, #C8D0D8 14%, #F2F5F7 28%, #9FAAB5 48%, #E7ECEF 66%, #ADB7C2 84%, #F0F3F5 100%);
    box-shadow:
      inset 0 0 0 2px rgba(255,255,255,0.9),
      inset 0 0 0 5px rgba(110,124,138,0.28),
      -10px 24px 48px rgba(11,31,58,0.28),
      8px 6px 0 -1px #9AA5B0;
    display: flex; flex-direction: column; overflow: hidden;
  }
  .foil-side-edge {
    position: absolute; top: 0; bottom: 0; right: 0; width: 5px;
    background: linear-gradient(180deg, #E8EDF1, #7C8792, #E8EDF1);
    opacity: 0.7; z-index: 5;
  }
  .foil-sheen-sweep {
    position: absolute; inset: 0; z-index: 4; pointer-events: none;
    background: linear-gradient(115deg, transparent 18%, rgba(255,255,255,0.42) 34%, transparent 50%, rgba(255,255,255,0.25) 72%, transparent 86%);
  }
  .foil-crimp-top, .foil-crimp-bot {
    height: 22px; flex-shrink: 0;
    background:
      repeating-linear-gradient(90deg, rgba(80,92,106,0.34) 0 3px, rgba(255,255,255,0.68) 3px 6px),
      repeating-linear-gradient(0deg, rgba(80,92,106,0.2) 0 2px, transparent 2px 5px);
    border-bottom: 1px solid rgba(90,104,118,0.42);
  }
  .foil-crimp-bot { border-top: 1px solid rgba(90,104,118,0.42); border-bottom: none; }
  .foil-print-strip {
    position: relative; z-index: 3;
    background: linear-gradient(90deg, var(--dark), var(--primary), var(--mid));
    color: #fff; padding: 13px 22px;
    display: flex; justify-content: space-between; align-items: center;
  }
  .foil-gold-hairline {
    height: 3px; position: relative; z-index: 3;
    background: linear-gradient(90deg, var(--accent), var(--accent-light), var(--accent));
  }
  .foil-brand { font-size: 19px; font-weight: 900; letter-spacing: 0.05em; }
  .foil-form { font-size: 10px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; opacity: 0.92; }
  .blister-grid {
    position: relative; z-index: 3;
    display: grid; grid-template-columns: repeat(2, 1fr);
    gap: 16px 26px; padding: 24px 34px 20px;
  }
  .cavity {
    height: 54px; border-radius: 15px; padding: 4px;
    background: linear-gradient(145deg, #7E8B98 0%, #E7ECEF 52%, #FFFFFF 100%);
    box-shadow: 0 5px 10px rgba(30,44,58,0.28), inset 1px 1px 2px rgba(50,64,78,0.4);
  }
  .cavity-trench {
    width: 100%; height: 100%; border-radius: 12px; padding: 3px;
    background: linear-gradient(145deg, #9AA6B2, #F4F7F9);
  }
  .cavity-dome {
    position: relative; width: 100%; height: 100%; border-radius: 9px; overflow: hidden;
    background: linear-gradient(150deg, #FFFFFF 0%, #E2E7EC 36%, #B4BEC8 72%, #EEF2F5 100%);
    box-shadow: inset -4px -5px 8px rgba(70,84,98,0.38), inset 3px 3px 7px rgba(255,255,255,0.95);
  }
  .dome-spec {
    position: absolute; left: 10%; right: 26%; top: 14%; height: 30%;
    border-radius: 99px;
    background: linear-gradient(180deg, rgba(255,255,255,0.95), rgba(255,255,255,0.1));
    filter: blur(1px);
  }
  .foil-comp-area {
    position: relative; z-index: 3; flex: 1;
    margin: 0 22px; padding: 10px 13px; border-radius: 7px;
    background: rgba(255,255,255,0.78);
    border: 1px solid rgba(11,31,58,0.14);
    box-shadow: inset 0 1px 3px rgba(0,0,0,0.06);
    overflow: hidden; font-size: 11px; line-height: 1.32; color: #192B3D;
  }
  .foil-badge-wrap { position: relative; z-index: 3; margin: 6px 22px 0; }
  .foil-foot {
    position: relative; z-index: 3;
    padding: 9px 22px 11px; display: flex; flex-direction: column; gap: 2px;
    font-size: 9px; color: #243648; letter-spacing: 0.03em;
  }
  .foil-sample { font-weight: 700; text-transform: uppercase; color: #4A5A6B; }
  .alualu-cast { left: -12px; right: -30px; bottom: -46px; }
  .alualu-ao { left: 26px; right: 22px; bottom: -22px; }

  /* 2. ULTRA-REALISTIC BOLUS FOIL STRIP */
  .pack-bolus {
    position: absolute; right: 78px; bottom: 162px; width: 422px; height: 572px;
    transform: perspective(1500px) rotateY(7deg) rotateX(4deg) rotateZ(5deg);
    z-index: 4;
  }
  .bolus-foil {
    position: relative; width: 100%; height: 100%; border-radius: 18px;
    background: linear-gradient(128deg, #FFFFFF 0%, #C5CED6 16%, #F2F5F7 32%, #9EA9B4 54%, #E8EDF0 74%, #A8B3BE 100%);
    box-shadow:
      inset 0 0 0 2px rgba(255,255,255,0.9),
      -10px 24px 48px rgba(11,31,58,0.28),
      8px 6px 0 -1px #98A3AE;
    display: flex; flex-direction: column; overflow: hidden;
  }
  .bolus-header { padding: 15px 22px; }
  .bolus-grid {
    position: relative; z-index: 3;
    display: grid; grid-template-columns: repeat(2, 1fr);
    gap: 20px 22px; padding: 20px 28px 14px;
  }
  .bolus-cavity {
    height: 102px; border-radius: 50px; padding: 5px;
    background: linear-gradient(145deg, #7B8895, #E7ECEF 55%, #FFFFFF);
    box-shadow: 0 7px 14px rgba(30,44,58,0.34), inset 2px 2px 4px rgba(50,64,78,0.42);
  }
  .bolus-trench {
    width: 100%; height: 100%; border-radius: 46px; padding: 4px;
    background: linear-gradient(145deg, #9AA7B4, #F5F8FA);
  }
  .bolus-dome {
    position: relative; width: 100%; height: 100%; border-radius: 42px; overflow: hidden;
    background: linear-gradient(148deg, #FFFFFF 0%, #DFE5EB 36%, #A8B4C0 74%, #E6ECF0 100%);
    box-shadow: inset -6px -7px 12px rgba(60,74,88,0.42), inset 5px 5px 10px rgba(255,255,255,0.96);
  }
  .bolus-spec { top: 13%; height: 34%; left: 12%; right: 24%; }
  .bolus-comp { margin: 0 22px; max-height: 112px; }
  .bolus-cast { left: -8px; right: -26px; bottom: -44px; }
  .bolus-ao { left: 26px; right: 20px; bottom: -20px; }

  /* 3. ULTRA-REALISTIC AMBER GLASS BOTTLE */
  .pack-bottle {
    position: absolute; right: 126px; bottom: 162px; width: 320px; height: 688px;
    display: flex; flex-direction: column; align-items: center; z-index: 4;
  }
  .bottle-cap {
    position: relative; width: 122px; height: 70px; border-radius: 11px 11px 4px 4px;
    background: linear-gradient(90deg, #06181B 0%, var(--dark) 18%, var(--cap) 32%, var(--light) 48%, var(--primary) 66%, var(--dark) 100%);
    box-shadow: inset 0 3px 5px rgba(255,255,255,0.38), 0 6px 14px rgba(0,0,0,0.24);
    overflow: hidden;
  }
  .cap-top-bevel {
    position: absolute; left: 0; right: 0; top: 0; height: 9px;
    background: linear-gradient(90deg, rgba(255,255,255,0.18), rgba(255,255,255,0.52), rgba(255,255,255,0.1));
  }
  .cap-ribs {
    position: absolute; inset: 10px 4px 6px;
    background: repeating-linear-gradient(90deg, rgba(255,255,255,0.18) 0 2.5px, rgba(0,0,0,0.24) 2.5px 6px);
    border-radius: 3px;
  }
  .cap-gloss {
    position: absolute; left: 24%; top: 0; bottom: 0; width: 20%;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.38), transparent);
  }
  .bottle-tamper {
    width: 128px; height: 15px; border-radius: 3px;
    background: linear-gradient(90deg, var(--dark), var(--light) 45%, var(--dark));
    box-shadow: 0 3px 5px rgba(0,0,0,0.32);
  }
  .bottle-neck {
    width: 104px; height: 32px;
    background: linear-gradient(90deg, #220D03 0%, #7C3D12 24%, #CE7B32 42%, #8C4716 68%, #1C0A02 100%);
  }
  .bottle-shoulder {
    position: relative; width: 312px; height: 92px; overflow: hidden;
    border-radius: 140px 140px 0 0 / 90px 90px 0 0;
    background: linear-gradient(90deg, #1E0B02 0%, #632F0E 16%, #B86524 30%, #E1984E 41%, #8E4818 60%, #441E08 82%, #190802 100%);
    box-shadow: inset 0 12px 26px rgba(255,222,175,0.22);
  }
  .shoulder-spec {
    position: absolute; left: 48px; top: 18px; width: 58px; height: 52px;
    border-radius: 50%;
    background: radial-gradient(ellipse, rgba(255,244,225,0.58) 0%, transparent 72%);
    transform: rotate(-28deg);
  }
  .shoulder-rim {
    position: absolute; left: 0; right: 0; bottom: 0; height: 6px;
    background: rgba(0,0,0,0.22); filter: blur(2px);
  }
  .bottle-body {
    position: relative; width: 312px; height: 452px; overflow: hidden;
    background: linear-gradient(90deg, #1C0A02 0%, #5D2C0C 14%, #A95B20 28%, #DA8E44 39%, #7E3F14 58%, #3B1A06 82%, #140601 100%);
    box-shadow: 0 28px 54px rgba(11,31,58,0.3);
    display: flex; align-items: center; justify-content: center;
  }
  .glass-softbox-l {
    position: absolute; left: 22px; top: 0; bottom: 0; width: 32px; z-index: 4;
    background: linear-gradient(90deg, rgba(255,248,236,0.08), rgba(255,248,236,0.48), rgba(255,248,236,0.05));
    filter: blur(1.5px); pointer-events: none;
  }
  .glass-softbox-r {
    position: absolute; right: 20px; top: 0; bottom: 0; width: 12px; z-index: 4;
    background: rgba(255,236,204,0.26); filter: blur(1.5px); pointer-events: none;
  }
  .glass-bounce {
    position: absolute; left: 0; right: 0; bottom: 18px; height: 34px; z-index: 2;
    background: linear-gradient(90deg, transparent, rgba(255,190,110,0.28) 42%, transparent 80%);
    filter: blur(4px);
  }
  .bottle-body .wrap-label { width: 308px; height: 368px; }
  .bottle-punt {
    position: relative; width: 308px; height: 28px;
    border-radius: 0 0 28px 28px;
    background: linear-gradient(90deg, #120601 0%, #5B2B0B 26%, #B46828 42%, #3D1B06 76%, #0D0401 100%);
    box-shadow: inset 0 -4px 8px rgba(255,196,120,0.24);
  }
  .punt-glint {
    position: absolute; left: 20%; right: 20%; bottom: 4px; height: 5px;
    border-radius: 99px; background: rgba(255,220,165,0.45); filter: blur(2px);
  }
  .bottle-cast { left: 10px; right: -44px; }
  .bottle-ao { left: 18px; right: 18px; }

  /* 4. ULTRA-REALISTIC DROPPER BOTTLE */
  .pack-dropper {
    position: absolute; right: 162px; bottom: 164px; width: 252px; height: 562px;
    display: flex; flex-direction: column; align-items: center; z-index: 4;
  }
  .dropper-bulb {
    position: relative; width: 52px; height: 82px;
    border-radius: 28px 28px 9px 9px;
    background: linear-gradient(90deg, #CFD6DD 0%, #FFFFFF 36%, #E8EDF1 68%, #B4BFC9 100%);
    box-shadow: inset -6px 0 14px rgba(11,31,58,0.16), 0 6px 14px rgba(0,0,0,0.14);
    overflow: hidden;
  }
  .bulb-sheen {
    position: absolute; left: 12px; top: 10px; width: 12px; height: 52px;
    border-radius: 99px; background: rgba(255,255,255,0.85); filter: blur(2px);
  }
  .dropper-collar {
    position: relative; width: 100px; height: 48px;
    border-radius: 8px 8px 3px 3px; overflow: hidden;
    background: linear-gradient(90deg, #06181B, var(--dark) 18%, var(--primary) 36%, var(--light) 50%, var(--dark) 100%);
    box-shadow: 0 5px 12px rgba(0,0,0,0.26);
  }
  .dropper-collar-ring {
    width: 106px; height: 10px; border-radius: 2px;
    background: linear-gradient(90deg, var(--dark), var(--light) 48%, var(--dark));
  }
  .dropper-neck {
    width: 86px; height: 22px;
    background: linear-gradient(90deg, #220D03, #964E1C 40%, #220D03);
  }
  .dropper-shoulder {
    position: relative; width: 242px; height: 68px; overflow: hidden;
    border-radius: 105px 105px 0 0 / 66px 66px 0 0;
    background: linear-gradient(90deg, #1E0B02 0%, #7C3D14 22%, #DC9046 40%, #7E3F14 68%, #160702 100%);
  }
  .dropper-spec { left: 32px; top: 14px; width: 42px; height: 36px; }
  .dropper-body {
    position: relative; width: 242px; height: 326px; overflow: hidden;
    background: linear-gradient(90deg, #1C0A02 0%, #6B3410 18%, #C47530 38%, #703612 66%, #140601 100%);
    box-shadow: 0 26px 48px rgba(11,31,58,0.28);
    display: flex; align-items: center; justify-content: center;
  }
  .dropper-label { width: 238px; height: 270px; }
  .dropper-label .lbl-brand { font-size: 17px; }
  .dropper-punt {
    width: 238px; height: 20px; border-radius: 0 0 24px 24px;
    background: linear-gradient(90deg, #120601, #7C3F14 42%, #0F0501);
  }
  .dropper-cast { left: 6px; right: -34px; }
  .dropper-ao { left: 16px; right: 16px; }

  /* 5. ULTRA-REALISTIC LAMINATE OINTMENT TUBE */
  .pack-tube {
    position: absolute; right: 150px; bottom: 160px; width: 268px; height: 654px;
    display: flex; flex-direction: column; align-items: center;
    transform: perspective(1500px) rotateY(4deg) rotateZ(3deg); z-index: 4;
  }
  .tube-crimp {
    position: relative; width: 256px; height: 30px; border-radius: 4px 4px 0 0;
    background: linear-gradient(90deg, #A3B0BC 0%, #FFFFFF 28%, #DCE3E9 70%, #98A5B2 100%);
    border: 1px solid #8D9BA8; overflow: hidden;
  }
  .crimp-emboss {
    position: absolute; inset: 3px 0;
    background: repeating-linear-gradient(90deg, rgba(90,104,118,0.34) 0 4px, rgba(255,255,255,0.62) 4px 8px);
  }
  .tube-body {
    position: relative; width: 256px; height: 484px;
    background: #FFFFFF;
    clip-path: polygon(0 0, 100% 0, 88% 100%, 12% 100%);
    box-shadow: 0 24px 48px rgba(11,31,58,0.26);
    display: flex; flex-direction: column; overflow: hidden;
  }
  .tube-shade-cyl {
    position: absolute; inset: 0; z-index: 5; pointer-events: none;
    background: linear-gradient(90deg,
      rgba(11,31,58,0.26) 0%,
      rgba(255,255,255,0.28) 20%,
      rgba(255,255,255,0) 52%,
      rgba(11,31,58,0.12) 82%,
      rgba(11,31,58,0.32) 100%);
  }
  .tube-softbox {
    position: absolute; left: 38px; top: 0; bottom: 0; width: 32px; z-index: 6;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.68), transparent);
    pointer-events: none;
  }
  .tube-band {
    position: relative; z-index: 2;
    background: linear-gradient(90deg, var(--dark) 0%, var(--primary) 34%, var(--light) 56%, var(--dark) 100%);
    color: #fff; font-size: 12px; font-weight: 800; letter-spacing: 0.16em;
    text-transform: uppercase; text-align: center; padding: 18px 16px 14px;
  }
  .tube-gold {
    position: relative; z-index: 2; height: 5px;
    background: linear-gradient(90deg, var(--accent), var(--accent-light), var(--accent));
  }
  .tube-print {
    position: relative; z-index: 2; flex: 1;
    padding: 22px 36px 20px; display: flex; flex-direction: column;
    gap: 10px; min-height: 0;
  }
  .tube-print .lbl-brand { font-size: 23px; text-align: center; }
  .tube-comp { max-height: 225px; }
  .tube-shoulder {
    position: relative; width: 194px; height: 36px; overflow: hidden;
    background: linear-gradient(90deg, #98A5B2 0%, #FFFFFF 36%, #DDE4EA 68%, #8E9BA8 100%);
    clip-path: polygon(0 0, 100% 0, 72% 100%, 28% 100%);
  }
  .tube-shoulder-shine {
    position: absolute; left: 26%; top: 0; bottom: 0; width: 22%;
    background: rgba(255,255,255,0.7); filter: blur(3px);
  }
  .tube-cap {
    position: relative; width: 96px; height: 92px; border-radius: 5px 5px 14px 14px;
    background: linear-gradient(90deg, #06181B 0%, var(--dark) 16%, var(--primary) 34%, var(--light) 48%, var(--dark) 100%);
    box-shadow: inset 0 -4px 8px rgba(0,0,0,0.28), 0 14px 26px rgba(11,31,58,0.28);
    overflow: hidden;
  }
  .tube-cast { left: 20px; right: 20px; bottom: -36px; }
  .tube-ao { left: 72px; right: 72px; bottom: -14px; }

  /* 6. ULTRA-REALISTIC 3D SOAP WRAPPER */
  .pack-soap {
    position: absolute; right: 62px; bottom: 188px; width: 486px; height: 330px;
    transform: perspective(1500px) rotateY(8deg) rotateX(6deg) rotateZ(-4deg);
    z-index: 4;
  }
  .soap-bar-3d { position: relative; width: 100%; height: 100%; }
  .soap-thickness {
    position: absolute; left: 4px; right: 2px; bottom: -12px; height: 22px;
    border-radius: 0 0 14px 14px;
    background: linear-gradient(90deg, #B8C2CC 0%, #D9E1E8 50%, #A8B3BE 100%);
    box-shadow: 0 10px 22px rgba(11,31,58,0.22);
  }
  .soap-bar {
    position: relative; width: 100%; height: 100%; border-radius: 14px;
    background: linear-gradient(158deg, #FFFFFF 0%, #FAFDFE 52%, ${theme.tint} 100%);
    box-shadow:
      inset 0 0 0 1px rgba(11,31,58,0.12),
      inset 0 2px 0 rgba(255,255,255,0.95),
      -12px 24px 46px rgba(11,31,58,0.24);
    overflow: hidden; display: flex;
  }
  .soap-gloss-streak {
    position: absolute; inset: 0; z-index: 5; pointer-events: none;
    background: linear-gradient(115deg, rgba(255,255,255,0.45) 0%, transparent 26%, rgba(255,255,255,0.2) 48%, transparent 65%);
  }
  .soap-fold-left, .soap-fold-right {
    position: relative; flex: 0 0 40px;
    background: linear-gradient(90deg, rgba(11,31,58,0.11), rgba(255,255,255,0.75), rgba(11,31,58,0.08));
    border-right: 1px solid rgba(11,31,58,0.1); overflow: hidden;
  }
  .soap-fold-right { border-right: none; border-left: 1px solid rgba(11,31,58,0.1); }
  .pleat-top {
    position: absolute; top: 0; left: 0; right: 0; height: 50%;
    background: linear-gradient(148deg, transparent 46%, rgba(11,31,58,0.1) 49%, rgba(255,255,255,0.5) 52%, transparent 56%);
  }
  .pleat-bot {
    position: absolute; bottom: 0; left: 0; right: 0; height: 50%;
    background: linear-gradient(32deg, transparent 46%, rgba(11,31,58,0.1) 49%, rgba(255,255,255,0.5) 52%, transparent 56%);
  }
  .soap-face {
    position: relative; z-index: 2; flex: 1; min-width: 0;
    padding: 22px 24px 18px; display: flex; flex-direction: column;
    gap: 8px; min-height: 0;
  }
  .soap-accent-bar {
    height: 11px; border-radius: 4px;
    background: linear-gradient(90deg, var(--dark), var(--primary), var(--accent), var(--accent-light));
  }
  .soap-brand {
    font-size: 32px; font-weight: 900; color: var(--dark);
    letter-spacing: -0.02em; line-height: 1; margin-top: 4px;
  }
  .soap-form { font-size: 11px; font-weight: 800; letter-spacing: 0.16em; color: var(--primary); text-transform: uppercase; }
  .soap-comp { flex: 1; min-height: 50px; overflow: hidden; font-size: 12px; line-height: 1.35; color: #192B3D; }
  .soap-foot {
    border-top: 1px solid ${theme.primary}22; padding-top: 8px;
    display: flex; flex-direction: column; gap: 3px; font-size: 10px; color: #26394C;
  }
  .soap-sample { font-size: 9px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #526272; }
  .soap-cast { left: -6px; right: -26px; bottom: -56px; }
  .soap-ao { left: 16px; right: 12px; bottom: -32px; }

  /* 7. ULTRA-REALISTIC HDPE POWDER JAR */
  .pack-jar {
    position: absolute; right: 92px; bottom: 164px; width: 386px; height: 562px;
    display: flex; flex-direction: column; align-items: center; z-index: 4;
  }
  .jar-lid {
    position: relative; width: 328px; height: 86px;
    border-radius: 16px 16px 6px 6px; overflow: hidden;
    background: linear-gradient(90deg, #06181B 0%, var(--dark) 16%, var(--primary) 34%, var(--light) 48%, var(--primary) 68%, var(--dark) 100%);
    box-shadow: inset 0 5px 10px rgba(255,255,255,0.34), 0 10px 20px rgba(0,0,0,0.22);
  }
  .lid-top-lip {
    position: absolute; left: 0; right: 0; top: 0; height: 11px;
    background: linear-gradient(90deg, rgba(255,255,255,0.12), rgba(255,255,255,0.48), rgba(255,255,255,0.1));
  }
  .jar-neck {
    width: 306px; height: 18px;
    background: linear-gradient(90deg, #AEB9C4, #FFFFFF 34%, #D2DBE2 70%, #98A5B2);
    box-shadow: inset 0 6px 10px rgba(11,31,58,0.28);
  }
  .jar-shoulder {
    position: relative; width: 382px; height: 34px; overflow: hidden;
    border-radius: 42px 42px 0 0 / 34px 34px 0 0;
    background: linear-gradient(90deg, #BCC6D0 0%, #FFFFFF 28%, #EFF3F6 64%, #ABB6C2 100%);
  }
  .jar-shoulder-gloss {
    position: absolute; left: 20%; top: 4px; width: 22%; height: 22px;
    border-radius: 50%; background: rgba(255,255,255,0.85); filter: blur(4px);
  }
  .jar-body {
    position: relative; width: 382px; height: 404px; overflow: hidden;
    background: linear-gradient(90deg, #BFC9D3 0%, #FFFFFF 24%, #F8FAFC 62%, #B5C0CB 100%);
    box-shadow: 0 28px 54px rgba(11,31,58,0.26);
    display: flex; align-items: center; justify-content: center;
  }
  .hdpe-softbox-l {
    position: absolute; left: 32px; top: 0; bottom: 0; width: 42px; z-index: 4;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.75), transparent);
    pointer-events: none;
  }
  .hdpe-softbox-r {
    position: absolute; right: 26px; top: 0; bottom: 0; width: 16px; z-index: 4;
    background: rgba(255,255,255,0.28); filter: blur(2px); pointer-events: none;
  }
  .jar-label { width: 376px; height: 322px; }
  .jar-label .lbl-brand { font-size: 26px; }
  .jar-base-rim {
    width: 382px; height: 24px; border-radius: 0 0 28px 28px;
    background: linear-gradient(90deg, #98A5B2 0%, #E7ECEF 30%, #DCE3E9 66%, #8C99A6 100%);
    box-shadow: inset 0 -5px 10px rgba(11,31,58,0.16);
  }
  .jar-cast { left: 0; right: -42px; }
  .jar-ao { left: 16px; right: 16px; }
</style>
</head>
<body>
  <div class="studio-key-light"></div>
  <div class="studio-rim-glow"></div>
  <div class="studio-sweep-horizon"></div>
  <div class="floor-reflection"></div>

  <div class="top-pill"><span class="top-dot"></span>${escapeHtml(theme.label)}</div>
  <div class="corner-code">${escapeHtml(p.code)}</div>

  <div class="stage">
    ${renderCarton(p, theme, isWideCarton)}
    ${renderPrimaryPack(p, theme)}
  </div>

<script>
  window.__OVERFLOW_ERRORS = [];
  document.querySelectorAll('[data-autofit]').forEach((box) => {
    const isCarton = box.dataset.autofit === 'carton-comp';
    const maxPx = isCarton ? 19 : 12.5;
    const minPx = isCarton ? 8.5 : 6.2;
    let size = maxPx;
    const target = box.querySelector('.comp-text') || box;
    target.style.fontSize = size + 'px';
    target.style.lineHeight = isCarton ? '1.38' : '1.26';

    const overflows = () =>
      box.scrollHeight > box.clientHeight + 1 ||
      box.scrollWidth > box.clientWidth + 1;

    while (size > minPx && overflows()) {
      size -= 0.4;
      target.style.fontSize = size.toFixed(1) + 'px';
      if (size < 10) target.style.lineHeight = '1.2';
    }

    if (overflows()) {
      window.__OVERFLOW_ERRORS.push({
        id: box.dataset.autofit,
        scrollHeight: box.scrollHeight,
        clientHeight: box.clientHeight,
        scrollWidth: box.scrollWidth,
        clientWidth: box.clientWidth,
        finalSize: size
      });
    }
  });
</script>
</body>
</html>`;
}
