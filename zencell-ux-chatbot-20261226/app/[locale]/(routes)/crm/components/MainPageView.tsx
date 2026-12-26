import React from "react";

import { getAccounts } from "@/actions/crm/get-accounts";
import { getContacts } from "@/actions/crm/get-contacts";
import { getAllCrmData } from "@/actions/crm/get-crm-data";
import { getLeads } from "@/actions/crm/get-leads";
import { getContractsWithIncludes } from "@/actions/crm/get-contracts";
import { getOpportunitiesFull } from "@/actions/crm/get-opportunities-with-includes";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import AccountsView from "./AccountsView";
import ContactsView from "./ContactsView";
import OpportunitiesView from "./OpportunitiesView";
import LeadsView from "./LeadsView";
import ContractsView from "./ContractsView";

const MainPageView = async () => {
  const [crmData, accounts, contacts, opportunities, leads, contracts] =
    await Promise.all([
      getAllCrmData(),
      getAccounts(),
      getContacts(),
      getOpportunitiesFull(),
      getLeads(),
      getContractsWithIncludes(),
    ]);
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Partner Operations</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            <p className="mb-2">Business-category view for PCD, third-party manufacturing, export, and pending HM/ARI categories.</p>
            <Link className="text-primary hover:underline" href="/crm/partners">Open Partner Operations</Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Orders &amp; Manufacturing</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            <p className="mb-2">Operational scaffold for orders, batches, RM/PM, QC, and dispatch (tracking model pending Phase 7).</p>
            <Link className="text-primary hover:underline" href="/crm/orders">Open Orders &amp; Manufacturing</Link>
          </CardContent>
        </Card>
      </div>
      <AccountsView crmData={crmData} data={accounts} />
      <OpportunitiesView crmData={crmData} data={opportunities} />
      <ContactsView crmData={crmData} data={contacts} />
      <LeadsView crmData={crmData} data={leads} />
      <ContractsView crmData={crmData} data={contracts} />
    </>
  );
};

export default MainPageView;
