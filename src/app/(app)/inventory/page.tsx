"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  Boxes,
  SlidersHorizontal,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Building,
  X,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const [selectedWarehouse, setSelectedWarehouse] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [q, setQ] = useState("");

  // Adjustment dialog state
  const [adjustingItem, setAdjustingItem] = useState<any | null>(null);
  const [quantityDelta, setQuantityDelta] = useState<string>("");
  const [reason, setReason] = useState<string>("");

  const { data: warehouses = [] } = useQuery({
    queryKey: ["warehouses"],
    queryFn: () => fetch("/api/warehouses").then((r) => r.json()),
  });

  const { data: inventory = [], isLoading } = useQuery({
    queryKey: ["inventory", selectedWarehouse, lowStockOnly, q],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedWarehouse !== "all") params.set("warehouseId", selectedWarehouse);
      if (lowStockOnly) params.set("lowStockOnly", "true");
      if (q) params.set("q", q);
      const res = await fetch(`/api/inventory?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch inventory");
      return res.json();
    },
  });

  const adjustMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: adjustingItem.productId,
          warehouseId: adjustingItem.warehouseId,
          quantityDelta: parseInt(quantityDelta),
          reason,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Adjustment failed");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(
        `Stock adjusted for ${adjustingItem.product.name}. New on-hand: ${data.newQuantityOnHand}`
      );
      setAdjustingItem(null);
      setQuantityDelta("");
      setReason("");
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to adjust stock");
    },
  });

  return (
    <div className="p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111827]">
            Multi-Warehouse Inventory
          </h1>
          <p className="text-sm font-medium text-[#6B7280] mt-0.5">
            Real-time stock snapshots kept in sync with immutable ledger entries
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setLowStockOnly(!lowStockOnly)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
              lowStockOnly
                ? "bg-rose-100 text-rose-800 border-rose-300"
                : "bg-white text-[#6B7280] border-[#E4E6DA] hover:text-[#111827]"
            }`}
          >
            {lowStockOnly ? "Showing Low Stock Only" : "Filter Low Stock"}
          </button>
        </div>
      </div>

      {/* Filter and Warehouse Tabs */}
      <div className="bg-white rounded-2xl p-4 border border-[#E4E6DA] shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Warehouse Tabs */}
        <div className="flex items-center flex-wrap gap-1.5">
          <button
            onClick={() => setSelectedWarehouse("all")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedWarehouse === "all"
                ? "bg-[#111211] text-white"
                : "bg-[#F4F5EE] text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            All Outlets
          </button>
          {warehouses.map((wh: any) => (
            <button
              key={wh._id}
              onClick={() => setSelectedWarehouse(wh._id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedWarehouse === wh._id
                  ? "bg-[#111211] text-white"
                  : "bg-[#F4F5EE] text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              {wh.name} ({wh.code})
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full md:w-72">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search SKU or item name..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E] text-[#111827]"
          />
          <Search className="w-4 h-4 text-[#8E929B] absolute left-3 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Inventory Table Card */}
      <div className="bg-white rounded-3xl border border-[#E4E6DA] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FAFBF7] border-b border-[#EBECE4] text-[#6B7280] font-semibold">
                <th className="py-3.5 px-6">SKU</th>
                <th className="py-3.5 px-6">Product Details</th>
                <th className="py-3.5 px-6">Warehouse</th>
                <th className="py-3.5 px-6">On Hand</th>
                <th className="py-3.5 px-6">Reserved</th>
                <th className="py-3.5 px-6">Available</th>
                <th className="py-3.5 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F3EC]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#8E929B]">
                    Loading warehouse inventories...
                  </td>
                </tr>
              ) : inventory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#8E929B]">
                    No inventory records found.
                  </td>
                </tr>
              ) : (
                inventory.map((row: any) => {
                  const isLow = row.quantityAvailable <= (row.product?.reorderPoint || 10);
                  return (
                    <tr key={row._id} className="hover:bg-[#F9FAF6] transition-colors">
                      <td className="py-4 px-6 font-mono font-bold text-[#111827]">
                        {row.product?.sku}
                      </td>
                      <td className="py-4 px-6">
                        <Link
                          href={`/products/${row.productId}`}
                          className="font-bold text-[#111827] hover:text-[#9BB32E] transition-colors block text-sm"
                        >
                          {row.product?.name}
                        </Link>
                        <span className="text-[11px] text-[#6B7280] capitalize">
                          {row.product?.category?.replace("_", " ")} · Reorder Pt: {row.product?.reorderPoint}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-[#F4F5EE] text-[#111827] font-semibold text-[11px] border border-[#E4E6DA]">
                          {row.warehouse?.name} ({row.warehouse?.code})
                        </span>
                      </td>
                      <td className="py-4 px-6 font-extrabold text-sm text-[#111827]">
                        {row.quantityOnHand}
                      </td>
                      <td className="py-4 px-6 text-[#6B7280] font-medium">
                        {row.quantityReserved}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`font-extrabold text-sm px-2.5 py-1 rounded-lg ${
                            isLow
                              ? "bg-rose-100 text-rose-800 border border-rose-200"
                              : "text-[#111827]"
                          }`}
                        >
                          {row.quantityAvailable} units
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <button
                          onClick={() => setAdjustingItem(row)}
                          className="px-3 py-1.5 bg-[#F4F5EE] hover:bg-[#EBECE4] text-[#111827] font-bold rounded-xl text-xs transition-colors cursor-pointer border border-[#E4E6DA]"
                        >
                          Adjust Stock
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADJUST STOCK MODAL */}
      {adjustingItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-[#E4E6DA] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EBECE4] mb-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#9BB32E]">
                  {adjustingItem.warehouse?.code} DC
                </span>
                <h3 className="text-base font-bold text-[#111827]">
                  Adjust Stock: {adjustingItem.product?.name}
                </h3>
              </div>
              <button
                onClick={() => setAdjustingItem(null)}
                className="p-1 text-[#8E929B] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-[#F4F5EE] border border-[#E0E2D6] mb-4 text-xs space-y-1">
              <p className="text-[#6B7280]">
                Current On Hand: <span className="font-bold text-[#111827]">{adjustingItem.quantityOnHand}</span>
              </p>
              <p className="text-[#6B7280]">
                Reserved: <span className="font-bold text-[#111827]">{adjustingItem.quantityReserved}</span>
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                adjustMutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">
                  Quantity Delta (+ to restock, - to write off)
                </label>
                <input
                  type="number"
                  required
                  placeholder="e.g. +10 or -5"
                  value={quantityDelta}
                  onChange={(e) => setQuantityDelta(e.target.value)}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E] font-bold text-[#111827]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">
                  Audit Reason (required, min 3 chars)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  placeholder="e.g. Physical inventory cycle count adjustment"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E] text-[#111827]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#EBECE4]">
                <button
                  type="button"
                  onClick={() => setAdjustingItem(null)}
                  className="px-4 py-2 text-xs font-bold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjustMutation.isPending || !quantityDelta || reason.length < 3}
                  className="px-5 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {adjustMutation.isPending ? "Recording in Ledger..." : "Apply Adjustment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
