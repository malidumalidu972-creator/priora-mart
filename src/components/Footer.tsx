import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto bg-slate-900 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="h-8 w-8 rounded-lg bg-orange-600 text-white flex items-center justify-center font-black">
              P
            </div>
            <span className="font-bold text-white text-lg">Priora Mega Mart</span>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            Sri Lanka&apos;s multi-vendor e-commerce marketplace connecting verified local sellers with customers across all 25 districts.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3 text-sm uppercase tracking-wider">
            Customer Care
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/products" className="hover:text-orange-400 transition">
                Browse Marketplace
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-orange-400 transition">
                My Orders & Account
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-orange-400 transition">
                Shopping Cart
              </Link>
            </li>
            <li>
              <Link href="/support" className="hover:text-orange-400 transition">
                Submit a Complaint / Support
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3 text-sm uppercase tracking-wider">
            Sell on Priora
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/seller/register" className="hover:text-orange-400 transition">
                Seller Registration (LKR 1,500/mo)
              </Link>
            </li>
            <li>
              <Link href="/seller/login" className="hover:text-orange-400 transition">
                Seller Dashboard Login
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-white mb-3 text-sm uppercase tracking-wider">
            Payment & Delivery
          </h3>
          <ul className="space-y-2 text-sm text-slate-400">
            <li>• Cash on Delivery (Islandwide)</li>
            <li>• Local Bank Transfer</li>
            <li>• All 25 Sri Lankan Districts</li>
            <li>• Verified Buyer Reviews</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Priora Mega Mart (Sri Lanka). All rights reserved.
      </div>
    </footer>
  );
}
