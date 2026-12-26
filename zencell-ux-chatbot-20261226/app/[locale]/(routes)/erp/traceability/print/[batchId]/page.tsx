import Image from "next/image";
import { getBackwardTrace } from "@/actions/erp/dispatch-trace";

export const dynamic = "force-dynamic";

export default async function PrintableBatchHistoryPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = await params;
  const trace = await getBackwardTrace(batchId);

  if (!trace.ok) {
    return (
      <div className="p-8 text-sm text-red-700">
        Unable to load batch history: {trace.error}
      </div>
    );
  }

  const d = trace.data;
  return (
    <div className="mx-auto max-w-4xl bg-white p-6 text-slate-900 print:p-0">
      <div className="flex items-start justify-between border-b pb-4">
        <div className="flex items-center gap-3">
          <Image
            src="/zencell-logo.png"
            alt="Zencell Healthcare"
            width={150}
            height={44}
            className="h-10 w-auto object-contain"
          />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
              Zencell Healthcare
            </p>
            <h1 className="text-xl font-bold">Batch History &amp; Traceability Report</h1>
            <p className="text-sm text-slate-600">
              Batch: <strong>{d.batchNumber}</strong> · Product: {d.productName || "—"} · QA: <strong>{d.qaDisposition}</strong>
            </p>
          </div>
        </div>
        <span className="text-xs text-slate-500">Printed {new Date().toLocaleDateString("en-IN")}</span>
      </div>

      <section className="mt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Materials &amp; Supplier Lots</h2>
        <table className="mt-2 w-full border text-left text-xs">
          <thead className="bg-slate-100">
            <tr>
              <th className="border p-2">Source</th>
              <th className="border p-2">Material</th>
              <th className="border p-2">Internal / Supplier Lot</th>
              <th className="border p-2">Supplier</th>
              <th className="border p-2">GRN</th>
              <th className="border p-2 text-right">Qty</th>
            </tr>
          </thead>
          <tbody>
            {d.materials.length === 0 ? (
              <tr><td className="border p-2 text-slate-500" colSpan={6}>No material entries recorded.</td></tr>
            ) : (
              d.materials.map((m, i) => (
                <tr key={i}>
                  <td className="border p-2">{m.source}</td>
                  <td className="border p-2">{m.materialCode} — {m.materialName}</td>
                  <td className="border p-2">{m.internalLotNumber}{m.supplierLotNumber ? ` / ${m.supplierLotNumber}` : ""}</td>
                  <td className="border p-2">{m.supplierName || "—"}</td>
                  <td className="border p-2">{m.grnNumber || "—"}</td>
                  <td className="border p-2 text-right">{m.qtyUsed} {m.uomCode}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="mt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Dispatches &amp; Customers</h2>
        <table className="mt-2 w-full border text-left text-xs">
          <thead className="bg-slate-100">
            <tr>
              <th className="border p-2">Dispatch #</th>
              <th className="border p-2">Sales Order</th>
              <th className="border p-2">Customer</th>
              <th className="border p-2">Invoice</th>
              <th className="border p-2 text-right">Qty</th>
              <th className="border p-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {d.dispatches.length === 0 ? (
              <tr><td className="border p-2 text-slate-500" colSpan={6}>No dispatches recorded.</td></tr>
            ) : (
              d.dispatches.map((dsp, i) => (
                <tr key={i}>
                  <td className="border p-2">{dsp.dispatchNumber}</td>
                  <td className="border p-2">{dsp.orderNumber}</td>
                  <td className="border p-2">{dsp.customerName || "—"}</td>
                  <td className="border p-2">{dsp.invoiceRef || "—"}</td>
                  <td className="border p-2 text-right">{dsp.quantity} {dsp.unit || ""}</td>
                  <td className="border p-2">{dsp.status || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
