import { Factory } from "lucide-react";
import { NavItem } from "../nav-main";

/**
 * Manufacturing group navigation.
 * Only link routes that exist and work today; additional tabs are added in Phases 5–9.
 */
export const getManufacturingMenuItem = (): NavItem => {
  return {
    title: "Manufacturing",
    icon: Factory,
    items: [
      { title: "Masters (RM/PM, Suppliers, UoM)", url: "/erp/masters" },
      { title: "Formulations / BOM", url: "/erp/formulations" },
      { title: "Material Stock & Lots", url: "/erp/inventory" },
      { title: "Production Planning", url: "/erp/planning" },
      { title: "Procurement & Incoming QC", url: "/erp/procurement" },
      { title: "Material Issue & Batches", url: "/erp/batches" },
      { title: "Quality Control & QA", url: "/erp/quality" },
      { title: "Packing, FG & Dispatch", url: "/erp/dispatch" },
      { title: "Orders", url: "/crm/orders" },
      { title: "Department Tasks", url: "/crm/tasks" },
      { title: "Live Tracking", url: "/crm/tracking" },
      { title: "Incoming POs", url: "/crm/incoming-pos" },
      { title: "Partners", url: "/crm/partners" },
      { title: "Messages Queue", url: "/crm/messages" },
    ],
  };
};

export default getManufacturingMenuItem;
