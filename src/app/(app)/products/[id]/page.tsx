"use client";

import { use, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  Package,
  TrendingUp,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Building,
  ShieldCheck,
  History,
  FileText,
  DollarSign,
  ChevronRight,
  Info,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { toast } from "sonner";

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"overview" | "forecast" | "history">("forecast");

  const { data, isLoading } = useQuery({
    queryKey: ["product-detail", id],
    queryFn: async () => {
      const res = await fetch(`/api/products/${id}`);
      if (!res.ok) throw new Error("Product not found");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="p-8 text-center text-[#8E929B] animate-pulse">
        Loading product intelligence...
      </div>
    );
  }

  if (!data || !data.product) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm font-bold text-rose-600">Product not found.</p>
        <Link href="/products" className="text-xs font-bold text-[#111827] underline">
          ← Back to Catalog
        </Link>
      </div>
    );
  }

  const { product, stockBreakdown = [], recentMovements = [], forecast, reorderSuggestion } = data;

  const totalOnHand = stockBreakdown.reduce((s: number, w: any) => s + w.quantityOnHand, 0);
  const totalReserved = stockBreakdown.reduce((s: number, w: any) => s + w.quantityReserved, 0);
  const totalAvailable = totalOnHand - totalReserved;

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Breadcrumb & Actions */}
      <div className="flex items-center justify-between">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B7280] hover:text-[#111827] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Catalog
        </Link>

        {reorderSuggestion && (
          <Link
            href="/reorder"
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E4E6DA] text-xs font-bold text-[#111827] hover:bg-[#F4F5EE]"
          >
            <span className={`w-2 h-2 rounded-full ${
              reorderSuggestion.urgency === "critical" ? "bg-rose-500" :
              reorderSuggestion.urgency === "warning" ? "bg-amber-500" : "bg-blue-500"
            }`} />
            Urgency: {reorderSuggestion.urgency.toUpperCase()}
          </Link>
        )}
      </div>

      {/* Main Product Header Card */}
      <div className="bg-white rounded-3xl p-6 lg:p-8 border border-[#E4E6DA] shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#111211] text-[#C8DC64]">
                {product.sku}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-[#6B7280] capitalize">
                {product.category.replace("_", " ")}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-[#111827] tracking-tight">
              {product.name}
            </h1>
            <p className="text-xs text-[#6B7280]">
              Supplier: <span className="font-semibold text-[#111827]">{product.supplierName || "Default Supplier"}</span> · Lead Time: <span className="font-semibold text-[#111827]">{product.supplierLeadTimeDays} days</span>
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-6 border-t md:border-t-0 md:border-l border-[#EBECE4] pt-4 md:pt-0 md:pl-8">
            <div>
              <span className="text-xs text-[#6B7280]">Total On Hand</span>
              <p className="text-2xl font-extrabold text-[#111827] mt-0.5">{totalOnHand}</p>
              <span className="text-[11px] text-[#8E929B]">{totalAvailable} available</span>
            </div>
            <div>
              <span className="text-xs text-[#6B7280]">Unit Prices</span>
              <p className="text-2xl font-extrabold text-[#111827] mt-0.5">${product.sellPrice}</p>
              <span className="text-[11px] text-[#8E929B]">Cost: ${product.costPrice}</span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-8 pt-6 border-t border-[#EBECE4]">
          {[
            { id: "forecast", label: "Demand Forecast & Velocity", icon: TrendingUp },
            { id: "overview", label: "Warehouse Inventory Breakdown", icon: Building },
            { id: "history", label: "Stock Ledger History", icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#111211] text-white shadow-xs"
                    : "text-[#6B7280] hover:text-[#111827] hover:bg-[#F4F5EE]"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#C8DC64]" : "text-[#8E929B]"}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB CONTENT: FORECAST */}
      {activeTab === "forecast" && (
        <div className="space-y-6">
          {/* Plain language banner per §14.5 */}
          <div className="bg-[#FAFBF7] border border-[#E0E2D6] rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#C8DC64] text-[#111211] flex items-center justify-center font-bold">
                <Info className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#111827]">
                  {reorderSuggestion?.daysUntilStockout !== null
                    ? `At current pace, stock runs out in approximately ${reorderSuggestion?.daysUntilStockout} days (around ${reorderSuggestion?.predictedStockoutDate}).`
                    : "Stock velocity is healthy; no stockout projected in the next 90 days."}
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  Daily baseline demand: {forecast?.dailyAvgDemand || 0} units/day · Model confidence: {forecast?.modelConfidence || "medium"}
                </p>
              </div>
            </div>

            {reorderSuggestion && (
              <Link
                href="/reorder"
                className="px-3.5 py-1.5 rounded-xl bg-[#111211] text-white text-xs font-bold hover:bg-[#252825] shrink-0"
              >
                Create Restock PO
              </Link>
            )}
          </div>

          {/* 30-Day Forecast Chart with Confidence Band */}
          <div className="bg-white rounded-3xl p-6 lg:p-8 border border-[#E4E6DA] shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#111827]">30-Day Forward Demand Projection</h3>
                <p className="text-xs text-[#6B7280]">
                  Moving average + linear trend slope ({forecast?.trendSlopePerDay > 0 ? "+" : ""}{forecast?.trendSlopePerDay}/day) + weekly seasonality
                </p>
              </div>
              <span className="text-[11px] font-bold text-[#9BB32E] bg-lime-50 border border-lime-200 px-2.5 py-1 rounded-lg">
                ~80% Confidence Interval
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={forecast?.predictedDailyDemand || []}>
                  <defs>
                    <linearGradient id="forecastFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C8DC64" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#C8DC64" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="bandFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E4E6DA" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#E4E6DA" stopOpacity={0.1} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    stroke="#8E929B"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => val.slice(5)}
                  />
                  <YAxis stroke="#8E929B" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#111211",
                      borderRadius: "12px",
                      border: "none",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                  />
                  {/* Upper confidence band */}
                  <Area
                    type="monotone"
                    dataKey="upper"
                    stroke="#CBD0BE"
                    strokeDasharray="3 3"
                    fill="url(#bandFill)"
                  />
                  {/* Expected demand */}
                  <Area
                    type="monotone"
                    dataKey="expected"
                    stroke="#9BB32E"
                    strokeWidth={2.5}
                    fill="url(#forecastFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: WAREHOUSE OVERVIEW */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {stockBreakdown.map((wh: any) => (
            <div key={wh.warehouseId} className="bg-white rounded-3xl p-6 border border-[#E4E6DA] shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EBECE4]">
                <div>
                  <span className="font-mono text-xs font-bold text-[#9BB32E]">{wh.code}</span>
                  <h3 className="text-base font-bold text-[#111827]">{wh.name}</h3>
                </div>
                <span className="text-2xl font-extrabold text-[#111827]">{wh.quantityOnHand} units</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-[#6B7280]">
                  <span>Available to fulfill</span>
                  <span className="font-bold text-[#111827]">{wh.quantityAvailable}</span>
                </div>
                <div className="flex justify-between text-[#6B7280]">
                  <span>Reserved by open orders</span>
                  <span className="font-bold text-[#111827]">{wh.quantityReserved}</span>
                </div>
              </div>

              {/* Visual Stock Bar */}
              <div className="h-2 w-full bg-[#EBECE4] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#9BB32E] rounded-full"
                  style={{ width: `${Math.min(100, (wh.quantityOnHand / 80) * 100)}%` }}
                />
              </div>

              <Link
                href="/inventory"
                className="block text-center text-xs font-bold text-[#111827] bg-[#F4F5EE] hover:bg-[#EBECE4] py-2 rounded-xl transition-colors"
              >
                Adjust Stock in Warehouse
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* TAB CONTENT: STOCK LEDGER HISTORY */}
      {activeTab === "history" && (
        <div className="bg-white rounded-3xl border border-[#E4E6DA] shadow-sm overflow-hidden">
          <div className="p-6 border-b border-[#EBECE4]">
            <h3 className="text-base font-bold text-[#111827]">Immutable Stock Movement Ledger</h3>
            <p className="text-xs text-[#6B7280]">Cryptographically auditable record of all sales, receipts, and manual adjustments</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#FAFBF7] border-b border-[#EBECE4] text-[#6B7280] font-semibold">
                  <th className="py-3 px-6">Timestamp</th>
                  <th className="py-3 px-6">Warehouse</th>
                  <th className="py-3 px-6">Type</th>
                  <th className="py-3 px-6">Direction & Quantity</th>
                  <th className="py-3 px-6">Reference / Reason</th>
                  <th className="py-3 px-6">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F3EC]">
                {recentMovements.map((m: any) => (
                  <tr key={m._id} className="hover:bg-[#F9FAF6]">
                    <td className="py-3 px-6 text-[#6B7280]">
                      {new Date(m.occurredAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-6 font-semibold text-[#111827]">
                      {m.warehouseName}
                    </td>
                    <td className="py-3 px-6">
                      <span className="capitalize font-mono font-medium text-[11px]">
                        {m.type.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3 px-6 font-bold">
                      <span className={m.direction === "in" ? "text-emerald-700" : "text-rose-700"}>
                        {m.direction === "in" ? "+" : "-"}{m.quantity} units
                      </span>
                    </td>
                    <td className="py-3 px-6 text-[#6B7280]">
                      {m.reason || "Automatic system ledger"}
                    </td>
                    <td className="py-3 px-6 text-[#8E929B]">
                      {m.createdBy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
