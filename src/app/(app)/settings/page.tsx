"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Settings, Save, Building, ShieldCheck, Database, Sliders } from "lucide-react";
import { toast } from "sonner";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    companyName: "Northwind Outfitters",
    currencySymbol: "$",
    defaultLeadTimeDays: 7,
    defaultSafetyStockDays: 5,
    lowStockThresholdPct: 20,
  });

  const { data: user } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => fetch("/api/auth/me").then((r) => r.json()).then((d) => d?.user),
  });

  const { data: settingsData, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: () => fetch("/api/settings").then((r) => r.json()),
  });

  useEffect(() => {
    if (settingsData) {
      setFormData({
        companyName: settingsData.companyName || "Northwind Outfitters",
        currencySymbol: settingsData.currencySymbol || "$",
        defaultLeadTimeDays: settingsData.defaultLeadTimeDays || 7,
        defaultSafetyStockDays: settingsData.defaultSafetyStockDays || 5,
        lowStockThresholdPct: settingsData.lowStockThresholdPct || 20,
      });
    }
  }, [settingsData]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update settings");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Settings updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["reorder-suggestions"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update settings");
    },
  });

  const isAdmin = user?.role === "admin";

  return (
    <div className="p-8 space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111827]">
          Organization Settings
        </h1>
        <p className="text-sm font-medium text-[#6B7280] mt-0.5">
          Configure default forecasting parameters, safety margins, and company metadata
        </p>
      </div>

      <div className="bg-white rounded-3xl p-6 lg:p-8 border border-[#E4E6DA] shadow-sm space-y-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (isAdmin) updateMutation.mutate();
          }}
          className="space-y-6"
        >
          {/* General Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-[#111827] uppercase tracking-wider flex items-center gap-2">
              <Building className="w-4 h-4 text-[#9BB32E]" />
              Store Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Company / Store Name</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:border-[#9BB32E] disabled:opacity-60 text-[#111827]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Currency Symbol</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={formData.currencySymbol}
                  onChange={(e) => setFormData({ ...formData, currencySymbol: e.target.value })}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:border-[#9BB32E] disabled:opacity-60 text-[#111827]"
                />
              </div>
            </div>
          </div>

          {/* Forecasting Parameters */}
          <div className="space-y-4 pt-6 border-t border-[#EBECE4]">
            <h3 className="text-sm font-bold text-[#111827] uppercase tracking-wider flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#9BB32E]" />
              Replenishment & Forecasting Engine Defaults
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Default Lead Time (Days)</label>
                <input
                  type="number"
                  min={1}
                  disabled={!isAdmin}
                  value={formData.defaultLeadTimeDays}
                  onChange={(e) => setFormData({ ...formData, defaultLeadTimeDays: parseInt(e.target.value) || 1 })}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:border-[#9BB32E] disabled:opacity-60 text-[#111827]"
                />
                <span className="text-[11px] text-[#8E929B] mt-1 block">Expected supplier delivery duration</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Safety Stock Days</label>
                <input
                  type="number"
                  min={1}
                  disabled={!isAdmin}
                  value={formData.defaultSafetyStockDays}
                  onChange={(e) => setFormData({ ...formData, defaultSafetyStockDays: parseInt(e.target.value) || 1 })}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:border-[#9BB32E] disabled:opacity-60 text-[#111827]"
                />
                <span className="text-[11px] text-[#8E929B] mt-1 block">Buffer stock cushion</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1">Low Stock Threshold %</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  disabled={!isAdmin}
                  value={formData.lowStockThresholdPct}
                  onChange={(e) => setFormData({ ...formData, lowStockThresholdPct: parseInt(e.target.value) || 1 })}
                  className="w-full p-2.5 text-xs bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:border-[#9BB32E] disabled:opacity-60 text-[#111827]"
                />
                <span className="text-[11px] text-[#8E929B] mt-1 block">% of baseline reorder point</span>
              </div>
            </div>
          </div>

          {/* Database & Runtime Diagnostic */}
          <div className="p-4 rounded-2xl bg-[#F4F5EE] border border-[#E0E2D6] text-xs space-y-1">
            <div className="flex items-center gap-2 font-bold text-[#111827]">
              <Database className="w-4 h-4 text-[#9BB32E]" />
              Database Runtime Connection
            </div>
            <p className="text-[#6B7280]">
              Connected to MongoDB Atlas database: <code className="font-mono text-[#111827] font-bold">stocksense</code>
            </p>
            <p className="text-[#6B7280]">
              Forecasting Model: Statistical 28-day baseline + dampened linear slope + weekly seasonality index
            </p>
          </div>

          {isAdmin ? (
            <div className="flex items-center justify-end pt-4 border-t border-[#EBECE4]">
              <button
                type="submit"
                disabled={updateMutation.isPending}
                className="flex items-center gap-2 px-6 py-2.5 bg-[#111211] text-white hover:bg-[#252825] rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-md disabled:opacity-50"
              >
                <Save className="w-4 h-4 text-[#C8DC64]" />
                {updateMutation.isPending ? "Saving..." : "Save Settings"}
              </button>
            </div>
          ) : (
            <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200">
              Settings can only be edited by an Admin user. Currently logged in as Staff (read-only).
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
