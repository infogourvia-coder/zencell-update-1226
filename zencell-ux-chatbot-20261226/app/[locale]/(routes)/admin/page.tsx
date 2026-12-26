import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-server";

export default async function AdminPage() {
  const session = await getSession();
  if (session?.user?.role === "admin") {
    redirect("/admin/settings");
  }
  redirect("/admin/website");
}
