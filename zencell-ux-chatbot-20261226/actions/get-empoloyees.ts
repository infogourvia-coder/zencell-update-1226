import { prismadb } from "@/lib/prisma";
import { getSession } from "@/lib/auth-server";

export const getEmployees = async () => {
  const session = await getSession();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const data = await prismadb.employees.findMany({});
  return data;
};
