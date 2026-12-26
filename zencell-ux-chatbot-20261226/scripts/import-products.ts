import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  CATALOGUE_CATEGORIES,
  planProductImport,
  type ExistingProductRecord,
} from "../lib/catalogue";

function parseArgs(argv: string[]) {
  const dryRun = argv.includes("--dry-run");
  const fileIdx = argv.indexOf("--file");
  const filePath = fileIdx >= 0 && argv[fileIdx + 1] ? argv[fileIdx + 1] : "data/products.json";
  const userIdx = argv.indexOf("--user-id");
  const userId = userIdx >= 0 && argv[userIdx + 1] ? argv[userIdx + 1] : process.env.IMPORT_USER_ID || null;
  return { dryRun, filePath: path.resolve(process.cwd(), filePath), userId };
}

function loadRawProducts(filePath: string): unknown[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Catalogue data file not found: ${filePath}`);
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error(`Expected JSON array in ${filePath}`);
  }
  return parsed;
}

function printSummary(label: string, plan: ReturnType<typeof planProductImport>) {
  console.log(`\n=== ${label} ===`);
  console.log(`Total rows in file : ${plan.total}`);
  console.log(`Status breakdown   : ${plan.published} published, ${plan.draft} draft`);
  console.log(`Planned operations : ${plan.created} created, ${plan.updated} updated, ${plan.skipped} skipped`);
  console.log("\nCategory breakdown:");
  for (const cat of CATALOGUE_CATEGORIES) {
    const count = plan.byCategory[cat.slug] || 0;
    console.log(`  ${cat.name.padEnd(24)} ${count}`);
  }
  console.log("");
}

async function main() {
  const { dryRun, filePath, userId: explicitUserId } = parseArgs(process.argv.slice(2));
  const rawItems = loadRawProducts(filePath);

  // Pure dry-run works even without DATABASE_URL so CI/reviewers can inspect counts & validation anytime.
  if (dryRun && !process.env.DATABASE_URL) {
    const plan = planProductImport(rawItems, []);
    printSummary("DRY RUN (no DATABASE_URL connected)", plan);
    console.log("Dry-run validation passed. Connect DATABASE_URL to compare against existing rows.");
    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to run import-products without --dry-run.");
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const existingRows = (await prisma.crm_Products.findMany({
      select: {
        id: true,
        code: true,
        sku: true,
        slug: true,
        name: true,
        generic_name: true,
        strength: true,
        composition: true,
        normalizedComposition: true,
        dosage_form: true,
        category_slug: true,
        packaging: true,
        veterinary: true,
        exportOnly: true,
        manufacturer: true,
        licenceRef: true,
        approvalDate: true,
        status: true,
        show_on_website: true,
        draftReason: true,
        duplicateOf: true,
        featuredRank: true,
        image: true,
        brand_name: true,
        pack_size: true,
        seoTitle: true,
        seoDescription: true,
        remarks: true,
        manuallyEditedFields: true,
        deletedAt: true,
      },
    })) as ExistingProductRecord[];

    const plan = planProductImport(rawItems, existingRows);
    printSummary(dryRun ? "DRY RUN (compared against DB)" : "IMPORT PLAN", plan);

    if (dryRun) {
      const sampleUpdates = plan.operations.filter((o) => o.action === "update").slice(0, 10);
      if (sampleUpdates.length > 0) {
        console.log("Sample updates:");
        for (const u of sampleUpdates) {
          if (u.action === "update") {
            console.log(`  ${u.code} (matched by ${u.matchedBy}): ${u.changedFields.join(", ")}`);
          }
        }
      }
      console.log("Dry-run complete — no database changes written.");
      return;
    }

    // Resolve actor user for createdBy
    let actorId = explicitUserId;
    if (!actorId) {
      const adminUser = await prisma.users.findFirst({
        where: { role: "admin" },
        orderBy: { created_on: "asc" },
        select: { id: true },
      });
      const anyUser =
        adminUser ??
        (await prisma.users.findFirst({
          orderBy: { created_on: "asc" },
          select: { id: true },
        }));
      if (!anyUser) {
        throw new Error("No user found in Users table to assign as createdBy. Pass --user-id <uuid>.");
      }
      actorId = anyUser.id;
    }

    // Resolve currency (prefer INR)
    const currency =
      (await prisma.currency.findUnique({ where: { code: "INR" }, select: { code: true } })) ??
      (await prisma.currency.findFirst({ select: { code: true } }));
    if (!currency) {
      throw new Error("No currency found in Currency table. Seed currencies first.");
    }

    // Ensure the 7 canonical categories exist and map slug -> categoryId
    const categoryIdBySlug = new Map<string, string>();
    for (const cat of CATALOGUE_CATEGORIES) {
      const found = await prisma.crm_ProductCategories.findFirst({
        where: { name: { equals: cat.name, mode: "insensitive" } },
        select: { id: true },
      });
      if (found) {
        categoryIdBySlug.set(cat.slug, found.id);
      } else {
        const createdCat = await prisma.crm_ProductCategories.create({
          data: {
            name: cat.name,
            order: cat.order,
            isActive: true,
            createdBy: actorId,
          },
          select: { id: true },
        });
        categoryIdBySlug.set(cat.slug, createdCat.id);
      }
    }

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const op of plan.operations) {
      if (op.action === "skip") {
        skippedCount++;
        continue;
      }
      if (op.action === "create") {
        const slugCat = String(op.data.category_slug || "");
        await prisma.crm_Products.create({
          data: {
            ...(op.data as any),
            type: "PRODUCT",
            unit_price: 0, // Internal placeholder; public site never displays invented prices.
            currency: currency.code,
            categoryId: categoryIdBySlug.get(slugCat) ?? null,
            createdBy: actorId,
            updatedBy: actorId,
          },
        });
        createdCount++;
      } else if (op.action === "update") {
        const patch: Record<string, unknown> = { ...op.data, updatedBy: actorId };
        if (typeof patch.category_slug === "string" && categoryIdBySlug.has(patch.category_slug)) {
          patch.categoryId = categoryIdBySlug.get(patch.category_slug);
        }
        await prisma.crm_Products.update({
          where: { id: op.id },
          data: patch as any,
        });
        updatedCount++;
      }
    }

    const totalInDb = await prisma.crm_Products.count({
      where: { code: { not: null }, deletedAt: null },
    });
    const pubInDb = await prisma.crm_Products.count({
      where: { code: { not: null }, deletedAt: null, status: "ACTIVE", show_on_website: true },
    });
    const draftInDb = await prisma.crm_Products.count({
      where: { code: { not: null }, deletedAt: null, status: "DRAFT" },
    });

    console.log(`Applied: created=${createdCount}, updated=${updatedCount}, skipped=${skippedCount}`);
    console.log(`DB catalogue totals: total=${totalInDb}, published=${pubInDb}, draft=${draftInDb}`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[IMPORT_PRODUCTS_ERROR]", err);
  process.exit(1);
});
