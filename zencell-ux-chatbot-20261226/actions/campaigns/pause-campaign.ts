"use server";
import { revalidatePath } from "next/cache";
import { prismadb } from "@/lib/prisma";
import {
  requireAuthenticated,
  assertCanWriteCampaign,
  AuthenticationError,
  AuthorizationError,
} from "@/lib/authz";

export const pauseCampaign = async (id: string) => {
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  try {
    await assertCanWriteCampaign(user, id);
  } catch (e) {
    if (e instanceof AuthorizationError) return { error: "Not found" };
    throw e;
  }

  const updated = await prismadb.crm_campaigns.update({
    where: { id },
    data: { status: "paused" },
  });
  revalidatePath(`/[locale]/(routes)/campaigns/${id}`, "page");
  revalidatePath("/[locale]/(routes)/campaigns", "page");
  return updated;
  // In-flight Inngest jobs re-check campaign.status before dispatch and exit early when "paused".
};

export const resumeCampaign = async (id: string) => {
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  try {
    await assertCanWriteCampaign(user, id);
  } catch (e) {
    if (e instanceof AuthorizationError) return { error: "Not found" };
    throw e;
  }

  const existing = await prismadb.crm_campaigns.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!existing) return { error: "Not found" };
  if (existing.status !== "paused") {
    return { error: `Campaign must be paused before resuming (current: ${existing.status}).` };
  }

  const updated = await prismadb.crm_campaigns.update({
    where: { id },
    data: { status: "sending" },
  });
  revalidatePath(`/[locale]/(routes)/campaigns/${id}`, "page");
  revalidatePath("/[locale]/(routes)/campaigns", "page");
  return updated;
};
