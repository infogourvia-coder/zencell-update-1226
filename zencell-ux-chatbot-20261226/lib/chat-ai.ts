export type GroundedProduct = {
  code?: string | null;
  name: string;
  composition?: string | null;
  strength?: string | null;
  dosage_form?: string | null;
  category_slug?: string | null;
  veterinary?: boolean;
  exportOnly?: boolean;
};

export type GroundedCertificate = {
  title: string;
  number?: string;
  issuer?: string;
  validity?: string;
  status: "certified" | "applied";
};

/**
 * Masks email addresses and phone numbers before sending any user text to an AI provider.
 */
export function maskPersonalInfo(input: string): string {
  return input
    // Emails
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[email removed]")
    // Phone numbers (8+ digits allowing +, spaces, hyphens, parentheses)
    .replace(/(?:\+?\d[\d\s\-()]{6,}\d)/g, (match) => {
      const digitCount = match.replace(/\D/g, "").length;
      return digitCount >= 8 ? "[phone removed]" : match;
    });
}

const MEDICAL_PATTERNS = [
  /\bdos(e|age)\b/i,
  /\bkitn[iea]\s*(baar|baari|tablet|goli|ml|mg|din|bar|lun|lu|len[ia])/i,
  /\b(dawai|dawa)\s*(batao|bata|lun|len[ia]|kaun|konsi)/i,
  /\b(which|what)\s+(medicine|tablet|syrup|capsule|drug)\s+(should|for|to)\b/i,
  /\b(should\s+i\s+take|how\s+many\s+(tablets?|capsules?|pills?|ml|drops?)\b)/i,
  /\b(cure|treat|treatment|diagnos|prescri|symptom|side\s*effect|overdose|pregnan|breastfeed)/i,
  /\b(bukhar|khansi|jukam|dard|infection|diabetes|bp)\b.*\b(ke liye|tablet|goli|dawa|medicine|cure|dose)/i,
  /(खुराक|कितनी\s*गोली|कौन\s*सी\s*दवा|इलाज|बीमारी\s*के\s*लिए)/i,
];

/**
 * Deterministic safety guard for medical, dosage, prescription, or treatment questions.
 * Refuses immediately without calling the AI provider.
 */
export function detectMedicalAdviceQuestion(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  return MEDICAL_PATTERNS.some((re) => re.test(cleaned));
}

export function buildMedicalRefusal(userText: string): string {
  if (/[\u0900-\u097F]/.test(userText)) {
    return "मैं दवा की खुराक, इलाज या चिकित्सकीय सलाह नहीं दे सकता। यह प्लेटफ़ॉर्म केवल व्यापारिक (B2B) पूछताछ के लिए है। कृपया किसी योग्य डॉक्टर या फार्मासिस्ट से सलाह लें। व्यावसायिक जानकारी के लिए 'Team se baat karein' या WhatsApp चुनें।";
  }
  if (/\b(kitni|kitna|lun|dawai|dawa|goli|bukhar|khansi|dard|batao|hai|kya)\b/i.test(userText)) {
    return "Main dose, ilaj ya medical advice nahi de sakta. Yeh website sirf trade buyers (B2B) ke liye hai — kripya doctor ya pharmacist se salah lein. Business enquiry ya product list ke liye 'Talk to our team' ya WhatsApp ka use karein.";
  }
  return "I cannot provide medical, dosage, or treatment advice. ZenCell Healthcare's website is for trade buyers (B2B) only — please consult a qualified doctor or pharmacist. For business or product catalogue enquiries, please choose 'Talk to our team' or WhatsApp.";
}

/**
 * Selects the most relevant published products for grounding the AI prompt.
 * Never includes internal remarks, drafts, or pricing.
 */
export function selectRelevantProducts(
  products: GroundedProduct[],
  question: string,
  max = 18
): GroundedProduct[] {
  if (products.length === 0) return [];
  const tokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  if (tokens.length === 0) return products.slice(0, max);

  const scored = products
    .map((p) => {
      const hay = `${p.name} ${p.composition || ""} ${p.dosage_form || ""} ${p.category_slug || ""} ${p.code || ""}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (hay.includes(t)) score += hay.startsWith(t) ? 3 : 2;
      }
      return { p, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return (scored.length > 0 ? scored.map((s) => s.p) : products).slice(0, max);
}

export function buildGeminiSystemPrompt(context: {
  brandName: string;
  products: GroundedProduct[];
  certificates: GroundedCertificate[];
  pageTitles: string[];
  confirmedAddress?: string | null;
  confirmedLicences?: string | null;
}): string {
  const productLines = context.products.length
    ? context.products
        .map((p) => {
          const flags = [p.veterinary ? "Veterinary" : "", p.exportOnly ? "Export only" : ""]
            .filter(Boolean)
            .join(", ");
          return `- ${p.name}${p.code ? ` (${p.code})` : ""} | Form: ${p.dosage_form || "N/A"} | Strength: ${p.strength || "N/A"} | Composition: ${p.composition || "N/A"}${flags ? ` | ${flags}` : ""}`;
        })
        .join("\n")
    : "No published product records were loaded for this query.";

  const certLines = context.certificates.length
    ? context.certificates
        .map(
          (c) =>
            `- ${c.title} | Status: ${c.status === "applied" ? "Applied (NOT yet granted)" : "Published"}${c.number ? ` | No.: ${c.number}` : ""}${c.validity ? ` | Validity: ${c.validity}` : ""}`
        )
        .join("\n")
    : "No published certificates are currently listed.";

  return [
    `You are the AI information assistant for ${context.brandName} (trade buyers / B2B only — no sales to patients).`,
    "STRICT RULES:",
    "1. Reply in the SAME language the visitor used: Hindi (Devanagari), Hinglish, or English. Keep replies short (2–5 sentences).",
    "2. Answer ONLY using the published facts provided below. If the answer is not explicitly in the facts, say you are unsure and invite the user to click 'Talk to our team' or WhatsApp.",
    "3. NEVER invent prices, stock availability, territory availability, delivery times, or certificates.",
    "4. NEVER give medical, dosage, treatment, or cure advice. Refuse politely and advise consulting a doctor/pharmacist.",
    "5. WHO certification is strictly 'Applied for' only (never say WHO certified).",
    "6. Never ask for or store phone numbers, emails, or personal details.",
    context.confirmedAddress ? `Confirmed plant address: ${context.confirmedAddress}` : "",
    context.confirmedLicences ? `Confirmed drug licences: ${context.confirmedLicences}` : "",
    `Published pages: ${context.pageTitles.join(", ") || "Home, Products, Approvals, Quality & Compliance, Contact"}`,
    "Published certificates:",
    certLines,
    "Relevant published products:",
    productLines,
  ]
    .filter(Boolean)
    .join("\n");
}
