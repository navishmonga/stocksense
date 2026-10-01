"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  AlertTriangle,
  RefreshCw,
  Truck,
  Plus,
  ArrowRight,
  ShieldAlert,
  Calendar,
  Clock,
  Sparkles,
  CheckCircle2,
  X,
  Package,
} from "lucide-react";
import { toast } from "sonner";

export default function ReorderPage() {
  const queryClient = useQueryClient();
  const [isRecomputing, setIsRecomputing] = useState(false);
  const [selectedUrgency, setSelectedUrgency] = useState("all");

  // Create PO prefill modal state
  const [prefilledPO, setPrefilledPO] = useState<any | null>(null);
  const [poExpectedDate, setPoExpectedDate] = useState("");
  const [poNotes, setPoNotes] = useState("");

  const { data: suggestions = [], isLoading } = useQuery({
    queryKey: ["reorder-suggestions", selectedUrgency],
    queryFn: async () => {
      const res = await fetch(`/api/reorder-suggestions?urgency=${selectedUrgency}`);
      if (!res.ok) throw new Error("Failed to fetch reorder suggestions");
      return res.json();
    },
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ["warehouses"],
    queryFn: () => fetch("/api/warehouses").then((r) => r.json()),
  });

  const handleRecompute = async () => {
    try {
      setIsRecomputing(true);
      const res = await fetch("/api/forecasts/recompute", { method: "POST" });
      if (!res.ok) throw new Error("Recomputation failed");
      const data = await res.json();
      toast.success(`Recomputed ${data.updated} forecasts in ${data.tookMs}ms`);
      queryClient.invalidateQueries({ queryKey: ["reorder-suggestions"] });
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
    } catch {
      toast.error("Failed to recompute forecasts");
    } finally {
      setIsRecomputing(false);
    }
  };

  const createPOMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierName: prefilledPO.supplierName,
          warehouseId: prefilledPO.warehouseId,
          expectedDate: poExpectedDate || null,
          notes: poNotes || `Restock triggered from Reorder Suggestion for ${prefilledPO.name}`,
          lineItems: [
            {
              productId: prefilledPO.productId,
              quantityOrdered: prefilledPO.suggestedQuantity,
              unitCost: prefilledPO.unitCost,
            },
          ],
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create purchase order");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Created restock order ${data.reference} for ${prefilledPO.name}!`);
      setPrefilledPO(null);
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["reorder-suggestions"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create purchase order");
    },
  });

  const openPrefillPO = (item: any) => {
    setPrefilledPO({
      productId: item.productId,
      name: item.name,
      sku: item.sku,
      supplierName: item.supplierName,
      warehouseId: item.preferredWarehouseId || warehouses[0]?._id,
      warehouseCode: item.preferredWarehouseCode || "EAST",
      suggestedQuantity: item.suggestedQuantity,
      unitCost: item.unitCost,
    });
    // Set expected date to suggested order date + 7 days
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    setPoExpectedDate(nextWeek.toISOString().split("T")[0]);
    setPoNotes(`Automated reorder based on 30-day forecast. Urgency: ${item.urgency.toUpperCase()}`);
  };

  const criticalItems = suggestions.filter((s: any) => s.urgency === "critical");
  const warningItems = suggestions.filter((s: any) => s.urgency === "warning");
  const watchItems = suggestions.filter((s: any) => s.urgency === "watch");

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#111211] text-[#C8DC64]">
              Intelligent Replenishment
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111827] mt-1">
            Demand-Driven Reorder Queue
          </h1>
          <p className="text-sm font-medium text-[#6B7280]">
            Ranked restocking recommendations calculated from 30-day forecast velocity + supplier lead time
          </p>
        </div>

        <button
          onClick={handleRecompute}
          disabled={isRecomputing}
          className="flex items-center gap-2 px-4 py-2.5 bg-white text-xs font-bold text-[#111827] rounded-xl border border-[#E4E6DA] hover:bg-[#F9FAF5] transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#9BB32E] ${isRecomputing ? "animate-spin" : ""}`} />
          {isRecomputing ? "Updating Forecasts..." : "Recompute Forecasts"}
        </button>
      </div>

      {/* KPI Urgency Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          onClick={() => setSelectedUrgency(selectedUrgency === "critical" ? "all" : "critical")}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            selectedUrgency === "critical"
              ? "bg-rose-50 border-rose-400 ring-2 ring-rose-400 shadow-sm"
              : "bg-white border-[#E4E6DA] hover:border-rose-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-800">
              Critical Urgency
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
          </div>
          <p className="text-3xl font-extrabold text-[#111827] mt-2">{criticalItems.length}</p>
          <p className="text-xs text-[#6B7280] mt-1">
            Stockout projected <span className="font-semibold text-rose-700">within supplier lead time</span>. Immediate PO required.
          </p>
        </div>

        <div
          onClick={() => setSelectedUrgency(selectedUrgency === "warning" ? "all" : "warning")}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            selectedUrgency === "warning"
              ? "bg-amber-50 border-amber-400 ring-2 ring-amber-400 shadow-sm"
              : "bg-white border-[#E4E6DA] hover:border-amber-300"
          }`}
        >
          <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
            Warning
          </span>
          <p className="text-3xl font-extrabold text-[#111827] mt-2">{warningItems.length}</p>
          <p className="text-xs text-[#6B7280] mt-1">
            Stockout projected within lead time + safety stock window.
          </p>
        </div>

        <div
          onClick={() => setSelectedUrgency(selectedUrgency === "watch" ? "all" : "watch")}
          className={`p-5 rounded-3xl border transition-all cursor-pointer ${
            selectedUrgency === "watch"
              ? "bg-blue-50 border-blue-400 ring-2 ring-blue-400 shadow-sm"
              : "bg-white border-[#E4E6DA] hover:border-blue-300"
          }`}
        >
          <span className="text-xs font-bold uppercase tracking-wider text-blue-800">
            Watch / Low Stock
          </span>
          <p className="text-3xl font-extrabold text-[#111827] mt-2">{watchItems.length}</p>
          <p className="text-xs text-[#6B7280] mt-1">
            Stock on hand is below manual reorder threshold.
          </p>
        </div>
      </div>

      {/* REORDER SUGGESTIONS TABLE CARD */}
      <div className="bg-white rounded-3xl border border-[#E4E6DA] shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#EBECE4] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#111827]">
              Ranked Restock Recommendations
            </h2>
            <p className="text-xs text-[#6B7280]">
              Click &quot;Create Restock PO&quot; to pre-fill an order with recommended quantities
            </p>
          </div>
          {selectedUrgency !== "all" && (
            <button
              onClick={() => setSelectedUrgency("all")}
              className="text-xs font-bold text-[#9BB32E] hover:underline cursor-pointer"
            >
              Clear Filter (Show All)
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FAFBF7] border-b border-[#EBECE4] text-[#6B7280] font-semibold">
                <th className="py-3.5 px-6">Urgency</th>
                <th className="py-3.5 px-6">SKU & Item Details</th>
                <th className="py-3.5 px-6">Supplier & Target Hub</th>
                <th className="py-3.5 px-6">Current Stock</th>
                <th className="py-3.5 px-6">Projected Stockout</th>
                <th className="py-3.5 px-6">Order By Date</th>
                <th className="py-3.5 px-6">Suggested Qty</th>
                <th className="py-3.5 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F3EC]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8E929B]">
                    Calculating reorder projections...
                  </td>
                </tr>
              ) : suggestions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8E929B]">
                    No SKUs currently require replenishment. All stock levels healthy!
                  </td>
                </tr>
              ) : (
                suggestions.map((item: any) => (
                  <tr key={item.productId} className="hover:bg-[#F9FAF6] transition-colors">
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                          item.urgency === "critical"
                            ? "bg-rose-100 text-rose-800 border border-rose-300"
                            : item.urgency === "warning"
                            ? "bg-amber-100 text-amber-800 border border-amber-300"
                            : "bg-blue-100 text-blue-800 border border-blue-300"
                        }`}
                      >
                        {item.urgency === "critical" && <AlertTriangle className="w-3 h-3 text-rose-600" />}
                        {item.urgency}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <Link
                        href={`/products/${item.productId}`}
                        className="font-bold text-[#111827] hover:text-[#9BB32E] transition-colors block text-sm"
                      >
                        {item.name}
                      </Link>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {item.sku} · {item.category}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <p className="font-semibold text-[#111827] truncate max-w-[150px]">{item.supplierName}</p>
                      <span className="text-[11px] text-[#8E929B]">
                        Lowest hub: <strong className="text-[#111827]">{item.preferredWarehouseCode} DC</strong>
                      </span>
                    </td>
                    <td className="py-4 px-6 font-extrabold text-sm text-[#111827]">
                      {item.currentStock} units
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-bold text-rose-600 block">
                        {item.predictedStockoutDate || "Imminent"}
                      </span>
                      <span className="text-[11px] text-[#6B7280]">
                        {item.daysUntilStockout !== null ? `in ${item.daysUntilStockout} days` : "low buffer"}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-bold text-[#111827]">
                      {item.suggestedOrderByDate}
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm font-black text-[#111827] bg-[#F4F5EE] border border-[#E4E6DA] px-2.5 py-1 rounded-xl inline-block">
                        +{item.suggestedQuantity}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => openPrefillPO(item)}
                        className="px-3.5 py-2 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ml-auto shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#C8DC64]" />
                        Create PO
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PRE-FILLED PO CREATION MODAL per §11 */}
      {prefilledPO && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 border border-[#E4E6DA] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EBECE4] mb-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#9BB32E]">
                  Pre-filled Restock Order
                </span>
                <h3 className="text-base font-bold text-[#111827]">
                  New Purchase Order: {prefilledPO.name}
                </h3>
              </div>
              <button
                onClick={() => setPrefilledPO(null)}
                className="p-1 text-[#8E929B] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createPOMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Supplier</label>
                  <input
                    required
                    value={prefilledPO.supplierName}
                    onChange={(e) => setPrefilledPO({ ...prefilledPO, supplierName: e.target.value })}
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl font-bold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Destination DC</label>
                  <select
                    value={prefilledPO.warehouseId}
                    onChange={(e) => setPrefilledPO({ ...prefilledPO, warehouseId: e.target.value })}
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl"
                  >
                    {warehouses.map((wh: any) => (
                      <option key={wh._id} value={wh._id}>
                        {wh.name} ({wh.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Recommended Quantity</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={prefilledPO.suggestedQuantity}
                    onChange={(e) =>
                      setPrefilledPO({ ...prefilledPO, suggestedQuantity: parseInt(e.target.value) || 1 })
                    }
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl font-extrabold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Unit Cost ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={prefilledPO.unitCost}
                    onChange={(e) =>
                      setPrefilledPO({ ...prefilledPO, unitCost: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Expected Delivery Date</label>
                <input
                  type="date"
                  value={poExpectedDate}
                  onChange={(e) => setPoExpectedDate(e.target.value)}
                  className="w-full p-2 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Internal Notes</label>
                <textarea
                  rows={2}
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl"
                />
              </div>

              <div className="p-3 bg-[#F4F5EE] rounded-2xl border border-[#E0E2D6] flex items-center justify-between text-xs">
                <span className="text-[#6B7280]">Total Purchase Order Cost:</span>
                <span className="text-base font-extrabold text-[#111827]">
                  ${(prefilledPO.suggestedQuantity * prefilledPO.unitCost).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#EBECE4]">
                <button
                  type="button"
                  onClick={() => setPrefilledPO(null)}
                  className="px-4 py-2 text-xs font-bold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createPOMutation.isPending}
                  className="px-5 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {createPOMutation.isPending ? "Generating Order..." : "Confirm & Send to Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
