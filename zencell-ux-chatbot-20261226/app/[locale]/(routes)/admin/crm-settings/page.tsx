import { getSession } from "@/lib/auth-server";
import Container from "../../components/ui/Container";
import { getConfigValues } from "./_actions/crm-settings";
import { CrmSettingsTabs } from "./_components/CrmSettingsTabs";

export default async function CrmSettingsPage() {
  const session = await getSession();
  if (session?.user?.role !== "admin") {
    return (
      <Container title="CRM Settings" description="Admin access required">
        <p className="text-sm text-muted-foreground">Only administrators can manage CRM lookup settings.</p>
      </Container>
    );
  }
  const [
    industries,
    contactTypes,
    leadSources,
    leadStatuses,
    leadTypes,
    opportunityTypes,
    salesStages,
  ] = await Promise.all([
    getConfigValues("industry"),
    getConfigValues("contactType"),
    getConfigValues("leadSource"),
    getConfigValues("leadStatus"),
    getConfigValues("leadType"),
    getConfigValues("opportunityType"),
    getConfigValues("salesStage"),
  ]);

  const tabs = [
    { key: "industry" as const,        label: "Industries",        values: industries },
    { key: "contactType" as const,     label: "Contact Types",     values: contactTypes },
    { key: "leadSource" as const,      label: "Lead Sources",      values: leadSources },
    { key: "leadStatus" as const,      label: "Lead Statuses",     values: leadStatuses },
    { key: "leadType" as const,        label: "Lead Types",        values: leadTypes },
    { key: "opportunityType" as const, label: "Opportunity Types", values: opportunityTypes },
    { key: "salesStage" as const,      label: "Sales Stages",      values: salesStages },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">CRM Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage default values used across CRM modules.
        </p>
      </div>
      <CrmSettingsTabs tabs={tabs} />
    </div>
  );
}
