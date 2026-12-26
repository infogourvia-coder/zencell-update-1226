import React from "react";
import Link from "next/link";
import Container from "../../components/ui/Container";
import { getSaleStages } from "@/actions/crm/get-sales-stage";
import CRMKanban from "./_components/CRMKanban";
import { getOpportunities } from "@/actions/crm/get-opportunities";
import { getAllCrmData } from "@/actions/crm/get-crm-data";
import { serializeDecimalsList } from "@/lib/serialize-decimals";

const CrmDashboardPage = async () => {
  const salesStages = await getSaleStages();
  const opportunities = serializeDecimalsList(await getOpportunities());
  const crmData = await getAllCrmData();

  return (
    <Container
      title="CRM Dashboard"
      description="In development. After this compoment is finished, there will be a optimistic update of the data."
    >
      <div className="mb-3 flex flex-wrap gap-3 text-sm">
        <Link className="text-primary hover:underline" href="/crm/partners">Partner Operations</Link>
        <span className="text-muted-foreground">|</span>
        <Link className="text-primary hover:underline" href="/crm/orders">Orders &amp; Manufacturing</Link>
        <span className="text-muted-foreground">|</span>
        <Link className="text-primary hover:underline" href="/crm/enquiries">Enquiries</Link>
      </div>
      <div className="w-full h-full  overflow-hidden">
        <CRMKanban
          salesStages={salesStages}
          opportunities={opportunities}
          crmData={crmData}
        />
      </div>

      {/*     <CRMKanbanServer
        salesStages={salesStages}
        opportunities={opportunities}
      /> */}
    </Container>
  );
};

export default CrmDashboardPage;
