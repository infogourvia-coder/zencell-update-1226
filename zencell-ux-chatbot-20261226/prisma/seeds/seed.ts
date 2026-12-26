import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";

import { seedCurrencies } from "./currencies";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}


// Supabase (and most managed Postgres) use a TLS cert chain that Node does not trust by default.
// node-pg treats sslmode=require as verify-full, which fails with "self-signed certificate in certificate chain".
// So: strip sslmode from the URL and pass an explicit ssl option (encrypted, no CA verification).
function buildPgConfig(raw: string) {
  const isLocal = /@(localhost|127\.0\.0\.1)(:|\/)/.test(raw);
  if (isLocal) return { connectionString: raw };
  try {
    const u = new URL(raw);
    u.searchParams.delete("sslmode");
    return { connectionString: u.toString(), ssl: { rejectUnauthorized: false } };
  } catch {
    return { connectionString: raw, ssl: { rejectUnauthorized: false } };
  }
}

const pool = new Pool(buildPgConfig(connectionString));
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

type NamedLookup = { name: string; [key: string]: unknown };

async function upsertByName(
  model: {
    findFirst: (args: { where: { name: string } }) => Promise<{ id: string } | null>;
    create: (args: { data: NamedLookup }) => Promise<unknown>;
    update: (args: { where: { id: string }; data: NamedLookup }) => Promise<unknown>;
  },
  data: NamedLookup
) {
  const existing = await model.findFirst({ where: { name: data.name } });
  if (existing) {
    await model.update({ where: { id: existing.id }, data });
    return;
  }
  await model.create({ data });
}

async function seedCrmLookups() {
  console.log("Seeding CRM lookups...");

  const leadSources = ["Web", "Referral", "Event", "Cold Call", "Email Campaign", "Other"];
  for (const name of leadSources) {
    await prisma.crm_Lead_Sources.upsert({ where: { name }, update: {}, create: { name } });
  }

  const leadStatuses = ["New", "Contacted", "Qualified", "Lost"];
  for (const name of leadStatuses) {
    await prisma.crm_Lead_Statuses.upsert({ where: { name }, update: {}, create: { name } });
  }

  const leadTypes = ["B2B", "B2C", "Partner"];
  for (const name of leadTypes) {
    await prisma.crm_Lead_Types.upsert({ where: { name }, update: {}, create: { name } });
  }

  const contactTypes = ["Customer", "Vendor", "Partner", "Other"];
  for (const name of contactTypes) {
    await prisma.crm_Contact_Types.upsert({ where: { name }, update: {}, create: { name } });
  }

  const industries = [
    "Pharma manufacturing",
    "Pharmacy chain",
    "Hospital / clinic",
    "Pharma distribution",
    "Testing laboratory",
    "Other",
  ];
  for (const name of industries) {
    await upsertByName(prisma.crm_Industry_Type, { name });
  }

  const opportunityTypes = ["New deal", "Upsale", "Renewal"];
  for (let i = 0; i < opportunityTypes.length; i++) {
    await upsertByName(prisma.crm_Opportunities_Type, { name: opportunityTypes[i], order: i });
  }

  const salesStages = [
    { name: "New", probability: 10, order: 0 },
    { name: "Need analysis", probability: 25, order: 1 },
    { name: "Offer sent", probability: 40, order: 2 },
    { name: "Contract negotiation", probability: 60, order: 3 },
    { name: "Offer accepted", probability: 75, order: 4 },
    { name: "Contract draft", probability: 85, order: 5 },
    { name: "Signing", probability: 95, order: 6 },
    { name: "Realization of the project", probability: 100, order: 7 },
    { name: "Closed won", probability: 100, order: 8 },
    { name: "Closed lost", probability: 0, order: 9 },
  ];
  for (const stage of salesStages) {
    await upsertByName(prisma.crm_Opportunities_Sales_Stages, stage);
  }

  console.log("CRM lookups seeded.");
}

async function seedAdminUser() {
  const adminEmail = (process.env.ADMIN_EMAIL || process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
  if (!adminEmail) {
    console.log("ADMIN_EMAIL not set; skipping admin user seed.");
    console.log("Set ADMIN_EMAIL (or SEED_ADMIN_EMAIL) to upsert an admin user.");
    return;
  }

  const adminPassword = process.env.ADMIN_PASSWORD || "";
  if (adminPassword && adminPassword.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters");
  }

  const adminUser = await prisma.users.upsert({
    where: { email: adminEmail },
    update: { role: "admin", userStatus: "ACTIVE" },
    create: {
      email: adminEmail,
      name: "Admin",
      role: "admin",
      userStatus: "ACTIVE",
    },
  });

  console.log(`Admin user upserted: ${adminEmail}`);

  if (!adminPassword) return;
  const password = await hashPassword(adminPassword);
  const account = await prisma.account.findFirst({
    where: { userId: adminUser.id, providerId: "credential" },
  });
  if (account) {
    await prisma.account.update({ where: { id: account.id }, data: { password } });
  } else {
    await prisma.account.create({
      data: { userId: adminUser.id, accountId: adminUser.id, providerId: "credential", password },
    });
  }
  console.log("Admin password set.");
}

async function main() {
  console.log("-------- Seed DB started --------");

  await seedCurrencies(prisma);
  await seedCrmLookups();
  await seedAdminUser();

  console.log("-------- Seed DB completed --------");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
