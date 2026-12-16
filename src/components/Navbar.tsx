"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingCart,
  User,
  Store,
  Menu,
  X,
  LogOut,
  Heart,
} from "lucide-react";

interface AuthUser {
  id: string;
  role: "CUSTOMER" | "SELLER" | "ADMIN";
  fullName?: string;
  shop?: { shopName: string } | null;
}

export function Navbar({
  initialQuery = "",
  siteName = "Priora Mega Mart",
  logoUrl = "",
}: {
  initialQuery?: string;
  siteName?: string;
  logoUrl?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user || null))
      .catch(() => {});

    fetch("/api/cart")
      .then((r) => r.json())
      .then((d) => {
        const count = (d.items || []).reduce(
          (sum: number, item: { quantity: number }) => sum + item.quantity,
          0
        );
        setCartCount(count);
      })
      .catch(() => {});
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCartCount(0);
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      {/* Top strip */}
      <div className="bg-slate-900 text-slate-200 text-xs">
        <div className="max-w-7xl mx-auto px-4 py-1.5 flex items-center justify-between gap-4">
          <span className="truncate">
            Islandwide Delivery across all 25 Sri Lankan Districts • Cash on Delivery Available
          </span>
          <div className="hidden sm:flex items-center gap-4 shrink-0">
            <Link href="/seller/register" className="hover:text-orange-400 transition">
              Sell on Priora
            </Link>
            <Link href="/seller/login" className="hover:text-orange-400 transition">
              Seller Login
            </Link>
            <Link href="/support" className="hover:text-orange-400 transition">
              Customer Care
            </Link>
          </div>
        </div>
      </div>

      {/* Main header */}
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          {logoUrl ? (
            <img src={logoUrl} alt={siteName} className="h-9 w-auto object-contain" />
          ) : (
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white flex items-center justify-center font-black text-lg shadow-sm">
              P
            </div>
          )}
          <div className="leading-tight">
            <span className="font-extrabold text-lg tracking-tight text-slate-900 block">
              {siteName}
            </span>
            <span className="text-[11px] font-medium text-orange-600 hidden sm:block">
              Sri Lanka Marketplace
            </span>
          </div>
        </Link>

        {/* Search bar */}
        <form onSubmit={handleSearch} className="flex-1 max-w-2xl hidden md:flex">
          <div className="relative w-full flex">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for T Shirt, Earbuds, Sneakers, Kitchen..."
              className="w-full rounded-l-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:border-orange-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-r-xl bg-orange-600 hover:bg-orange-700 text-white px-5 flex items-center gap-1.5 text-sm font-semibold transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Search</span>
            </button>
          </div>
        </form>

        {/* Right actions */}
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {user?.role === "CUSTOMER" ? (
            <>
              <Link
                href="/account?tab=wishlist"
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Heart className="w-4 h-4 text-rose-500" />
                <span className="hidden lg:inline">Wishlist</span>
              </Link>
              <Link
                href="/account"
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                <User className="w-4 h-4 text-orange-600" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user.fullName || "My Account"}
                </span>
              </Link>
              <button
                onClick={handleLogout}
                title="Logout"
                className="hidden sm:flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : user?.role === "SELLER" ? (
            <Link
              href="/seller"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold bg-orange-50 text-orange-700 hover:bg-orange-100"
            >
              <Store className="w-4 h-4" />
              <span>Seller Dashboard</span>
            </Link>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/login"
                className="px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800"
              >
                Register
              </Link>
            </div>
          )}

          <Link
            href="/cart"
            className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 font-semibold text-sm transition"
          >
            <ShoppingCart className="w-5 h-5" />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-orange-600 text-white text-[11px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Search & Menu */}
      <div className="md:hidden px-4 pb-3">
        <form onSubmit={handleSearch} className="flex">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products in Sri Lanka..."
            className="w-full rounded-l-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:border-orange-500"
          />
          <button
            type="submit"
            className="rounded-r-xl bg-orange-600 text-white px-4 flex items-center"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 text-sm">
          <Link href="/products" className="block py-1.5 font-medium text-slate-700">
            All Products
          </Link>
          {user?.role === "CUSTOMER" ? (
            <>
              <Link href="/account" className="block py-1.5 font-medium text-slate-700">
                My Account
              </Link>
              <button
                onClick={handleLogout}
                className="block py-1.5 font-medium text-red-600"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="block py-1.5 font-medium text-slate-700">
                Customer Login
              </Link>
              <Link href="/register" className="block py-1.5 font-medium text-slate-700">
                Customer Register
              </Link>
            </>
          )}
          <div className="border-t border-slate-100 pt-2">
            <Link href="/seller/register" className="block py-1.5 font-medium text-orange-600">
              Become a Seller (LKR 1,500/mo)
            </Link>
            <Link href="/seller/login" className="block py-1.5 font-medium text-slate-700">
              Seller Login
            </Link>
            <Link href="/support" className="block py-1.5 font-medium text-slate-700">
              Customer Care & Complaints
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
