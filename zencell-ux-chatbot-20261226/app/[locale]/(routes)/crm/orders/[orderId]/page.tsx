import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Container from "../../../components/ui/Container";
import { getOrderById } from "@/actions/crm/orders/tracking";
import { getSession } from "@/lib/auth-server";
import { prismadb } from "@/lib/prisma";
import { canUserReleaseQa } from "@/lib/orders/workflow";
import { OrderDetailClient } from "./OrderDetailClient";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const [{ data: order, migrationRequired }, session, staffRows] = await Promise.all([
    getOrderById(orderId),
    getSession(),
    prismadb.users
      .findMany({
        where: { active: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, email: true, department: true, role: true },
      })
      .catch(() => []),
  ]);

  if (migrationRequired) {
    return (
      <Container title="Order" description="Migration pending">
        <p className="text-sm text-muted-foreground">
          Apply the Phase 7 migration before opening order details.
        </p>
      </Container>
    );
  }

  if (!order) notFound();

  const currentUser = staffRows.find((u) => u.id === session?.user?.id);
  const canManage = session?.user?.role === "admin" || session?.user?.role === "manager";
  const canRelease = canUserReleaseQa({
    role: session?.user?.role,
    department: currentUser?.department ?? null,
  });

  return (
    <Container
      title={`Order ${order.order_number}`}
      description="Track stages, tasks, QA release, and dispatch."
    >
      <div className="mb-4">
        <Link href="/crm/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" />
          Back to orders
        </Link>
      </div>
      <OrderDetailClient
        order={order}
        staff={staffRows.map((u) => ({
          id: u.id,
          label: `${u.name || u.email}${u.department ? ` (${u.department})` : ""}`,
          department: u.department,
        }))}
        canManage={canManage}
        canReleaseQa={canRelease}
      />
    </Container>
  );
}
