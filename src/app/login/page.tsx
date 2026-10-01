"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Layers, ShieldCheck, UserCheck, ArrowRight, Lock, Mail } from "lucide-react";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e?: React.FormEvent, customEmail?: string, customPass?: string) => {
    if (e) e.preventDefault();
    setError(null);
    setLoading(true);

    const targetEmail = customEmail || email;
    const targetPass = customPass || password;

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPass }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed");
      }

      toast.success(`Welcome back, ${data.user.name}!`);
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Login failed");
      toast.error(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const fillAndLogin = (e: string, p: string) => {
    setEmail(e);
    setPassword(p);
    handleLogin(undefined, e, p);
  };

  return (
    <div className="min-h-screen bg-[#F4F5EE] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#111211] text-[#C8DC64] mb-4 shadow-md">
            <Layers className="w-6 h-6 stroke-[2.5]" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#111827]">StockSense</h1>
          <p className="text-sm font-medium text-[#6B7280] mt-1">
            Know what to reorder before you run out
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl p-8 border border-[#E4E6DA] shadow-xl shadow-black/5">
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#111827] uppercase tracking-wider mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="name@company.com"
                  className="w-full px-4 py-2.5 pl-10 text-sm bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E] focus:bg-white transition-all text-[#111827]"
                />
                <Mail className="w-4 h-4 text-[#8E929B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 pl-10 text-sm bg-[#F9FAF5] border border-[#E4E6DA] rounded-xl focus:outline-none focus:border-[#9BB32E] focus:bg-white transition-all text-[#111827]"
                />
                <Lock className="w-4 h-4 text-[#8E929B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 bg-[#111211] text-white hover:bg-[#232523] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 shadow-md"
            >
              {loading ? "Signing in..." : "Sign In to Operations"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Logins per §14.2 */}
          <div className="mt-8 pt-6 border-t border-[#EBECE4]">
            <p className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider text-center mb-3">
              One-Click Demo Access
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillAndLogin("admin@stocksense.demo", "Demo@1234")}
                className="flex items-center justify-center gap-2 p-3 rounded-xl bg-[#F4F5EE] hover:bg-[#EBECE4] text-[#111827] text-xs font-bold transition-colors cursor-pointer border border-[#E4E6DA]"
              >
                <ShieldCheck className="w-4 h-4 text-[#9BB32E]" />
                Nora (Admin)
              </button>
              <button
                type="button"
                onClick={() => fillAndLogin("arjun@stocksense.demo", "Demo@1234")}
                className="flex items-center justify-center gap-2 p-3 rounded-xl bg-[#F4F5EE] hover:bg-[#EBECE4] text-[#111827] text-xs font-bold transition-colors cursor-pointer border border-[#E4E6DA]"
              >
                <UserCheck className="w-4 h-4 text-[#3B82F6]" />
                Arjun (Staff)
              </button>
            </div>
            <p className="text-[11px] text-[#8E929B] text-center mt-3">
              Demo credentials pre-configured with full 180-day sales history.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
