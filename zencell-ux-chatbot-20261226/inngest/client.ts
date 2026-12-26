import { Inngest } from "inngest";

export const inngest = new Inngest({
  id: process.env.INNGEST_ID || "zencell",
  name: process.env.INNGEST_APP_NAME || "Zencell CRM",
  eventKey: process.env.INNGEST_EVENT_KEY,
  signingKey: process.env.INNGEST_SIGNING_KEY,
});
