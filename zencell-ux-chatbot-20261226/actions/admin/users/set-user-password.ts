"use server";
import { hashPassword } from "better-auth/crypto";
import { revalidatePath } from "next/cache";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";

export const setUserPassword = async (data: { userId: string; password: string }) => {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const { userId, password } = data;
  if (!userId) return { error: "User is required" };
  if (!password || password.length < 8 || password.length > 128)
    return { error: "Password must be 8 to 128 characters" };

  try {
    const user = await prismadb.users.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) return { error: "User not found" };

    const hash = await hashPassword(password);
    const account = await prismadb.account.findFirst({
      where: { userId, providerId: "credential" },
    });
    if (account) {
      await prismadb.account.update({ where: { id: account.id }, data: { password: hash } });
    } else {
      await prismadb.account.create({
        data: { userId, accountId: userId, providerId: "credential", password: hash },
      });
    }
    await prismadb.session.deleteMany({ where: { userId } });

    revalidatePath("/[locale]/(routes)/admin", "page");
    return { ok: true };
  } catch (error) {
    console.log("[SET_USER_PASSWORD]", error);
    return { error: "Failed to set password" };
  }
};
