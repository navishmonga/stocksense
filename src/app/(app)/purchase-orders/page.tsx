"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Truck,
  Plus,
  Package,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  X,
  ArrowRight,
  ChevronDown,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

export default function PurchaseOrdersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [receivingPO, setReceivingPO] = useState<any | null>(null);
  const [receiveQuantities, setReceiveQuantities] = useState<Record<string, number>>({});

  // New PO state
  const [supplierName, setSupplierName] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [lineItems, setLineItems] = useState<{ productId: string; quantityOrdered: number; unitCost: number }[]>([
    { productId: "", quantityOrdered: 20, unitCost: 15 },
  ]);

  const { data: warehouses = [] } = useQuery({
    queryKey: ["warehouses"],
    queryFn: () => fetch("/api/warehouses").then((r) => r.json()),
  });

  const { data: productsData } = useQuery({
    queryKey: ["products-all"],
    queryFn: () => fetch("/api/products?pageSize=100").then((r) => r.json()),
  });

  const { data: poData, isLoading } = useQuery({
    queryKey: ["purchase-orders", statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await fetch(`/api/purchase-orders?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch purchase orders");
      return res.json();
    },
  });

  const createPOMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierName,
          warehouseId: warehouseId || warehouses[0]?._id,
          expectedDate: expectedDate || null,
          notes,
          lineItems,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create purchase order");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Created Purchase Order ${data.reference}`);
      setIsCreateOpen(false);
      setSupplierName("");
      setNotes("");
      setLineItems([{ productId: "", quantityOrdered: 20, unitCost: 15 }]);
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create purchase order");
    },
  });

  const receiveMutation = useMutation({
    mutationFn: async () => {
      const payloadItems = Object.entries(receiveQuantities)
        .filter(([_, qty]) => qty > 0)
        .map(([productId, quantityReceivedNow]) => ({
          productId,
          quantityReceivedNow,
        }));

      if (payloadItems.length === 0) {
        throw new Error("Enter quantity to receive for at least one item");
      }

      const res = await fetch(`/api/purchase-orders/${receivingPO._id}/receive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lineItems: payloadItems }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to receive items");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Updated ${data.reference}. New status: ${data.status.toUpperCase()}`);
      setReceivingPO(null);
      setReceiveQuantities({});
      queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to receive items");
    },
  });

  const handleOpenReceive = (po: any) => {
    setReceivingPO(po);
    const initialQtys: Record<string, number> = {};
    for (const item of po.lineItems) {
      const remaining = Math.max(0, item.quantityOrdered - item.quantityReceived);
      initialQtys[item.productId] = remaining; // default to full remaining receipt
    }
    setReceiveQuantities(initialQtys);
  };

  const statusPills = [
    { label: "All POs", value: "all" },
    { label: "Draft", value: "draft" },
    { label: "Ordered", value: "ordered" },
    { label: "Partially Received", value: "partially_received" },
    { label: "Received", value: "received" },
    { label: "Cancelled", value: "cancelled" },
  ];

  return (
    <div className="p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111827]">
            Purchase Orders
          </h1>
          <p className="text-sm font-medium text-[#6B7280] mt-0.5">
            Supplier restocking pipeline with multi-step receiving & automatic ledger tracking
          </p>
        </div>

        <button
          onClick={() => {
            if (warehouses.length > 0) setWarehouseId(warehouses[0]._id);
            if (productsData?.items?.length > 0) {
              setLineItems([{ productId: productsData.items[0]._id, quantityOrdered: 30, unitCost: productsData.items[0].costPrice }]);
              setSupplierName(productsData.items[0].supplierName || "Highland Gear Supply");
            }
            setIsCreateOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-md"
        >
          <Plus className="w-4 h-4 text-[#C8DC64]" />
          Create Purchase Order
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white rounded-2xl p-4 border border-[#E4E6DA] shadow-xs flex items-center flex-wrap gap-1.5">
        {statusPills.map((pill) => (
          <button
            key={pill.value}
            onClick={() => setStatusFilter(pill.value)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              statusFilter === pill.value
                ? "bg-[#111211] text-white"
                : "bg-[#F4F5EE] text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-3xl border border-[#E4E6DA] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FAFBF7] border-b border-[#EBECE4] text-[#6B7280] font-semibold">
                <th className="py-3.5 px-6">Reference</th>
                <th className="py-3.5 px-6">Supplier</th>
                <th className="py-3.5 px-6">Destination Hub</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6">Items & Progress</th>
                <th className="py-3.5 px-6">Expected Date</th>
                <th className="py-3.5 px-6">Total Cost</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F3EC]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8E929B]">
                    Loading purchase orders...
                  </td>
                </tr>
              ) : poData?.items?.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8E929B]">
                    No purchase orders found.
                  </td>
                </tr>
              ) : (
                poData?.items?.map((po: any) => {
                  const canReceive = po.status === "ordered" || po.status === "partially_received";
                  return (
                    <tr key={po._id} className="hover:bg-[#F9FAF6] transition-colors">
                      <td className="py-4 px-6 font-mono font-bold text-[#111827]">
                        {po.reference}
                      </td>
                      <td className="py-4 px-6 font-bold text-[#111827]">
                        {po.supplierName}
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-[#F4F5EE] text-[#111827] font-semibold text-[11px] border border-[#E4E6DA]">
                          {po.warehouseName}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            po.status === "received"
                              ? "bg-emerald-100 text-emerald-800"
                              : po.status === "partially_received"
                              ? "bg-amber-100 text-amber-800"
                              : po.status === "ordered"
                              ? "bg-blue-100 text-blue-800"
                              : po.status === "draft"
                              ? "bg-neutral-100 text-neutral-700"
                              : "bg-slate-100 text-slate-500 line-through"
                          }`}
                        >
                          {po.status.replace("_", " ").toUpperCase()}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="space-y-1">
                          <span className="font-bold text-[#111827]">
                            {po.totalReceivedQty} / {po.totalOrderedQty} units received
                          </span>
                          <div className="h-1.5 w-32 bg-[#EBECE4] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#9BB32E] rounded-full"
                              style={{ width: `${Math.min(100, (po.totalReceivedQty / (po.totalOrderedQty || 1)) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-[#6B7280]">
                        {po.expectedDate ? new Date(po.expectedDate).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-4 px-6 font-bold text-[#111827]">
                        ${po.totalCost?.toLocaleString()}
                      </td>
                      <td className="py-4 px-6 text-right">
                        {canReceive && (
                          <button
                            onClick={() => handleOpenReceive(po)}
                            className="px-3.5 py-1.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold transition-colors cursor-pointer"
                          >
                            Receive Restock
                          </button>
                        )}
                        {po.status === "received" && (
                          <span className="text-xs font-semibold text-emerald-700 flex items-center justify-end gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Fulfilled
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* RECEIVE STOCK MODAL */}
      {receivingPO && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 border border-[#E4E6DA] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#EBECE4] mb-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#9BB32E]">
                  {receivingPO.reference} · {receivingPO.warehouseName}
                </span>
                <h3 className="text-base font-bold text-[#111827]">
                  Receive Items into Warehouse Inventory
                </h3>
              </div>
              <button
                onClick={() => setReceivingPO(null)}
                className="p-1 text-[#8E929B] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#6B7280] mb-4">
              Specify quantities received from supplier shipment. Each received line writes an immutable purchase_receipt ledger entry and updates warehouse stock.
            </p>

            <div className="space-y-3 mb-6">
              {receivingPO.lineItems.map((item: any) => {
                const remaining = Math.max(0, item.quantityOrdered - item.quantityReceived);
                return (
                  <div key={item.productId} className="flex items-center justify-between p-3 rounded-2xl bg-[#F9FAF5] border border-[#E4E6DA]">
                    <div className="truncate mr-4">
                      <span className="font-mono text-[11px] font-bold text-[#8E929B]">{item.sku}</span>
                      <p className="text-xs font-bold text-[#111827] truncate">{item.productName}</p>
                      <span className="text-[11px] text-[#6B7280]">
                        Ordered: {item.quantityOrdered} · Already received: {item.quantityReceived} (Remaining: {remaining})
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label className="text-xs font-semibold text-[#6B7280]">Receive:</label>
                      <input
                        type="number"
                        min={0}
                        max={remaining}
                        value={receiveQuantities[item.productId] ?? 0}
                        onChange={(e) =>
                          setReceiveQuantities({
                            ...receiveQuantities,
                            [item.productId]: Math.min(remaining, Math.max(0, parseInt(e.target.value) || 0)),
                          })
                        }
                        className="w-20 p-2 text-xs font-bold text-center bg-white border border-[#E4E6DA] rounded-xl focus:border-[#9BB32E]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#EBECE4]">
              <button
                type="button"
                onClick={() => setReceivingPO(null)}
                className="px-4 py-2 text-xs font-bold text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={receiveMutation.isPending}
                onClick={() => receiveMutation.mutate()}
                className="px-5 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {receiveMutation.isPending ? "Recording in Ledger..." : "Confirm & Update Stock"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE PO MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 border border-[#E4E6DA] shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#EBECE4] mb-4">
              <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#9BB32E]" />
                Create Purchase Order
              </h2>
              <button onClick={() => setIsCreateOpen(false)} className="p-1 text-[#8E929B] hover:text-[#111827] cursor-pointer">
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
                  <label className="block text-xs font-bold text-[#111827] mb-1">Supplier Name</label>
                  <input
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. Highland Gear Supply"
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Destination Warehouse</label>
                  <select
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                  >
                    {warehouses.map((wh: any) => (
                      <option key={wh._id} value={wh._id}>
                        {wh.name} ({wh.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Expected Delivery Date</label>
                <input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="w-full p-2 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl"
                />
              </div>

              {/* Dynamic Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#111827]">Order Line Items</label>
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems([
                        ...lineItems,
                        { productId: productsData?.items?.[0]?._id || "", quantityOrdered: 25, unitCost: 20 },
                      ])
                    }
                    className="text-xs font-bold text-[#9BB32E] hover:underline cursor-pointer"
                  >
                    + Add Product Line
                  </button>
                </div>

                {lineItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-2 bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl">
                    <select
                      value={item.productId}
                      onChange={(e) => {
                        const updated = [...lineItems];
                        const prod = productsData?.items?.find((p: any) => p._id === e.target.value);
                        updated[idx].productId = e.target.value;
                        if (prod) updated[idx].unitCost = prod.costPrice;
                        setLineItems(updated);
                      }}
                      className="flex-1 p-1.5 text-xs bg-white border border-[#E4E6DA] rounded-lg"
                    >
                      {productsData?.items?.map((p: any) => (
                        <option key={p._id} value={p._id}>
                          {p.sku} — {p.name}
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min={1}
                      value={item.quantityOrdered}
                      onChange={(e) => {
                        const updated = [...lineItems];
                        updated[idx].quantityOrdered = parseInt(e.target.value) || 1;
                        setLineItems(updated);
                      }}
                      className="w-16 p-1.5 text-xs bg-white border border-[#E4E6DA] rounded-lg text-center"
                    />

                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={item.unitCost}
                      onChange={(e) => {
                        const updated = [...lineItems];
                        updated[idx].unitCost = parseFloat(e.target.value) || 0;
                        setLineItems(updated);
                      }}
                      className="w-20 p-1.5 text-xs bg-white border border-[#E4E6DA] rounded-lg text-center"
                    />

                    {lineItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLineItems(lineItems.filter((_, i) => i !== idx))}
                        className="p-1 text-[#8E929B] hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#EBECE4]">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createPOMutation.isPending}
                  className="px-5 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {createPOMutation.isPending ? "Submitting..." : "Submit Purchase Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
