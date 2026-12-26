import { z } from "zod";

export const adminUserSchema = z.object({
  id: z.string(),
  created_on: z.date(),
  lastLoginAt: z.date().nullable().optional(),
  role: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  email: z.string(),
  userStatus: z.string(),
  userLanguage: z.string(),
  hasPassword: z.boolean().optional(),
  whatsapp_number: z.string().nullable().optional(),
  department: z.string().nullable().optional(),
  designation: z.string().nullable().optional(),
  reports_to: z.string().nullable().optional(),
  active: z.boolean().optional(),
  whatsapp_consent: z.boolean().optional(),
  whatsapp_consent_at: z.date().nullable().optional(),
});

export type AdminUser = z.infer<typeof adminUserSchema>;
