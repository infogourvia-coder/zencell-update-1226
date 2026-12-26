import { Suspense } from "react";
import Container from "../../components/ui/Container";
import CrmTableSkeleton from "@/components/skeletons/crm-table-skeleton";
import { getEnquiries } from "@/actions/crm/enquiries/get-enquiries";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { TAB_HELP_GUIDES } from "@/lib/guides/tab-guides";
import { EnquiriesView } from "./components/EnquiriesView";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const EnquiriesPage = async ({ searchParams }: Props) => {
  const sp = (await searchParams) ?? {};
  const initialType = typeof sp.type === "string" ? sp.type : undefined;
  const initialSource = typeof sp.source === "string" ? sp.source : undefined;
  const enquiries = await getEnquiries();
  return (
    <Container
      title="Enquiries"
      description="Website and channel enquiries for PCD, Brand Owner, and Export"
    >
      <div className="mb-3 flex justify-end">
        <HelpDrawer guide={TAB_HELP_GUIDES.enquiries} />
      </div>
      <Suspense fallback={<CrmTableSkeleton />}>
        <EnquiriesView
          data={enquiries as any[]}
          initialType={initialType}
          initialSource={initialSource}
        />
      </Suspense>
    </Container>
  );
};

export default EnquiriesPage;
