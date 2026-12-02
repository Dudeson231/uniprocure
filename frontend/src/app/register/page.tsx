"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import Link from "next/link";

const inputClass =
  "w-full border rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50 text-slate-900";
const labelClass = "block text-sm font-bold mb-1.5 text-slate-700";

export default function RegisterCompanyPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [secondAdminEmail, setSecondAdminEmail] = useState("");
  const [officerEmail, setOfficerEmail] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) || "").trim();

    const data: Record<string, string> = {
      companyName: get("companyName"),
      email: get("email"),
      password: String(fd.get("password") || ""),
    };
    if (get("secondAdminEmail")) {
      data.secondAdminEmail = get("secondAdminEmail");
      data.secondAdminPassword = get("secondAdminPassword");
    }
    if (get("officerEmail")) {
      data.officerEmail = get("officerEmail");
      data.officerPassword = get("officerPassword");
    }

    try {
      const response = await api.post("/auth/register", data);
      setAuth(response.token, response.user);

      const extras = [];
      if (data.secondAdminEmail) extras.push("second admin");
      if (data.officerEmail) extras.push("procurement officer");
      alert(
        `Workspace for ${data.companyName} created successfully!` +
          (extras.length
            ? ` The ${extras.join(" and ")} must change their temporary password on first login.`
            : " You can add a second admin and a procurement officer anytime from your dashboard.")
      );
      router.push("/admin");
    } catch (err: any) {
      setError(err.message || "Failed to register company. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-4">
      <div className="max-w-lg w-full p-8 bg-white rounded-xl shadow-lg border">
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-3xl text-white mx-auto mb-4">
            U
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Register Your Company</h2>
          <p className="text-sm text-slate-500 mt-2">Create your dedicated UniProcure workspace.</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 p-3 rounded-md mb-6 border border-red-200 text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className={labelClass}>Company / Organization Name</label>
            <input
              name="companyName"
              type="text"
              required
              placeholder="e.g. Unibuildro Construction"
              className={inputClass}
            />
          </div>

          {/* Required admin */}
          <fieldset className="border rounded-lg p-4 space-y-4">
            <legend className="px-2 text-sm font-bold text-blue-700">
              Higher Admin (Required) — approves Purchase Orders
            </legend>
            <div>
              <label className={labelClass}>Admin Email</label>
              <input name="email" type="email" required placeholder="admin@company.com" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Secure Password</label>
              <input
                name="password"
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
          </fieldset>

          {/* Optional second admin */}
          <fieldset className="border border-dashed rounded-lg p-4 space-y-4">
            <legend className="px-2 text-sm font-bold text-slate-600">Second Higher Admin (Optional)</legend>
            <div>
              <label className={labelClass}>Admin Email</label>
              <input
                name="secondAdminEmail"
                type="email"
                value={secondAdminEmail}
                onChange={(e) => setSecondAdminEmail(e.target.value)}
                placeholder="admin2@company.com"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Temporary Password</label>
              <input
                name="secondAdminPassword"
                type="text"
                minLength={6}
                required={!!secondAdminEmail}
                placeholder="They must change it on first login"
                className={inputClass}
              />
            </div>
          </fieldset>

          {/* Optional officer */}
          <fieldset className="border border-dashed rounded-lg p-4 space-y-4">
            <legend className="px-2 text-sm font-bold text-slate-600">Procurement Officer (Optional)</legend>
            <div>
              <label className={labelClass}>Officer Email</label>
              <input
                name="officerEmail"
                type="email"
                value={officerEmail}
                onChange={(e) => setOfficerEmail(e.target.value)}
                placeholder="officer@company.com"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Temporary Password</label>
              <input
                name="officerPassword"
                type="text"
                minLength={6}
                required={!!officerEmail}
                placeholder="They must change it on first login"
                className={inputClass}
              />
            </div>
          </fieldset>

          <p className="text-xs text-slate-500">
            Skipping the optional accounts? You can add them later from the Team tab in your admin dashboard.
          </p>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white p-3 rounded-lg font-bold hover:bg-blue-700 transition shadow-md disabled:opacity-50"
          >
            {loading ? "Provisioning Workspace..." : "Create Company Workspace"}
          </button>
        </form>

        <div className="text-center text-sm text-slate-500 mt-8 space-y-2">
          <p>
            Already have a workspace?{" "}
            <Link href="/login" className="text-blue-600 font-bold hover:underline">
              Sign In
            </Link>
          </p>
          <Link href="/" className="inline-block text-blue-600 font-bold hover:underline">
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
