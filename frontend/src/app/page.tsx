"use client";

import Link from "next/link";
import { useAuthStore } from "@/store/authStore";
import { useEffect, useState } from "react";

export default function GlobalLandingPage() {
  const { token, user } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      {/* Global Navigation Bar */}
      <nav className="bg-slate-900 text-white px-8 py-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-xl">U</div>
          <span className="text-2xl font-bold tracking-tight text-blue-50">UniProcure</span>
        </div>
        
        <div className="space-x-4">
          {mounted && token ? (
            <Link 
              href={
                user?.roleId === "ROLE_ADMIN"
                  ? "/admin"
                  : user?.roleId === "ROLE_ENGINEER"
                  ? "/engineer"
                  : "/officer"
              }
              className="bg-blue-600 hover:bg-blue-700 px-5 py-2.5 rounded text-sm font-semibold transition-colors"
            >
              Go to My Dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="text-sm font-semibold text-slate-300 hover:text-white px-4 py-2">
                Sign In
              </Link>
              <Link href="/register" className="bg-blue-600 hover:bg-blue-700 px-5 py-2.5 rounded text-sm font-semibold transition-colors shadow">
                Register Company
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center text-center p-8 max-w-4xl mx-auto">
        <h1 className="text-5xl font-extrabold tracking-tight mb-6 text-slate-900">
          The Ultimate <span className="text-blue-600">Procurement</span> OS for Modern Construction.
        </h1>
        <p className="text-lg text-slate-600 mb-10 max-w-2xl leading-relaxed">
          Manage your sites, centralize supplier pricing, track field requisitions, and generate instant printable Purchase Orders. Built for elite engineers and procurement officers.
        </p>
        <div className="flex gap-4">
          <Link href="/register" className="bg-blue-600 text-white px-8 py-3.5 rounded-lg font-bold text-lg hover:bg-blue-700 transition shadow-lg hover:shadow-xl">
            Start Your Company Workspace
          </Link>
        </div>
      </main>
    </div>
  );
}