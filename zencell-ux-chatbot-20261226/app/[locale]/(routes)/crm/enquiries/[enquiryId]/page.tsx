import Container from "@/app/[locale]/(routes)/components/ui/Container";
import { getEnquiry } from "@/actions/crm/enquiries/get-enquiry";
import { getEnquiryStages } from "@/actions/crm/enquiry-config/stages";
import { getUsers } from "@/actions/get-users";
import { EnquiryDetail } from "./components/EnquiryDetail";

const EnquiryDetailPage = async ({ params }: { params: Promise<{ enquiryId: string }> }) => {
  const { enquiryId } = await params;
  const enquiry = await getEnquiry(enquiryId);
  if (!enquiry) return <div className="p-6">Enquiry not found.</div>;
  const [stages, users] = await Promise.all([
    getEnquiryStages(enquiry.type as any),
    getUsers(),
  ]);
  return (
    <Container title={`Enquiry: ${enquiry.ref_id}`} description={`${enquiry.name} (${enquiry.type})`}>
      <EnquiryDetail
        enquiry={enquiry as any}
        stages={stages as any[]}
        users={(users as any[]).map((u) => ({ id: u.id, name: u.name, email: u.email }))}
      />
    </Container>
  );
};

export default EnquiryDetailPage;
