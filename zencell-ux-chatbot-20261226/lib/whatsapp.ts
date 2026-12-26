export const WA_EVENTS = [
  "new_task",
  "reminder",
  "delay",
  "qc_hold",
  "ready_to_dispatch",
  "task_approved",
  "task_rejected",
  "task_on_hold",
  "approval_required",
] as const;

export type WaEvent = (typeof WA_EVENTS)[number];

export const WA_LOCALES = ["en", "hi", "hinglish"] as const;
export type WaLocale = (typeof WA_LOCALES)[number];

export const WA_EVENT_LABELS: Record<WaEvent, string> = {
  new_task: "New Task Assigned",
  reminder: "Task Reminder",
  delay: "Delay / Overdue Alert",
  qc_hold: "QC Hold Alert",
  ready_to_dispatch: "Ready to Dispatch",
  task_approved: "Task Approved",
  task_rejected: "Task Rejected / Rework",
  task_on_hold: "Task On Hold",
  approval_required: "Approval Required",
};

export type WaTemplateVars = {
  name?: string | null;
  task_code?: string | null;
  order_no?: string | null;
  product?: string | null;
  batch?: string | null;
  department?: string | null;
  task_title?: string | null;
  instructions?: string | null;
  qty?: string | number | null;
  stage?: string | null;
  due?: string | null;
  status?: string | null;
  reason?: string | null;
  action_required?: string | null;
  link?: string | null;
};

