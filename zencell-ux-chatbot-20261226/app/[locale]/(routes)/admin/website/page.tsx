import Container from "@/app/[locale]/(routes)/components/ui/Container";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings, FileText, LayoutTemplate, Package, Newspaper, HelpCircle, Image as ImageIcon, ExternalLink, FileCheck2 } from "lucide-react";

const items = [
  { href: "/admin/website/settings", title: "Site Settings", desc: "Brand, phone/WhatsApp, address, legal IDs, tracking IDs, and CTA label.", icon: Settings, note: "Start here" },
  { href: "/admin/website/approvals", title: "Approval List", desc: "Manage verified approvals by category (Tablets, Capsules, Ointments, Veterinary, custom) + Excel upload.", icon: FileCheck2, note: "Verified only" },
  { href: "/admin/website/pages", title: "Pages", desc: "Edit and publish core website pages using plain section forms.", icon: FileText, note: "Draft/Publish" },
  { href: "/admin/website/landing-pages", title: "Landing Pages", desc: "Campaign landing pages (e.g. /en/lp/your-slug) with publish control.", icon: LayoutTemplate, note: "Campaigns" },
  { href: "/admin/website/products", title: "Products on Website", desc: "Choose which CRM products appear publicly and set public slug/order/summary.", icon: Package, note: "Public only" },
  { href: "/admin/website/blog", title: "Blog", desc: "Publish simple blog/knowledge posts for the public site.", icon: Newspaper, note: "Posts" },
  { href: "/admin/website/faqs", title: "FAQs", desc: "Manage FAQ content shown on website pages by page slug.", icon: HelpCircle, note: "Q&A" },
  { href: "/admin/website/media", title: "Media", desc: "Upload images and store media records (alt text + file details).", icon: ImageIcon, note: "Images" },
];

export default function AdminWebsitePage() {
  return (
    <Container title="Website CMS" description="Manage public website content and publishing.">
      <div className="space-y-4">
        <div className="rounded-md border bg-muted/20 p-4 text-sm">
          <p className="font-medium">How publishing works (for staff)</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
            <li><span className="text-foreground">Draft</span> = saved but not visible on the public website.</li>
            <li><span className="text-foreground">Published</span> = visible on the public website (admin role required for publish actions).</li>
            <li>Use <span className="text-foreground">Preview</span> on a page/landing page to check content before publishing. Preview opens the public site with <code>?preview=1</code> (admin/manager login required).</li>
            <li>Public site locale paths use root paths (e.g. <code>/products</code>) for English and <code>/hi/...</code> for Hindi. Preview links open English by default.</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-3">
            <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline underline-offset-4">Open public website (English) <ExternalLink className="h-3.5 w-3.5" /></a>
            <a href="/hi" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline underline-offset-4">Open public website (Hindi) <ExternalLink className="h-3.5 w-3.5" /></a>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <Link key={it.href} href={it.href}>
                <Card className="h-full transition-colors hover:bg-muted/30">
                  <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                    <Icon className="mt-0.5 h-5 w-5 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-base">{it.title}</CardTitle>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{it.note}</span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent><p className="text-sm text-muted-foreground">{it.desc}</p></CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </Container>
  );
}
