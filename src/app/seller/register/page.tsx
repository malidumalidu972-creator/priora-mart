"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Upload, Store } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SRI_LANKA_DISTRICTS } from "@/lib/constants";

export default function SellerRegisterPage() {
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    address: "",
    district: "Colombo",
    shopName: "",
    logoUrl: "",
    description: "",
    password: "",
    confirmPassword: "",
    paymentMethod: "Bank Transfer",
    referenceNumber: "",
    proofImageUrl: "",
  });
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const uploadFile = async (
    file: File,
    field: "logoUrl" | "proofImageUrl",
    setBusy: (b: boolean) => void
  ) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("scope", "seller_registration");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok && d.url) {
        setForm((prev) => ({ ...prev, [field]: d.url }));
      } else {
        setError(d.error || "Upload failed");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/seller/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Registration failed");
        return;
      }
      setSuccessMsg(d.message);
    } finally {
      setLoading(false);
    }
  };

  if (successMsg) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="max-w-lg w-full bg-white rounded-3xl border border-emerald-200 p-8 text-center shadow-sm">
            <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto mb-3" />
            <h1 className="text-2xl font-extrabold text-slate-900">
              Application Submitted
            </h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              {successMsg}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/seller/login"
                className="px-5 py-2.5 rounded-xl bg-orange-600 text-white font-bold text-sm"
              >
                Go to Seller Login
              </Link>
              <Link
                href="/"
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm"
              >
                Back to Marketplace
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-10">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Seller Registration
              </h1>
              <p className="text-sm text-slate-500">
                Monthly Subscription: <strong className="text-orange-600">LKR 1,500 / month</strong> • Admin approval required
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  1. Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  2. Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="0771234567"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  3. Address *
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  4. District *
                </label>
                <select
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                >
                  {SRI_LANKA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  5. Shop Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.shopName}
                  onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  6. Shop Logo
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{uploadingLogo ? "Uploading..." : "Upload Logo"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadFile(f, "logoUrl", setUploadingLogo);
                      }}
                      className="hidden"
                    />
                  </label>
                  {form.logoUrl && (
                    <img
                      src={form.logoUrl}
                      alt="Logo"
                      className="w-10 h-10 rounded-lg object-cover border"
                    />
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                7. Shop Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Tell Sri Lankan customers what your shop sells..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  8. Password * (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  9. Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.confirmPassword}
                  onChange={(e) =>
                    setForm({ ...form, confirmPassword: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Subscription Payment Info */}
            <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 space-y-3">
              <div className="font-bold text-sm text-orange-900">
                Monthly Subscription Payment: LKR 1,500
              </div>
              <p className="text-xs text-orange-800">
                Transfer LKR 1,500 to <strong>BOC Bank • Acc: 90188018 (Priora Mega Mart Pvt Ltd)</strong>. Your seller account will be activated after Admin confirms your payment.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Bank Transfer Reference No (Optional)"
                  value={form.referenceNumber}
                  onChange={(e) =>
                    setForm({ ...form, referenceNumber: e.target.value })
                  }
                  className="rounded-xl border border-orange-300 bg-white px-3 py-2 text-sm"
                />
                <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-orange-300 bg-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>
                    {uploadingSlip
                      ? "Uploading..."
                      : form.proofImageUrl
                        ? "Slip Attached ✓"
                        : "Upload Payment Slip (Optional)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadFile(f, "proofImageUrl", setUploadingSlip);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold text-sm transition cursor-pointer"
            >
              {loading ? "Submitting Application..." : "Submit Seller Application"}
            </button>
          </form>

          <p className="text-sm text-center text-slate-600 mt-6">
            Already an approved seller?{" "}
            <Link href="/seller/login" className="text-orange-600 font-bold hover:underline">
              Seller Login
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
