import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { chromium } from "@playwright/test";
import { buildMockupHtml, type MockupProduct } from "../lib/mockup-template";

const MAX_BYTES = 150 * 1024;
const OUT_DIR = path.resolve(process.cwd(), "public/products");
const DATA_PATH = path.resolve(process.cwd(), "data/products.json");

const SAMPLE_CODES = [
  "ZC-TAB-001", // alu-alu-strip-box (tablets)
  "ZC-VET-001", // bolus-strip-box (veterinary)
  "ZC-LIQ-013", // bottle-carton (oral-liquids, LONGEST 268-char composition!)
  "ZC-LIQ-016", // dropper-bottle-carton (oral-liquids)
  "ZC-EXT-001", // tube-carton (external-preparations, 203 chars)
  "ZC-SOP-001", // soap-wrapper-carton (medicated-soaps)
  "ZC-EXT-009", // powder-container-carton (external-preparations)
];

function parseArgs(argv: string[]) {
  const isSamples = argv.includes("--samples");
  const isAll = argv.includes("--all");
  const isVerify = argv.includes("--verify");
  const codeIdx = argv.indexOf("--code");
  const singleCode = codeIdx >= 0 ? argv[codeIdx + 1] : null;
  const copyIdx = argv.indexOf("--copy-to");
  const copyTo = copyIdx >= 0 ? argv[copyIdx + 1] : null;
  return { isSamples, isAll, isVerify, singleCode, copyTo };
}

async function encodeUnderLimit(pngBuffer: Buffer): Promise<{ buf: Buffer; quality: number }> {
  for (const quality of [86, 80, 74, 68, 62, 56]) {
    const buf = await sharp(pngBuffer).resize(1200, 1200).webp({ quality, effort: 5 }).toBuffer();
    if (buf.length <= MAX_BYTES) return { buf, quality };
  }
  const fallback = await sharp(pngBuffer).resize(1200, 1200).webp({ quality: 50, effort: 6 }).toBuffer();
  return { buf: fallback, quality: 50 };
}

async function verifyFiles(products: MockupProduct[]) {
  let missing = 0;
  let badSize = 0;
  let badDim = 0;
  let maxBytes = 0;

  for (const p of products) {
    const file = path.join(OUT_DIR, `${p.code.toLowerCase()}.webp`);
    if (!fs.existsSync(file)) {
      console.error(`MISSING: ${file}`);
      missing++;
      continue;
    }
    const stat = fs.statSync(file);
    if (stat.size > maxBytes) maxBytes = stat.size;
    if (stat.size > MAX_BYTES) {
      console.error(`OVER 150KB: ${p.code} (${(stat.size / 1024).toFixed(1)} KB)`);
      badSize++;
    }
    const meta = await sharp(file).metadata();
    if (meta.width !== 1200 || meta.height !== 1200) {
      console.error(`BAD DIM: ${p.code} (${meta.width}x${meta.height})`);
      badDim++;
    }
  }

  console.log(`\nVerify summary: ${products.length} checked | missing=${missing} | over150KB=${badSize} | badDim=${badDim} | maxKB=${(maxBytes / 1024).toFixed(1)}`);
  if (missing || badSize || badDim) process.exit(1);
}

async function main() {
  const { isSamples, isAll, isVerify, singleCode, copyTo } = parseArgs(process.argv.slice(2));
  const products = JSON.parse(fs.readFileSync(DATA_PATH, "utf8")) as MockupProduct[];

  if (isVerify) {
    await verifyFiles(products);
    return;
  }

  let targets: MockupProduct[];
  if (singleCode) {
    const found = products.find((p) => p.code.toLowerCase() === singleCode.toLowerCase());
    if (!found) throw new Error(`Product code not found: ${singleCode}`);
    targets = [found];
  } else if (isAll) {
    targets = products;
  } else if (isSamples) {
    targets = SAMPLE_CODES.map((c) => {
      const f = products.find((p) => p.code === c);
      if (!f) throw new Error(`Sample code not found: ${c}`);
      return f;
    });
  } else {
    throw new Error("Pass one of: --samples | --all | --code <code> | --verify");
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  if (copyTo) fs.mkdirSync(copyTo, { recursive: true });

  // Use Playwright's default executable if present, otherwise fall back to any cached Chromium build in ms-playwright.
  function findExecutable(): string | undefined {
    const def = chromium.executablePath();
    if (fs.existsSync(def)) return def;
    const base = path.join(process.env.LOCALAPPDATA || "", "ms-playwright");
    if (!fs.existsSync(base)) return undefined;
    const dirs = fs.readdirSync(base).sort().reverse();
    for (const d of dirs) {
      if (d.startsWith("chromium_headless_shell-")) {
        const exe = path.join(base, d, "chrome-headless-shell-win64", "chrome-headless-shell.exe");
        if (fs.existsSync(exe)) return exe;
      }
      if (d.startsWith("chromium-")) {
        const exe = path.join(base, d, "chrome-win64", "chrome.exe");
        if (fs.existsSync(exe)) return exe;
        const exe2 = path.join(base, d, "chrome-win", "chrome.exe");
        if (fs.existsSync(exe2)) return exe2;
      }
    }
    return undefined;
  }

  const executablePath = findExecutable();
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: 1 });

  let overflowCount = 0;
  let maxKB = 0;

  try {
    for (let i = 0; i < targets.length; i++) {
      const p = targets[i];
      const html = buildMockupHtml(p);
      await page.setContent(html, { waitUntil: "load" });
      const errors = await page.evaluate(() => (window as any).__OVERFLOW_ERRORS || []);
      if (errors.length > 0) {
        overflowCount++;
        console.error(`OVERFLOW [${p.code}] (${p.packaging}, len=${p.composition.length}):`, JSON.stringify(errors));
      }

      const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: 1200, height: 1200 } });
      const { buf, quality } = await encodeUnderLimit(png);
      if (buf.length > MAX_BYTES) {
        throw new Error(`Image ${p.code} still exceeded 150 KB (${buf.length} bytes)`);
      }

      const outFile = path.join(OUT_DIR, `${p.code.toLowerCase()}.webp`);
      fs.writeFileSync(outFile, buf);
      if (copyTo) {
        fs.writeFileSync(path.join(copyTo, `${p.code.toLowerCase()}.webp`), buf);
      }

      const kb = buf.length / 1024;
      if (kb > maxKB) maxKB = kb;
      if (targets.length <= 20 || (i + 1) % 25 === 0 || i + 1 === targets.length) {
        console.log(`[${i + 1}/${targets.length}] ${p.code} (${p.packaging}) -> ${kb.toFixed(1)} KB (q=${quality}) overflow=${errors.length}`);
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`\nRendered ${targets.length} mock-up(s) | maxKB=${maxKB.toFixed(1)} | overflowCount=${overflowCount}`);
  if (overflowCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[RENDER_MOCKUPS_ERROR]", err);
  process.exit(1);
});
