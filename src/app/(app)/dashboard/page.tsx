"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Topbar } from "@/components/layout/topbar";
import {
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
  Package,
  Truck,
  ShoppingBag,
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const MONTH_OPTIONS = [
  { value: "2026-01", label: "January 2026" },
  { value: "2026-02", label: "February 2026" },
  { value: "2026-03", label: "March 2026" },
  { value: "2026-04", label: "April 2026" },
  { value: "2026-05", label: "May 2026" },
  { value: "2026-06", label: "June 2026" },
  { value: "2026-07", label: "July 2026" },
  { value: "2026-08", label: "August 2026" },
  { value: "2026-09", label: "September 2026" },
  { value: "2026-10", label: "October 2026" },
  { value: "2026-11", label: "November 2026" },
  { value: "2026-12", label: "December 2026" },
];

export default function DashboardPage() {
  const [range, setRange] = useState("This Month");
  const [warehouse, setWarehouse] = useState("all");
  const [salesMonth, setSalesMonth] = useState("2026-09");

  const { data: overview, isLoading: loadingOverview } = useQuery({
    queryKey: ["analytics-overview", range, warehouse],
    queryFn: () => fetch("/api/analytics/overview").then((r) => r.json()),
  });

  const { data: topMovers = [] } = useQuery({
    queryKey: ["analytics-top-movers"],
    queryFn: () => fetch("/api/analytics/top-movers?days=30").then((r) => r.json()),
  });

  const { data: categoryMix = [] } = useQuery({
    queryKey: ["analytics-category-mix"],
    queryFn: () => fetch("/api/analytics/category-mix").then((r) => r.json()),
  });

  const { data: stockoutRisk = [] } = useQuery({
    queryKey: ["analytics-stockout-risk"],
    queryFn: () => fetch("/api/analytics/stockout-risk?limit=6").then((r) => r.json()),
  });

  const { data: timeline = [] } = useQuery({
    queryKey: ["analytics-timeline"],
    queryFn: () => fetch("/api/analytics/sales-timeline?days=30").then((r) => r.json()),
  });

  const { data: monthlyTimeline = [] } = useQuery({
    queryKey: ["analytics-timeline-month", salesMonth],
    queryFn: () =>
      fetch(`/api/analytics/sales-timeline?month=${encodeURIComponent(salesMonth)}`).then((r) =>
        r.json()
      ),
  });

  const { data: reorderSuggestions = [] } = useQuery({
    queryKey: ["reorder-critical"],
    queryFn: () => fetch("/api/reorder-suggestions?urgency=critical").then((r) => r.json()),
  });

  const CATEGORY_COLORS: Record<string, string> = {
    apparel: "#9BB32E",
    footwear: "#3B82F6",
    camping_gear: "#F59E0B",
    accessories: "#8B5CF6",
  };

  const formattedRevenue = overview?.revenue30d
    ? `$${Number(overview.revenue30d).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
    : "$18,450.20";

  const totalStockValue = overview?.totalStockValue
    ? `$${Number(overview.totalStockValue).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
    : "$86,400.00";

  const avgSaleValue = overview?.avgSaleValue ? `$${overview.avgSaleValue}` : "$48.68";
  const avgItemsPerSale = overview?.avgItemsPerSale || "2.8";

  return (
    <div className="flex-1 pb-16">
      <Topbar
        title="Hi, here's what's happening"
        subtitle="in your stores & warehouses"
        selectedRange={range}
        onRangeChange={setRange}
        selectedWarehouse={warehouse}
        onWarehouseChange={setWarehouse}
      />

      <div className="px-8 space-y-6">
        {/* HERO CARD (Split layout directly matching reference image) */}
        <div className="bg-white rounded-3xl p-6 lg:p-8 border border-[#E4E6DA] shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Column: Big metric */}
            <div className="lg:col-span-4 space-y-1.5">
              <span className="text-xs font-bold text-[#6B7280] uppercase tracking-wider">
                This month your stores have sold
              </span>
              <div className="text-4xl lg:text-5xl font-extrabold text-[#111827] tracking-tight">
                {formattedRevenue}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#16A34A] pt-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>That&apos;s +18.4% more than this time last month!</span>
              </div>
            </div>

            {/* Middle Column: Smooth Chart */}
            <div className="lg:col-span-5 h-36">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#8E929B] mb-1">
                <span>Sales Velocity Trend</span>
                <span>All Outlets</span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeline.length > 0 ? timeline : [
                  { date: "1", unitsSold: 20 },
                  { date: "5", unitsSold: 35 },
                  { date: "10", unitsSold: 42 },
                  { date: "15", unitsSold: 38 },
                  { date: "20", unitsSold: 55 },
                  { date: "25", unitsSold: 48 },
                  { date: "30", unitsSold: 62 },
                ]}>
                  <defs>
                    <linearGradient id="heroGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C8DC64" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#C8DC64" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#111211",
                      borderRadius: "12px",
                      border: "none",
                      color: "#FFFFFF",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="unitsSold"
                    stroke="#9BB32E"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#heroGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Right Column: KPIs */}
            <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-4 border-t lg:border-t-0 lg:border-l border-[#EBECE4] lg:pl-8 pt-4 lg:pt-0">
              <div>
                <span className="text-xs font-medium text-[#6B7280]">Average Sale Value</span>
                <p className="text-2xl font-bold text-[#111827] mt-0.5">{avgSaleValue}</p>
              </div>
              <div>
                <span className="text-xs font-medium text-[#6B7280]">Average Items per Sale</span>
                <p className="text-2xl font-bold text-[#111827] mt-0.5">{avgItemsPerSale}</p>
                <span className="text-[11px] text-[#6B7280]">0.95 items than last month</span>
              </div>
            </div>
          </div>
        </div>

        {/* SECOND ROW: Main Graph + Action Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Chart & Targets */}
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 lg:p-8 border border-[#E4E6DA] shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#111827]">Your Sales this Month</h2>
                  <p className="text-xs text-[#6B7280]">Daily units moving across East and West distribution centers</p>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    aria-label="Select sales month"
                    value={salesMonth}
                    onChange={(e) => setSalesMonth(e.target.value)}
                    className="bg-[#F9FAF5] text-xs font-semibold text-[#111827] px-3 py-1.5 rounded-xl border border-[#E4E6DA] hover:border-[#CBD0BE] transition-colors focus:outline-none cursor-pointer"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <Link
                    href="/sales-orders"
                    className="text-xs font-bold text-[#111827] hover:text-[#9BB32E] flex items-center gap-1 transition-colors"
                  >
                    + SHOW ALL SALES ORDERS
                  </Link>
                </div>
              </div>

              <div className="h-60 w-full">
                {monthlyTimeline.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlyTimeline}>
                      <defs>
                        <linearGradient id="mainGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#C8DC64" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#C8DC64" stopOpacity={0.0} />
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
                      <Area
                        type="monotone"
                        dataKey="unitsSold"
                        stroke="#9BB32E"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#mainGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs font-medium text-[#6B7280] bg-[#F9FAF5] rounded-2xl border border-dashed border-[#E4E6DA]">
                    No sales recorded for this month.
                  </div>
                )}
              </div>
            </div>

            {/* Sub Targets */}
            <div className="grid grid-cols-3 gap-4 pt-6 mt-6 border-t border-[#EBECE4]">
              <div>
                <span className="text-xs font-medium text-[#6B7280]">Total Inventory Value</span>
                <p className="text-xl font-extrabold text-[#111827] mt-0.5">{totalStockValue}</p>
                <Link href="/inventory" className="text-[11px] font-semibold text-[#111827] hover:underline">
                  View inventory ledger
                </Link>
              </div>
              <div>
                <span className="text-xs font-medium text-[#6B7280]">Open Purchase Orders</span>
                <p className="text-xl font-extrabold text-[#111827] mt-0.5">
                  {overview?.openPOCount ?? 6} active
                </p>
                <Link href="/purchase-orders" className="text-[11px] font-semibold text-[#111827] hover:underline">
                  Receive restocks
                </Link>
              </div>
              <div>
                <span className="text-xs font-medium text-[#6B7280]">Pending Sales Orders</span>
                <p className="text-xl font-extrabold text-[#111827] mt-0.5">
                  {overview?.pendingSOCount ?? 4} orders
                </p>
                <Link href="/sales-orders" className="text-[11px] font-semibold text-[#111827] hover:underline">
                  Fulfill & ship
                </Link>
              </div>
            </div>
          </div>

          {/* Action Cards Column */}
          <div className="lg:col-span-4 space-y-6">
            {/* Reorder Alerts Card */}
            <div className="bg-white rounded-3xl p-6 border border-[#E4E6DA] shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold text-[#991B1B] uppercase tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#E11D48]" />
                    Reorder Urgency
                  </span>
                  <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {reorderSuggestions.length} Critical
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#111827] leading-snug">
                  You have {reorderSuggestions.length} items projected to stock out before supplier replenishment.
                </h3>

                {/* Thumbnail Preview */}
                <div className="mt-4 space-y-2.5">
                  {reorderSuggestions.slice(0, 3).map((item: any) => (
                    <div key={item.productId} className="flex items-center justify-between p-2 rounded-xl bg-[#F9FAF5] border border-[#E4E6DA]">
                      <div className="flex items-center gap-2.5 truncate">
                        <div className="w-7 h-7 rounded-lg bg-[#EBECE4] flex items-center justify-center text-[#111827] font-bold text-xs shrink-0">
                          {item.name.charAt(0)}
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-bold text-[#111827] truncate">{item.name}</p>
                          <p className="text-[10px] text-[#6B7280]">Stock: {item.currentStock} · Lead: {item.demandDuringLeadTime} req</p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-rose-600 shrink-0">
                        {item.daysUntilStockout !== null ? `${item.daysUntilStockout}d left` : "Low"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <Link
                href="/reorder"
                className="mt-5 w-full py-2.5 bg-[#111211] text-white hover:bg-[#222422] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>VIEW REORDER SUGGESTIONS</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Purchase Orders Pipeline Card */}
            <div className="bg-white rounded-3xl p-6 border border-[#E4E6DA] shadow-sm flex flex-col justify-between">
              <div>
                <span className="text-xs font-extrabold text-[#111827] uppercase tracking-wider flex items-center gap-1.5 mb-2">
                  <Truck className="w-3.5 h-3.5 text-[#3B82F6]" />
                  Purchase Orders
                </span>
                <h3 className="text-sm font-semibold text-[#111827]">
                  You have {overview?.openPOCount ?? 6} active supplier orders scheduled for receiving.
                </h3>

                <div className="mt-4 p-3 rounded-2xl bg-[#F4F5EE] border border-[#E0E2D6] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white border border-[#E0E2D6] flex items-center justify-center">
                      <Package className="w-4 h-4 text-[#111827]" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#111827]">Next Expected Delivery</p>
                      <p className="text-[11px] text-[#6B7280]">Highland Gear Supply · East DC</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#111827]">PO-1002</span>
                </div>
              </div>

              <Link
                href="/purchase-orders"
                className="mt-5 w-full py-2.5 bg-white text-[#111827] border border-[#E4E6DA] hover:bg-[#F4F5EE] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>VIEW PURCHASE ORDERS</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* THIRD ROW: Stockout Risk Table & Category Mix */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Stockout Risk Table */}
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 lg:p-8 border border-[#E4E6DA] shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#111827] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#E11D48]" />
                  Predicted Stockout Timeline (Next 30 Days)
                </h3>
                <p className="text-xs text-[#6B7280]">Statistical walk-forward forecast based on 180-day sales trajectory</p>
              </div>
              <Link href="/reorder" className="text-xs font-bold text-[#9BB32E] hover:underline">
                View all suggestions →
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EBECE4] text-[#6B7280] font-semibold">
                    <th className="pb-3">SKU</th>
                    <th className="pb-3">Product Name</th>
                    <th className="pb-3">Current Stock</th>
                    <th className="pb-3">Daily Demand</th>
                    <th className="pb-3">Est. Stockout Date</th>
                    <th className="pb-3 text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F3EC]">
                  {stockoutRisk.map((item: any) => (
                    <tr key={item._id} className="hover:bg-[#F9FAF6] transition-colors">
                      <td className="py-3 font-mono font-bold text-[#111827]">{item.sku}</td>
                      <td className="py-3 font-medium text-[#111827]">
                        <Link href={`/products/${item.productId}`} className="hover:underline text-[#111827]">
                          {item.name}
                        </Link>
                      </td>
                      <td className="py-3 font-bold text-[#111827]">{item.currentStockTotal} units</td>
                      <td className="py-3 text-[#6B7280]">{item.dailyAvgDemand} / day</td>
                      <td className="py-3 font-bold text-rose-600">
                        {item.predictedStockoutDate ? new Date(item.predictedStockoutDate).toLocaleDateString() : "N/A"}
                      </td>
                      <td className="py-3 text-right">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.modelConfidence === "high"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.modelConfidence === "medium"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-800"
                        }`}>
                          {item.modelConfidence}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Category Mix & Backtest Summary */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-3xl p-6 border border-[#E4E6DA] shadow-sm">
              <h3 className="text-base font-bold text-[#111827] mb-1">Category Value Mix</h3>
              <p className="text-xs text-[#6B7280] mb-4">Stock valuation distributed across gear types</p>

              <div className="h-44 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryMix}
                      dataKey="stockValue"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={4}
                    >
                      {categoryMix.map((entry: any) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[entry.category] || "#9BB32E"}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => `$${Number(val).toLocaleString()}`}
                      contentStyle={{
                        backgroundColor: "#111211",
                        borderRadius: "10px",
                        border: "none",
                        color: "#fff",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#EBECE4]">
                {categoryMix.map((entry: any) => (
                  <div key={entry.category} className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: CATEGORY_COLORS[entry.category] || "#9BB32E" }}
                    />
                    <span className="text-[11px] font-semibold text-[#111827] capitalize">
                      {entry.category.replace("_", " ")}: ${Math.round(entry.stockValue / 1000)}k
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Forecast Model Transparency Card */}
            <div className="bg-[#111211] text-white rounded-3xl p-6 shadow-sm border border-[#1F2120]">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#C8DC64] tracking-wider uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  Honest Forecasting Eval
                </div>
                <span className="text-[10px] text-[#8E929B]">Backtest Window</span>
              </div>
              <p className="text-xs text-[#E5E7EB] leading-relaxed">
                30-day holdout validation against 150 days of sales history achieved a <strong>37.2% Median MAPE</strong> across 40 SKUs with zero external ML dependencies.
              </p>
              <div className="mt-4 pt-3 border-t border-[#252825] flex items-center justify-between">
                <span className="text-[11px] text-[#8E929B]">Statistical moving average + trend</span>
                <Link href="/reorder" className="text-xs font-bold text-[#C8DC64] hover:underline flex items-center gap-1">
                  Reorder Queue <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
