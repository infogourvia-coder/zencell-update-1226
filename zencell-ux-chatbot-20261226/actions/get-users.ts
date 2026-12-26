import { prismadb } from "@/lib/prisma";
import { getSession } from "@/lib/auth-server";
import { canViewWhatsAppNumber } from "@/lib/staff";

async function requireSession() {
  const session = await getSession();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session;
}

//Get all users for admin module (minimal fields, privacy-scoped WhatsApp numbers)
export const getUsers = async () => {
  const session = await requireSession();
  const data = await prismadb.users.findMany({
    orderBy: {
      created_on: "desc",
    },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      role: true,
      userStatus: true,
      userLanguage: true,
      created_on: true,
      lastLoginAt: true,
      whatsapp_number: true,
      department: true,
      designation: true,
      reports_to: true,
      active: true,
      whatsapp_consent: true,
      whatsapp_consent_at: true,
    },
  });

  const credentialAccounts = await prismadb.account.findMany({
    where: {
      userId: { in: data.map((u) => u.id) },
      providerId: "credential",
      password: { not: null },
    },
    select: { userId: true },
  });
  const passwordUserIds = new Set(credentialAccounts.map((a) => a.userId));
  const viewerRole = session.user.role;
  const viewerId = session.user.id;

  return data.map((u) => ({
    ...u,
    whatsapp_number: canViewWhatsAppNumber(viewerRole, viewerId, u.id)
      ? u.whatsapp_number
      : null,
    hasPassword: passwordUserIds.has(u.id),
  }));
};

//Get active users for Selects in app etc
export const getActiveUsers = async () => {
  await requireSession();
  const data = await prismadb.users.findMany({
    orderBy: {
      name: "asc",
    },
    where: {
      userStatus: "ACTIVE",
    },
    select: {
      id: true,
      name: true,
      avatar: true,
    },
  });
  return data;
};

//Get new users by month for chart
export const getUsersByMonthAndYear = async (year: number) => {
  await requireSession();
  const users = await prismadb.users.findMany({
    select: {
      created_on: true,
    },
  });

  if (!users) {
    return {};
  }

  const usersByMonth = users.reduce((acc: any, user: any) => {
    const yearCreated = new Date(user.created_on).getFullYear();
    const month = new Date(user.created_on).toLocaleString("default", {
      month: "long",
    });

    if (yearCreated === year) {
      acc[month] = (acc[month] || 0) + 1;
    }

    return acc;
  }, {});

  const chartData = Object.keys(usersByMonth).map((month: any) => {
    return {
      name: month,
      Number: usersByMonth[month],
    };
  });

  return chartData;
};

//Get new users by month for chart
export const getUsersByMonth = async () => {
  await requireSession();
  const users = await prismadb.users.findMany({
    select: {
      created_on: true,
    },
  });

  if (!users) {
    return {};
  }

  const usersByMonth = users.reduce((acc: any, user: any) => {
    const month = new Date(user.created_on).toLocaleString("default", {
      month: "long",
    });

    acc[month] = (acc[month] || 0) + 1;

    return acc;
  }, {});

  const chartData = Object.keys(usersByMonth).map((month: any) => {
    return {
      name: month,
      Number: usersByMonth[month],
    };
  });

  return chartData;
};

export const getUsersCountOverall = async () => {
  await requireSession();
  const users = await prismadb.users.findMany({
    select: {
      created_on: true,
    },
  });

  if (!users) {
    return {};
  }

  const usersByMonth = users.reduce((acc: any, user: any) => {
    const date = new Date(user.created_on);
    const yearMonth = `${date.getFullYear()}-${date.getMonth() + 1}`;

    acc[yearMonth] = (acc[yearMonth] || 0) + 1;

    return acc;
  }, {});

  const chartData = Object.keys(usersByMonth).map((yearMonth: any) => {
    const [year, month] = yearMonth.split("-");
    return {
      year: parseInt(year),
      month: parseInt(month),
      name: `${month}/${year}`,
      Number: usersByMonth[yearMonth],
    };
  });

  return chartData;
};
