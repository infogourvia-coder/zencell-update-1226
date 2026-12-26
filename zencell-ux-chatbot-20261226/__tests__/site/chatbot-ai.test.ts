import fs from "node:fs";
import path from "node:path";
import {
  buildGeminiSystemPrompt,
  buildMedicalRefusal,
  detectMedicalAdviceQuestion,
  maskPersonalInfo,
  selectRelevantProducts,
} from "@/lib/chat-ai";

describe("Chatbot Prompt C — AI Q&A safety & masking", () => {
  test("masks phone numbers and email addresses before sending to Gemini", () => {
    const masked = maskPersonalInfo(
      "Call me at +91 98765 43210 or 9876543210 or email ravi@example.com for Paracetamol 500 mg"
    );
    expect(masked).not.toContain("98765");
    expect(masked).not.toContain("ravi@example.com");
    expect(masked).toContain("[phone removed]");
    expect(masked).toContain("[email removed]");
    expect(masked).toContain("Paracetamol 500 mg");
  });

  test("refuses dosage, medical, and cure advice in English, Hindi, and Hinglish", () => {
    expect(detectMedicalAdviceQuestion("Dose kitni lun?")).toBe(true);
    expect(detectMedicalAdviceQuestion("How many tablets should I take for fever?")).toBe(true);
    expect(detectMedicalAdviceQuestion("Can this cure diabetes?")).toBe(true);
    expect(detectMedicalAdviceQuestion("खुराक क्या है?")).toBe(true);

    // Legitimate B2B product queries must NOT be blocked
    expect(detectMedicalAdviceQuestion("Paracetamol tablet hai?")).toBe(false);
    expect(detectMedicalAdviceQuestion("Do you manufacture ketoconazole soap?")).toBe(false);

    expect(buildMedicalRefusal("Dose kitni lun?")).toMatch(/medical advice/i);
    expect(buildMedicalRefusal("खुराक क्या है?")).toContain("चिकित्सकीय सलाह");
  });

  test("grounds prompt strictly in published products and WHO applied rule", () => {
    const products = [
      { name: "Paracetamol Tablets", composition: "Paracetamol IP 500 mg", dosage_form: "Tablet" },
      { name: "Ketoconazole Soap", composition: "Ketoconazole 2%", dosage_form: "Soap" },
    ];
    const picked = selectRelevantProducts(products, "Paracetamol tablet hai?", 5);
    expect(picked[0].name).toBe("Paracetamol Tablets");

    const prompt = buildGeminiSystemPrompt({
      brandName: "Zencell Healthcare",
      products: picked,
      certificates: [{ title: "WHO-GMP", status: "applied" }],
      pageTitles: ["Products", "Quality & Compliance"],
    });
    expect(prompt).toContain("Paracetamol Tablets");
    expect(prompt).toContain("Applied (NOT yet granted)");
    expect(prompt).toMatch(/NEVER invent prices/i);
  });

  test("API route keeps GEMINI_API_KEY server-side via header, rate-limits, and masks PII", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app/api/public/chat/route.ts"),
      "utf8"
    );
    expect(src).toContain("x-goog-api-key");
    expect(src).toContain("rateLimitOrThrow");
    expect(src).toContain("maskPersonalInfo");
    expect(src).toContain("PUBLIC_PRODUCT_LIST_SELECT");
    expect(src).not.toContain("NEXT_PUBLIC_GEMINI");
    expect(src).not.toContain("remarks");
    expect(src).not.toContain("draftReason");
  });
});
