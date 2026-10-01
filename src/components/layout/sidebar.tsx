"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  Truck,
  ShoppingBag,
  AlertTriangle,
  Settings,
  LogOut,
  ChevronDown,
  Activity,
  Layers,
} from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

interface UserProfile {
  name: string;
  email: string;
  role: string;
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [criticalCount, setCriticalCount] = useState<number>(6);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
        }
      })
      .catch(() => {});

    fetch("/api/reorder-suggestions?urgency=critical")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setCriticalCount(data.length);
        }
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Logged out successfully");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Logout failed");
    }
  };

  const navItems = [
    { label: "Home", href: "/dashboard", icon: LayoutDashboard },
    { label: "Catalog", href: "/products", icon: Package },
    { label: "Inventory", href: "/inventory", icon: Boxes },
    { label: "Purchase Orders", href: "/purchase-orders", icon: Truck },
    { label: "Sales Orders", href: "/sales-orders", icon: ShoppingBag },
    {
      label: "Reorder",
      href: "/reorder",
      icon: AlertTriangle,
      badge: criticalCount > 0 ? criticalCount : null,
    },
    { label: "Setup", href: "/settings", icon: Settings },
  ];

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : "N";

  return (
    <aside className="w-64 bg-[#111211] text-[#8E929B] flex flex-col justify-between shrink-0 h-screen sticky top-0 border-r border-[#1F2120] select-none z-30">
      {/* Top Header */}
      <div>
        <div className="h-20 flex items-center justify-between px-6 border-b border-[#1A1C1A]">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-[#C8DC64] flex items-center justify-center text-[#111211] font-black text-sm tracking-tighter">
              <Layers className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold tracking-wider text-sm text-[#F4F5EE] group-hover:text-white transition-colors">
                STOCKSENSE
              </span>
              <span className="text-[10px] tracking-widest text-[#72767E] uppercase">
                Inventory 360
              </span>
            </div>
          </Link>
          <div className="w-6 h-6 flex flex-col justify-center items-center gap-1 opacity-40 hover:opacity-100 cursor-pointer">
            <span className="w-4 h-0.5 bg-[#8E929B] rounded-full"></span>
            <span className="w-4 h-0.5 bg-[#8E929B] rounded-full"></span>
            <span className="w-4 h-0.5 bg-[#8E929B] rounded-full"></span>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                  isActive
                    ? "bg-[#1C1E1C] text-white shadow-sm"
                    : "text-[#8E929B] hover:text-white hover:bg-[#161816]"
                }`}
              >
                {isActive && (
                  <div className="absolute left-0 top-2 bottom-2 w-1 bg-[#C8DC64] rounded-r-full" />
                )}
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive ? "text-[#C8DC64]" : "text-[#72767E]"
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="bg-[#C8DC64] text-[#111211] text-[11px] font-bold px-2 py-0.5 rounded-full min-w-5 text-center">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* User profile section at bottom */}
      <div className="p-4 border-t border-[#1A1C1A] relative">
        {isDropdownOpen && (
          <div className="absolute bottom-20 left-4 right-4 bg-[#1A1B1A] border border-[#2B2D2B] rounded-xl shadow-2xl p-2 z-50">
            <div className="px-3 py-2 border-b border-[#2B2D2B] mb-1">
              <p className="text-xs text-[#72767E]">Signed in as</p>
              <p className="text-xs font-semibold text-white truncate">
                {user?.email || "admin@stocksense.demo"}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-[#252725] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}

        <button
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-[#1A1C1A] transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#C8DC64] text-[#111211] font-bold flex items-center justify-center text-xs shadow-inner">
              {userInitial}
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-white leading-tight">
                {user?.name || "Nora Admin"}
              </span>
              <span className="text-[11px] text-[#72767E] capitalize">
                {user?.role || "admin"}
              </span>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-[#72767E]" />
        </button>
      </div>
    </aside>
  );
}
