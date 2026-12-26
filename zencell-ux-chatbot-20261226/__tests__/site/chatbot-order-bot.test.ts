import {
  CHAT_ORDER_STEPS,
  buildChatOrderSummary,
  mapChatOrderToEnquiryType,
  validateChatOrderDraft,
} from "@/lib/chat-order-bot";

describe("Chatbot Prompt B — Order / Enquiry Bot", () => {
  test("asks all 9 required questions one at a time in order", () => {
    expect(CHAT_ORDER_STEPS).toEqual([
      "orderType",
      "product",
      "quantity",
      "name",
      "firm",
      "phone",
      "city",
      "drugLicence",
      "consent",
    ]);
  });

  test("blocks submission without explicit consent, name, or valid phone", () => {
    const base = {
      orderType: "order" as const,
      product: "Paracetamol",
      quantity: "1000",
      name: "Ravi Kumar",
      firm: "ABC Pharma",
      phone: "+91 98765 43210",
      city: "Roorkee",
      drugLicence: "Yes, Wholesale Drug Licence ready",
      consent: false,
    };
    expect(validateChatOrderDraft(base).ok).toBe(false);
    expect(validateChatOrderDraft({ ...base, consent: true, name: "" }).ok).toBe(false);
    expect(validateChatOrderDraft({ ...base, consent: true, phone: "123" }).ok).toBe(false);
    expect(validateChatOrderDraft({ ...base, consent: true }).ok).toBe(true);
  });

  test("maps chat types onto existing CRM enum values without DB change", () => {
    expect(mapChatOrderToEnquiryType("order")).toBe("BRAND_OWNER");
    expect(mapChatOrderToEnquiryType("manufacturing")).toBe("BRAND_OWNER");
    expect(mapChatOrderToEnquiryType("franchise")).toBe("PCD_FRANCHISE");
    expect(mapChatOrderToEnquiryType("other")).toBe("PCD_FRANCHISE");
  });

  test("summary clearly states trade buyer rule & team confirmation", () => {
    const summary = buildChatOrderSummary({
      orderType: "order",
      product: "Cefixime Suspension",
      quantity: "2000 bottles",
      name: "Ravi",
      firm: "ABC Pharma",
      phone: "9876543210",
      city: "Haridwar",
      drugLicence: "Applied / In process",
      consent: true,
    });
    expect(summary).toContain("Order request");
    expect(summary).toContain("Cefixime Suspension");
    expect(summary).toContain("confirmed only by our team");
  });
});
