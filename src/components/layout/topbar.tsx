"use client";

import { useState } from "react";
import { RefreshCw, MapPin } from "lucide-react";
import { toast } from "sonner";

interface TopbarProps {
  title?: string;
  subtitle?: string;
  selectedRange?: string;
  onRangeChange?: (range: string) => void;
  selectedWarehouse?: string;
  onWarehouseChange?: (whId: string) => void;
  showRangeSelector?: boolean;
}

export function Topbar({
  title = "Hi, here's what's happening",
  subtitle = "in your stores & warehouses",
  selectedRange = "This Month",
  onRangeChange,
  selectedWarehouse = "all",
  onWarehouseChange,
  showRangeSelector = true,
}: TopbarProps) {
  const [isRecomputing, setIsRecomputing] = useState(false);
  const [internalRange, setInternalRange] = useState(selectedRange);

  const handleRange = (range: string) => {
    setInternalRange(range);
    if (onRangeChange) onRangeChange(range);
  };

  const handleRecompute = async () => {
    try {
      setIsRecomputing(true);
      const res = await fetch("/api/forecasts/recompute", { method: "POST" });
      if (!res.ok) throw new Error("Recompute failed");
      const data = await res.json();
      toast.success(`Updated ${data.updated} product forecasts in ${data.tookMs}ms`);
      // Reload page data
      window.location.reload();
    } catch {
      toast.error("Failed to recompute forecasts");
    } finally {
      setIsRecomputing(false);
    }
  };

  return (
    <header className="px-8 pt-8 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
      {/* Title greeting */}
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#111827]">
          {title}
        </h1>
        <p className="text-sm font-medium text-[#6B7280] mt-0.5">{subtitle}</p>
      </div>

      {/* Control Pills */}
      <div className="flex items-center flex-wrap gap-2.5">
        {showRangeSelector && (
          <div className="bg-[#EBECE4] p-1 rounded-xl flex items-center gap-1 border border-[#E0E2D6]">
            {["Today", "This Week", "This Month"].map((range) => (
              <button
                key={range}
                onClick={() => handleRange(range)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  internalRange === range
                    ? "bg-white text-[#111827] shadow-xs"
                    : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        )}

        {/* Warehouse Dropdown */}
        <div className="relative">
          <select
            value={selectedWarehouse}
            onChange={(e) => onWarehouseChange && onWarehouseChange(e.target.value)}
            className="appearance-none bg-white text-xs font-semibold text-[#111827] pl-3 pr-8 py-2 rounded-xl border border-[#E4E6DA] hover:border-[#CBD0BE] transition-colors focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="all">All Outlets (East & West)</option>
            <option value="EAST">East Coast DC, NJ</option>
            <option value="WEST">West Coast DC, CA</option>
          </select>
          <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E929B]">
            <MapPin className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Recompute Forecasts Button */}
        <button
          onClick={handleRecompute}
          disabled={isRecomputing}
          title="Recompute 30-day demand forecasts for all SKUs"
          className="flex items-center gap-1.5 px-3 py-2 bg-white text-xs font-semibold text-[#111827] rounded-xl border border-[#E4E6DA] hover:bg-[#F9FAF5] transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#9BB32E] ${isRecomputing ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">Recompute Forecasts</span>
        </button>
      </div>
    </header>
  );
}
