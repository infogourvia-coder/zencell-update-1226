"use server";
import { prismadb } from "@/lib/prisma";
import sendEmail from "@/lib/sendmail";
import { revalidatePath } from "next/cache";
import {
  requireRole,
  AuthenticationError,
  AuthorizationError,
} from "@/lib/authz";

export const activateUser = async (userId: string) => {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  if (!userId) return { error: "userId is required" };

  try {
    const user = await prismadb.users.update({
      where: { id: userId },
      data: { userStatus: "ACTIVE", active: true },
    });

    let message;
    switch (user.userLanguage) {
      case "hi":
        message = `आपका ${process.env.NEXT_PUBLIC_APP_NAME} खाता सक्रिय कर दिया गया है।\n\nआपका उपयोगकर्ता नाम: ${user.email}\n\nकृपया यहाँ लॉगिन करें: ${process.env.NEXT_PUBLIC_APP_URL}\n\nधन्यवाद\n\n${process.env.NEXT_PUBLIC_APP_NAME}`;
        break;
      case "en":
      default:
        message = `Your account has been activated in ${process.env.NEXT_PUBLIC_APP_NAME} \n\n Your username is: ${user.email} \n\n Please login to ${process.env.NEXT_PUBLIC_APP_URL} \n\n Thank you \n\n ${process.env.NEXT_PUBLIC_APP_NAME}`;
        break;
    }

    await sendEmail({
      from: process.env.EMAIL_FROM,
      to: user.email,
      subject: `Invitation to ${process.env.NEXT_PUBLIC_APP_NAME}`,
      text: message,
    });

    revalidatePath("/[locale]/(routes)/admin", "page");
    return { data: user };
  } catch (error) {
    console.log("[ACTIVATE_USER]", error);
    return { error: "Failed to activate user" };
  }
};
