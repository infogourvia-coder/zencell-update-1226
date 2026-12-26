import { listFaqs } from "@/actions/cms/faqs"; import { FaqsAdmin } from "./FaqsAdmin";
export default async function FaqsPage() { const rows = await listFaqs(); return (<div className="p-6 space-y-4"><div><h1 className="text-2xl font-semibold">FAQs</h1><p className="text-sm text-muted-foreground">FAQs shown on public pages by page slug.</p></div><FaqsAdmin initial={rows as any[]} /></div>); }
