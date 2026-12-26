import { getSession } from "@/lib/auth-server";
import Container from "../../components/ui/Container";
import { listAllEnquiryStages } from "@/actions/crm/enquiry-config/stages";
import { listAssignmentRules } from "@/actions/crm/enquiry-config/assignment-rules";
import { getUsers } from "@/actions/get-users";
import { EnquirySettingsAdmin } from "./_components/EnquirySettingsAdmin";

const EnquirySettingsPage = async () => {
  const session = await getSession();
  if (session?.user?.role !== "admin") {
    return (
      <Container title="Enquiry Settings" description="Admin access required">
        <p className="text-sm text-muted-foreground">Only administrators can manage enquiry stages and routing rules.</p>
      </Container>
    );
  }
  const [stagesRes, rulesRes, users] = await Promise.all([listAllEnquiryStages(), listAssignmentRules(), getUsers()]);
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Enquiry settings</h1>
        <p className="text-sm text-muted-foreground">Configure enquiry stages and assignment rules.</p>
      </div>
      <EnquirySettingsAdmin
        initialStages={((stagesRes as any).data ?? []) as any[]}
        initialRules={((rulesRes as any).data ?? []) as any[]}
        users={(users as any[]).map((u) => ({ id: u.id, name: u.name, email: u.email }))}
      />
    </div>
  );
};

export default EnquirySettingsPage;
