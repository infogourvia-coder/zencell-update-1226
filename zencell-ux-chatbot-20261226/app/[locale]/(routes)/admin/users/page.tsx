import { getUsers } from "@/actions/get-users";
import React from "react";
import Container from "../../components/ui/Container";
import { CreateUserForm } from "./components/CreateUserForm";
import { ImportStaffDialog } from "./components/ImportStaffDialog";
import { Separator } from "@/components/ui/separator";

import { getSession } from "@/lib/auth-server";
import { AdminUserDataTable } from "./table-components/data-table";
import { columns } from "./table-components/columns";
import { AdminUser } from "./table-data/schema";
import { Button } from "@/components/ui/button";
import SendMailToAll from "./components/send-mail-to-all";
import { getTranslations } from "next-intl/server";

const AdminUsersPage = async () => {
  const users: AdminUser[] = await getUsers();
  const t = await getTranslations("AdminPage");

  const session = await getSession();

  if (session?.user?.role !== "admin") {
    return (
      <Container
        title={t("title")}
        description={t("accessNotAllowed")}
      >
        <div className="flex w-full h-full items-center justify-center">
          {t("accessNotAllowed")}
        </div>
      </Container>
    );
  }

  return (
    <Container
      title={t("users.title")}
      description={t("users.description")}
    >
      <div className="flex-col1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="scroll-m-20 text-xl font-semibold tracking-tight">
              Create user / reset password
            </h4>
            <p className="text-sm text-muted-foreground">
              Invited users without a password cannot sign in. Use &quot;Set password&quot; in row actions to grant login access.
            </p>
          </div>
          <ImportStaffDialog />
        </div>
        <CreateUserForm />
      </div>
      <Separator />
      <div>
        <SendMailToAll />
      </div>
      <Separator />

      <AdminUserDataTable columns={columns} data={users} />
    </Container>
  );
};

export default AdminUsersPage;