export const DEFAULT_WA_TEMPLATES: Record<WaEvent, Record<WaLocale, string>> = {
  new_task: {
    en: [
      "ZENCELL HEALTHCARE",
      "NEW WORK ASSIGNED",
      "",
      "Hello {name},",
      "",
      "You have been assigned a new manufacturing task.",
      "",
      "Task ID: {task_code}",
      "Order No: {order_no}",
      "Product: {product}",
      "Batch: {batch}",
      "Department: {department}",
      "",
      "YOUR TASK:",
      "{task_title}",
      "",
      "WORK DETAILS:",
      "{instructions}",
      "",
      "Quantity: {qty}",
      "Due Date: {due}",
      "Status: {status}",
      "",
      "ACTION REQUIRED:",
      "Open your secure Zencell task link and press ACCEPT TASK.",
      "{link}",
      "",
      "Zencell Healthcare",
      "Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "नया कार्य सौंपा गया",
      "",
      "नमस्ते {name} जी,",
      "",
      "आपको एक नया निर्माण कार्य (Task) सौंपा गया है।",
      "",
      "टास्क ID: {task_code}",
      "ऑर्डर नंबर: {order_no}",
      "उत्पाद: {product}",
      "बैच: {batch}",
      "विभाग: {department}",
      "",
      "आपका कार्य:",
      "{task_title}",
      "",
      "कार्य विवरण:",
      "{instructions}",
      "",
      "मात्रा: {qty}",
      "समय सीमा: {due}",
      "स्थिति: {status}",
      "",
      "आवश्यक कार्रवाई:",
      "नीचे दिया गया सुरक्षित लिंक खोलें और ACCEPT TASK दबाएं।",
      "{link}",
      "",
      "Zencell Healthcare",
      "Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "NEW WORK ASSIGNED",
      "",
      "Hello {name} Ji,",
      "",
      "Aapko ek naya task assign kiya gaya hai.",
      "",
      "Task ID: {task_code}",
      "Order No: {order_no}",
      "Product: {product}",
      "Batch: {batch}",
      "Department: {department}",
      "",
      "YOUR TASK:",
      "{task_title}",
      "",
      "WORK DETAILS:",
      "{instructions}",
      "",
      "Quantity: {qty}",
      "Due Date: {due}",
      "Status: {status}",
      "",
      "ACTION REQUIRED:",
      "CRM task link open karein aur ACCEPT karein.",
      "{link}",
      "",
      "Zencell Healthcare",
      "Manufacturing Operations System",
    ].join("\n"),
  },
  reminder: {
    en: [
      "ZENCELL HEALTHCARE",
      "TASK REMINDER",
      "",
      "Hello {name},",
      "Reminder for Task {task_code} — {task_title}",
      "Order No: {order_no} | Product: {product} | Batch: {batch}",
      "Department: {department} | Qty: {qty}",
      "Due Date: {due}",
      "Status: {status}",
      "",
      "ACTION REQUIRED:",
      "Please update progress or mark completed here:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "कार्य अनुस्मारक",
      "",
      "नमस्ते {name} जी,",
      "टास्क {task_code} ({task_title}) की याद दिलाना।",
      "ऑर्डर: {order_no} | उत्पाद: {product} | बैच: {batch}",
      "विभाग: {department} | मात्रा: {qty}",
      "समय सीमा: {due} | स्थिति: {status}",
      "",
      "कृपया स्थिति अपडेट करें:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "TASK REMINDER",
      "",
      "Hello {name} Ji,",
      "Task {task_code} ({task_title}) pending hai.",
      "Order No: {order_no} | Product: {product} | Batch: {batch}",
      "Department: {department} | Qty: {qty}",
      "Due Date: {due} | Status: {status}",
      "",
      "ACTION REQUIRED:",
      "Task link open karke progress update karein:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
  },
  delay: {
    en: [
      "ZENCELL HEALTHCARE",
      "URGENT: DELAYED TASK ALERT",
      "",
      "Hello {name},",
      "Task {task_code} ({stage}) is overdue past {due}.",
      "Order No: {order_no} | Product: {product} | Batch: {batch}",
      "Department: {department} | Status: {status}",
      "",
      "Please inspect and update immediately:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "तुरंत ध्यान दें: विलंबित कार्य",
      "",
      "नमस्ते {name} जी,",
      "टास्क {task_code} ({stage}) समय सीमा {due} से विलंबित है।",
      "ऑर्डर: {order_no} | उत्पाद: {product} | बैच: {batch}",
      "विभाग: {department} | स्थिति: {status}",
      "",
      "कृपया तुरंत जांचें और अपडेट करें:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "URGENT: TASK DELAYED HAI",
      "",
      "Hello {name} Ji,",
      "Task {task_code} ({stage}) due date {due} se overdue ho chuka hai.",
      "Order No: {order_no} | Product: {product} | Batch: {batch}",
      "Department: {department} | Status: {status}",
      "",
      "Kripya turant check karke CRM mein update karein:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
  },
  qc_hold: {
    en: [
      "ZENCELL HEALTHCARE",
      "QC HOLD ALERT — DISPATCH BLOCKED",
      "",
      "Hello {name},",
      "Order {order_no} ({product}, Batch: {batch}) has been placed ON HOLD.",
      "Task ID: {task_code} | Stage: {stage}",
      "Reason: {reason}",
      "",
      "Dependent stages and dispatch are BLOCKED until authorized QA release.",
      "View details: {link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "QC होल्ड सूचना — डिस्पैच रुका है",
      "",
      "नमस्ते {name} जी,",
      "ऑर्डर {order_no} ({product}, बैच: {batch}) ON HOLD कर दिया गया है।",
      "टास्क ID: {task_code} | चरण: {stage}",
      "कारण: {reason}",
      "",
      "QA रिलीज़ तक आगे के सभी कार्य और डिस्पैच बंद हैं।",
      "विवरण देखें: {link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "QC HOLD ALERT — DISPATCH BLOCKED",
      "",
      "Hello {name} Ji,",
      "Order {order_no} ({product}, Batch: {batch}) ON HOLD kar diya gaya hai.",
      "Task ID: {task_code} | Stage: {stage}",
      "Reason: {reason}",
      "",
      "Authorized QA release tak dependent tasks aur dispatch blocked rahenge.",
      "Details dekhein: {link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
  },
  ready_to_dispatch: {
    en: [
      "ZENCELL HEALTHCARE",
      "READY TO DISPATCH (QA RELEASED)",
      "",
      "Hello {name},",
      "Order {order_no} ({product}, Batch: {batch}, Qty: {qty}) is QA RELEASED.",
      "Task ID: {task_code}",
      "Due Date: {due}",
      "",
      "ACTION REQUIRED:",
      "Verify invoice/LR/COA and record dispatch in CRM:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "डिस्पैच के लिए तैयार (QA रिलीज़)",
      "",
      "नमस्ते {name} जी,",
      "ऑर्डर {order_no} ({product}, बैच: {batch}, मात्रा: {qty}) QA द्वारा रिलीज़ है।",
      "टास्क ID: {task_code} | समय सीमा: {due}",
      "",
      "इनवॉइस/LR/COA जांचें और CRM में डिस्पैच दर्ज करें:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "READY TO DISPATCH (QA RELEASED)",
      "",
      "Hello {name} Ji,",
      "Order {order_no} ({product}, Batch: {batch}, Qty: {qty}) QA RELEASED hai.",
      "Task ID: {task_code} | Due Date: {due}",
      "",
      "Invoice/LR/COA verify karke CRM mein dispatch record karein:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
  },
  task_approved: {
    en: [
      "ZENCELL HEALTHCARE",
      "TASK APPROVED",
      "",
      "Hello {name},",
      "Your task {task_code} ({task_title}) for Order {order_no} has been APPROVED.",
      "Product: {product} | Batch: {batch}",
      "Remarks: {reason}",
      "",
      "Next workflow step has been triggered automatically.",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "कार्य स्वीकृत",
      "",
      "नमस्ते {name} जी,",
      "आपका टास्क {task_code} ({task_title}) ऑर्डर {order_no} स्वीकृत हो गया है।",
      "उत्पाद: {product} | बैच: {batch}",
      "टिप्पणी: {reason}",
      "",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "TASK APPROVED",
      "",
      "Hello {name} Ji,",
      "Aapka task {task_code} ({task_title}) Order {order_no} APPROVED ho gaya hai.",
      "Product: {product} | Batch: {batch}",
      "Remarks: {reason}",
      "",
      "Next eligible workflow task automatically start ho gaya hai.",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
  },
  task_rejected: {
    en: [
      "ZENCELL HEALTHCARE",
      "REWORK REQUIRED — TASK REJECTED",
      "",
      "Hello {name},",
      "Task {task_code} ({task_title}) for Order {order_no} was REJECTED and requires rework.",
      "Product: {product} | Batch: {batch}",
      "Reason: {reason}",
      "",
      "ACTION REQUIRED:",
      "Open the rework task link, correct the issue, and resubmit:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "पुनः कार्य आवश्यक — टास्क अस्वीकृत",
      "",
      "नमस्ते {name} जी,",
      "ऑर्डर {order_no} का टास्क {task_code} ({task_title}) अस्वीकृत किया गया है।",
      "उत्पाद: {product} | बैच: {batch}",
      "कारण: {reason}",
      "",
      "कृपया लिंक खोलकर सुधारें और दोबारा जमा करें:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "REWORK REQUIRED — TASK REJECTED",
      "",
      "Hello {name} Ji,",
      "Order {order_no} ka task {task_code} ({task_title}) REJECT ho gaya hai.",
      "Product: {product} | Batch: {batch}",
      "Rejection Reason: {reason}",
      "",
      "ACTION REQUIRED:",
      "Link open karein, rework complete karein aur dobara submit karein:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
  },
  task_on_hold: {
    en: [
      "ZENCELL HEALTHCARE",
      "TASK PUT ON HOLD",
      "",
      "Hello {name},",
      "Task {task_code} ({task_title}) for Order {order_no} is ON HOLD.",
      "Product: {product} | Batch: {batch} | Department: {department}",
      "Hold Reason: {reason}",
      "",
      "Dependent tasks remain BLOCKED until authorized release.",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "कार्य होल्ड पर रखा गया",
      "",
      "नमस्ते {name} जी,",
      "ऑर्डर {order_no} का टास्क {task_code} ({task_title}) ON HOLD पर है।",
      "उत्पाद: {product} | बैच: {batch} | विभाग: {department}",
      "कारण: {reason}",
      "",
      "अधिकृत रिलीज़ तक आगे के कार्य रुके रहेंगे।",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "TASK ON HOLD",
      "",
      "Hello {name} Ji,",
      "Order {order_no} ka task {task_code} ({task_title}) ON HOLD kar diya gaya hai.",
      "Product: {product} | Batch: {batch} | Department: {department}",
      "Hold Reason: {reason}",
      "",
      "Authorized release tak dependent tasks BLOCKED rahenge.",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
  },
  approval_required: {
    en: [
      "ZENCELL HEALTHCARE",
      "APPROVAL REQUIRED",
      "",
      "Hello {name},",
      "Task {task_code} ({task_title}) has been marked COMPLETED and awaits your approval.",
      "Order No: {order_no} | Product: {product} | Batch: {batch}",
      "Department: {department} | Qty: {qty}",
      "",
      "ACTION REQUIRED:",
      "Review work & notes in CRM and choose APPROVED, REJECTED, or ON HOLD:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hi: [
      "ZENCELL HEALTHCARE",
      "स्वीकृति आवश्यक",
      "",
      "नमस्ते {name} जी,",
      "टास्क {task_code} ({task_title}) पूर्ण कर दिया गया है और आपकी स्वीकृति की प्रतीक्षा में है।",
      "ऑर्डर: {order_no} | उत्पाद: {product} | बैच: {batch}",
      "विभाग: {department} | मात्रा: {qty}",
      "",
      "CRM में जांचें और APPROVED, REJECTED या ON HOLD चुनें:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
    hinglish: [
      "ZENCELL HEALTHCARE",
      "APPROVAL REQUIRED",
      "",
      "Hello {name} Ji,",
      "Task {task_code} ({task_title}) COMPLETED mark ho gaya hai aur aapke approval ka wait kar raha hai.",
      "Order No: {order_no} | Product: {product} | Batch: {batch}",
      "Department: {department} | Qty: {qty}",
      "",
      "ACTION REQUIRED:",
      "CRM mein review karke APPROVED, REJECTED ya ON HOLD select karein:",
      "{link}",
      "",
      "Zencell Healthcare — Manufacturing Operations System",
    ].join("\n"),
  },
};

export type WhatsAppTemplateParams = {
  phone?: string | null;
  name?: string | null;
  refId?: string | null;
  message?: string | null;
};

/**
 * Strips non-digits and assumes India (+91) for 10-digit numbers.
 */
export function normalizePhoneForWaMe(phone?: string | null): string | null {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}

/**
 * Renders a WhatsApp message template using shop-floor-safe variables ONLY.
 * Never injects prices, rates, or customer contact details.
 * Preserves line breaks cleanly so WhatsApp messages remain readable on mobile.
 */
export function renderWhatsAppTemplate(template: string, vars: WaTemplateVars): string {
  const map: Record<string, string> = {
    name: String(vars.name ?? "Team").trim() || "Team",
    task_code: String(vars.task_code ?? "-").trim() || "-",
    order_no: String(vars.order_no ?? "-").trim() || "-",
    product: String(vars.product ?? "-").trim() || "-",
    batch: String(vars.batch ?? "-").trim() || "-",
    department: String(vars.department ?? "-").trim() || "-",
    task_title: String(vars.task_title ?? vars.stage ?? "-").trim() || "-",
    instructions: String(vars.instructions ?? "Complete the assigned stage and update status in CRM.").trim(),
    qty: vars.qty != null && String(vars.qty).trim() !== "" ? String(vars.qty).trim() : "-",
    stage: String(vars.stage ?? "-").trim() || "-",
    due: String(vars.due ?? "-").trim() || "-",
    status: String(vars.status ?? "ASSIGNED").trim() || "ASSIGNED",
    reason: String(vars.reason ?? "-").trim() || "-",
    action_required: String(vars.action_required ?? "Open task link and update status.").trim(),
    link: String(vars.link ?? "").trim(),
  };

  return template
    .replace(
      /\{(name|task_code|order_no|product|batch|department|task_title|instructions|qty|stage|due|status|reason|action_required|link)\}/g,
      (_, k) => map[k] ?? ""
    )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Builds a click-to-send wa.me link.
 * IMPORTANT: Creating a wa.me link NEVER marks a message as SENT/DELIVERED.
 */
export function buildWaMeUrl(phone: string | null | undefined, message: string): string | null {
  const normalized = normalizePhoneForWaMe(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Checks whether Meta WhatsApp Cloud API credentials are configured.
 */
export function isWhatsAppCloudApiConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_CLOUD_API_TOKEN &&
      process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID
  );
}

/**
 * Optional authenticated WhatsApp Cloud API sender.
 * Only sends when credentials are explicitly configured; returns provider confirmation id.
 * Never fakes SENT status when not configured.
 */
export async function sendWhatsAppCloudApiMessage(params: {
  toPhone: string;
  body: string;
}): Promise<
  | { sent: true; providerMessageId: string; status: string }
  | { sent: false; error: string; configured: boolean }
> {
  const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
  const phoneId = process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID;
  const version = process.env.WHATSAPP_CLOUD_API_VERSION || "v21.0";

  if (!token || !phoneId) {
    return {
      sent: false,
      configured: false,
      error: "WhatsApp Cloud API is not configured. Use Click-to-Send queue (wa.me).",
    };
  }

  const to = normalizePhoneForWaMe(params.toPhone);
  if (!to) {
    return { sent: false, configured: true, error: "Invalid recipient phone number." };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: params.body, preview_url: false },
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        sent: false,
        configured: true,
        error: data?.error?.message || `WhatsApp Cloud API HTTP ${res.status}`,
      };
    }

    const msgId = data?.messages?.[0]?.id;
    if (!msgId) {
      return {
        sent: false,
        configured: true,
        error: "WhatsApp Cloud API did not return a message ID.",
      };
    }

    return { sent: true, providerMessageId: String(msgId), status: "SENT" };
  } catch (err: any) {
    return {
      sent: false,
      configured: true,
      error: err?.message || "Network error calling WhatsApp Cloud API.",
    };
  }
}

/**
 * Kept for backwards compatibility with enquiry fallback links (wa.me only).
 */
export function getWhatsAppFallbackLink(params: WhatsAppTemplateParams): string | null {
  const textParts = [
    params.name ? `Hi ${params.name},` : "Hi,",
    params.refId ? `regarding your Zencell enquiry (${params.refId}).` : "regarding your Zencell enquiry.",
    params.message ? params.message : "",
  ].filter(Boolean);
  return buildWaMeUrl(params.phone, textParts.join(" "));
}
