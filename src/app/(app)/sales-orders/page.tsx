"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShoppingBag,
  Plus,
  Package,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Send,
  X,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

export default function SalesOrdersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [oversellError, setOversellError] = useState<any | null>(null);

  // New SO state
  const [customerName, setCustomerName] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [lineItems, setLineItems] = useState<{ productId: string; quantity: number; unitPrice: number }[]>([
    { productId: "", quantity: 1, unitPrice: 68 },
  ]);

  const { data: warehouses = [] } = useQuery({
    queryKey: ["warehouses"],
    queryFn: () => fetch("/api/warehouses").then((r) => r.json()),
  });

  const { data: productsData } = useQuery({
    queryKey: ["products-all"],
    queryFn: () => fetch("/api/products?pageSize=100").then((r) => r.json()),
  });

  const { data: soData, isLoading } = useQuery({
    queryKey: ["sales-orders", statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await fetch(`/api/sales-orders?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch sales orders");
      return res.json();
    },
  });

  const createSOMutation = useMutation({
    mutationFn: async () => {
      setOversellError(null);
      const res = await fetch("/api/sales-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          warehouseId: warehouseId || warehouses[0]?._id,
          lineItems,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 422) {
          setOversellError(data);
          throw new Error("Cannot oversell items with insufficient stock");
        }
        throw new Error(data.error || "Failed to create sales order");
      }
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Sales Order ${data.reference} created and reserved`);
      setIsCreateOpen(false);
      setCustomerName("");
      setLineItems([{ productId: "", quantity: 1, unitPrice: 68 }]);
      queryClient.invalidateQueries({ queryKey: ["sales-orders"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create order");
    },
  });

  const fulfillMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/sales-orders/${id}/fulfill`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 422) {
          setOversellError(data);
          throw new Error("Cannot fulfill order: insufficient stock on hand");
        }
        throw new Error(data.error || "Fulfillment failed");
      }
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Order ${data.reference} fulfilled and stock ledger updated`);
      queryClient.invalidateQueries({ queryKey: ["sales-orders"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Fulfillment failed");
    },
  });

  const shipMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/sales-orders/${id}/ship`, { method: "POST" });
      if (!res.ok) throw new Error("Shipment failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`Order ${data.reference} marked as shipped`);
      queryClient.invalidateQueries({ queryKey: ["sales-orders"] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/sales-orders/${id}/cancel`, { method: "POST" });
      if (!res.ok) throw new Error("Cancellation failed");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Order cancelled and reserved stock released");
      queryClient.invalidateQueries({ queryKey: ["sales-orders"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
  });

  const statusPills = [
    { label: "All Orders", value: "all" },
    { label: "Pending", value: "pending" },
    { label: "Fulfilled", value: "fulfilled" },
    { label: "Shipped", value: "shipped" },
    { label: "Cancelled", value: "cancelled" },
  ];

  return (
    <div className="p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111827]">
            Sales Orders
          </h1>
          <p className="text-sm font-medium text-[#6B7280] mt-0.5">
            Customer order fulfillment with strict stock reservation & oversell prevention
          </p>
        </div>

        <button
          onClick={() => {
            if (warehouses.length > 0) setWarehouseId(warehouses[0]._id);
            if (productsData?.items?.length > 0) {
              setLineItems([{ productId: productsData.items[0]._id, quantity: 2, unitPrice: productsData.items[0].sellPrice }]);
              setCustomerName("Liam Vance");
            }
            setIsCreateOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-md"
        >
          <Plus className="w-4 h-4 text-[#C8DC64]" />
          Simulate Customer Order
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
                <th className="py-3.5 px-6">Customer</th>
                <th className="py-3.5 px-6">Warehouse</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6">Units</th>
                <th className="py-3.5 px-6">Total Amount</th>
                <th className="py-3.5 px-6">Order Date</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F3EC]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8E929B]">
                    Loading sales orders...
                  </td>
                </tr>
              ) : soData?.items?.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#8E929B]">
                    No sales orders found.
                  </td>
                </tr>
              ) : (
                soData?.items?.map((so: any) => (
                  <tr key={so._id} className="hover:bg-[#F9FAF6] transition-colors">
                    <td className="py-4 px-6 font-mono font-bold text-[#111827]">
                      {so.reference}
                    </td>
                    <td className="py-4 px-6 font-bold text-[#111827]">
                      {so.customerName}
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-[#F4F5EE] text-[#111827] font-semibold text-[11px] border border-[#E4E6DA]">
                        {so.warehouseName}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          so.status === "shipped"
                            ? "bg-emerald-100 text-emerald-800"
                            : so.status === "fulfilled"
                            ? "bg-blue-100 text-blue-800"
                            : so.status === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-500 line-through"
                        }`}
                      >
                        {so.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-bold text-[#111827]">
                      {so.totalUnits} items ({so.lineCount} lines)
                    </td>
                    <td className="py-4 px-6 font-extrabold text-[#111827]">
                      ${so.totalAmount?.toLocaleString()}
                    </td>
                    <td className="py-4 px-6 text-[#6B7280]">
                      {new Date(so.orderedAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right space-x-2">
                      {so.status === "pending" && (
                        <>
                          <button
                            onClick={() => fulfillMutation.mutate(so._id)}
                            className="px-3 py-1.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold transition-colors cursor-pointer"
                          >
                            Fulfill
                          </button>
                          <button
                            onClick={() => cancelMutation.mutate(so._id)}
                            className="px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {so.status === "fulfilled" && (
                        <button
                          onClick={() => shipMutation.mutate(so._id)}
                          className="px-3 py-1.5 bg-blue-600 text-white hover:bg-blue-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                        >
                          Ship Order
                        </button>
                      )}
                      {so.status === "shipped" && (
                        <span className="text-xs font-semibold text-emerald-700 flex items-center justify-end gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Delivered
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* OVERSELL ERROR ALERT MODAL per §12 & §13.3 */}
      {oversellError && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-rose-200 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827]">Order Rejected (HTTP 422)</h3>
                <span className="text-xs text-rose-600 font-semibold">{oversellError.code}</span>
              </div>
            </div>

            <p className="text-xs text-[#6B7280] mb-4">
              StockSense strictly prevents overselling inventory. The following requested line items exceed currently available warehouse stock:
            </p>

            <div className="space-y-2 mb-6">
              {oversellError.shortItems?.map((short: any) => (
                <div key={short.productId} className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs">
                  <p className="font-bold text-[#111827]">{short.productName}</p>
                  <p className="text-[#6B7280]">
                    Available in warehouse: <span className="font-bold text-rose-700">{short.available ?? short.onHand}</span> · Requested: <span className="font-bold text-[#111827]">{short.requested}</span>
                  </p>
                </div>
              ))}
            </div>

            <button
              onClick={() => setOversellError(null)}
              className="w-full py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold cursor-pointer"
            >
              Acknowledge & Adjust Quantities
            </button>
          </div>
        </div>
      )}

      {/* CREATE SO MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 border border-[#E4E6DA] shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#EBECE4] mb-4">
              <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#9BB32E]" />
                Simulate Customer Sales Order
              </h2>
              <button onClick={() => setIsCreateOpen(false)} className="p-1 text-[#8E929B] hover:text-[#111827] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createSOMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Customer Name</label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">Fulfillment Warehouse</label>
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

              {/* Dynamic Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#111827]">Order Line Items</label>
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems([
                        ...lineItems,
                        { productId: productsData?.items?.[0]?._id || "", quantity: 1, unitPrice: productsData?.items?.[0]?.sellPrice || 50 },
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
                        if (prod) updated[idx].unitPrice = prod.sellPrice;
                        setLineItems(updated);
                      }}
                      className="flex-1 p-1.5 text-xs bg-white border border-[#E4E6DA] rounded-lg"
                    >
                      {productsData?.items?.map((p: any) => (
                        <option key={p._id} value={p._id}>
                          {p.sku} — {p.name} (${p.sellPrice})
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) => {
                        const updated = [...lineItems];
                        updated[idx].quantity = parseInt(e.target.value) || 1;
                        setLineItems(updated);
                      }}
                      className="w-16 p-1.5 text-xs bg-white border border-[#E4E6DA] rounded-lg text-center font-bold"
                    />

                    <span className="text-xs font-bold text-[#111827] w-16 text-right pr-2">
                      ${(item.quantity * item.unitPrice).toFixed(0)}
                    </span>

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
                  disabled={createSOMutation.isPending}
                  className="px-5 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {createSOMutation.isPending ? "Reserving..." : "Create Sales Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
