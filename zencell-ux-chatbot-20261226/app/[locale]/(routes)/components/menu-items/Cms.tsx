import { Globe } from "lucide-react";
import { NavItem } from "../nav-main";

/**
 * CMS group navigation (visible to admin and manager).
 * All routes point to existing pages under /admin/website.
 */
export const getCmsMenuItem = (): NavItem => {
  return {
    title: "Website CMS",
    icon: Globe,
    items: [
      { title: "Overview", url: "/admin/website", exact: true },
      { title: "Pages", url: "/admin/website/pages" },
      { title: "Products", url: "/admin/website/products" },
      { title: "Approvals", url: "/admin/website/approvals" },
      { title: "Blog", url: "/admin/website/blog" },
      { title: "FAQs", url: "/admin/website/faqs" },
      { title: "Landing Pages", url: "/admin/website/landing-pages" },
      { title: "Media Library", url: "/admin/website/media" },
      { title: "Site Settings", url: "/admin/website/settings" },
    ],
  };
};

export default getCmsMenuItem;
