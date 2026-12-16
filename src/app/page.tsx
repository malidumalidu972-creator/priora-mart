import Link from "next/link";
import {
  Flame,
  TrendingUp,
  Sparkles,
  Tag,
  Star,
  Store,
  ArrowRight,
  Package,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const activeSellerFilter = {
    isActive: true,
    seller: { approvalStatus: "APPROVED" as const, accountStatus: "ACTIVE" as const },
  };

  const [
    settingsRows,
    banners,
    categories,
    flashDeals,
    bestSellers,
    newArrivals,
    specialDiscounts,
    featuredProducts,
    popularProducts,
    featuredShops,
  ] = await Promise.all([
    prisma.siteSetting.findMany({
      where: { key: { in: ["site_name", "logo_url"] } },
    }),
    prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.category.findMany({
      where: { parentId: null, isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.product.findMany({
      where: { ...activeSellerFilter, isFlashDeal: true },
      take: 8,
      orderBy: { discountPercent: "desc" },
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        shop: { select: { shopName: true, slug: true } },
      },
    }),
    prisma.product.findMany({
      where: { ...activeSellerFilter },
      take: 8,
      orderBy: [{ isBestSeller: "desc" }, { soldCount: "desc" }],
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        shop: { select: { shopName: true, slug: true } },
      },
    }),
    prisma.product.findMany({
      where: activeSellerFilter,
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        shop: { select: { shopName: true, slug: true } },
      },
    }),
    prisma.product.findMany({
      where: { ...activeSellerFilter, discountPercent: { gt: 0 } },
      take: 8,
      orderBy: [{ isSpecialDiscount: "desc" }, { discountPercent: "desc" }],
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        shop: { select: { shopName: true, slug: true } },
      },
    }),
    prisma.product.findMany({
      where: { ...activeSellerFilter, isFeatured: true },
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        shop: { select: { shopName: true, slug: true } },
      },
    }),
    prisma.product.findMany({
      where: activeSellerFilter,
      take: 8,
      orderBy: [{ ratingAvg: "desc" }, { soldCount: "desc" }],
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        shop: { select: { shopName: true, slug: true } },
      },
    }),
    prisma.sellerShop.findMany({
      where: {
        isFeatured: true,
        seller: { approvalStatus: "APPROVED", accountStatus: "ACTIVE" },
      },
      take: 6,
    }),
  ]);

  const settings = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
  const heroBanners = banners.filter((b) => b.placement === "HERO");
  const promoBanners = banners.filter((b) => b.placement === "PROMO_STRIP");
  const toCard = <
    T extends { originalPrice: unknown; discountedPrice: unknown }
  >(
    p: T
  ) => ({
    ...p,
    originalPrice: Number(p.originalPrice),
    discountedPrice: Number(p.discountedPrice),
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar siteName={settings.site_name} logoUrl={settings.logo_url} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-10">
        {/* Hero Banners */}
        {heroBanners.length > 0 && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Link
              href={heroBanners[0].linkUrl}
              className="lg:col-span-2 block rounded-2xl overflow-hidden shadow-sm border border-slate-200 hover:shadow-md transition"
            >
              <img
                src={heroBanners[0].imageUrl}
                alt={heroBanners[0].title}
                className="w-full h-56 sm:h-72 object-cover"
              />
            </Link>
            {heroBanners[1] ? (
              <Link
                href={heroBanners[1].linkUrl}
                className="block rounded-2xl overflow-hidden shadow-sm border border-slate-200 hover:shadow-md transition"
              >
                <img
                  src={heroBanners[1].imageUrl}
                  alt={heroBanners[1].title}
                  className="w-full h-56 sm:h-72 object-cover"
                />
              </Link>
            ) : (
              <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
                    Sri Lanka Marketplace
                  </span>
                  <h2 className="text-2xl font-extrabold mt-2">
                    Sell to All 25 Districts
                  </h2>
                  <p className="text-sm text-slate-300 mt-2">
                    Open your online shop for LKR 1,500/month with zero per-order commission.
                  </p>
                </div>
                <Link
                  href="/seller/register"
                  className="inline-flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold px-4 py-2.5 rounded-xl w-fit text-sm transition"
                >
                  <span>Start Selling</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </section>
        )}

        {/* Categories */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-extrabold text-slate-900">Categories</h2>
            <Link
              href="/products"
              className="text-sm font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${cat.slug}`}
                className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col items-center text-center gap-2 hover:border-orange-400 hover:shadow-sm transition group"
              >
                <div className="h-10 w-10 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition">
                  <Package className="w-5 h-5" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-slate-800 line-clamp-1">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Flash Deals */}
        {flashDeals.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-600" />
                <h2 className="text-xl font-extrabold text-slate-900">Flash Deals</h2>
              </div>
              <Link
                href="/products?flash=true"
                className="text-sm font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
              >
                <span>See More</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {flashDeals.map((p) => (
                <ProductCard key={p.id} product={toCard(p)} />
              ))}
            </div>
          </section>
        )}

        {/* Promo Banner Strip */}
        {promoBanners.map((b) => (
          <Link
            key={b.id}
            href={b.linkUrl}
            className="block rounded-2xl overflow-hidden border border-orange-200 shadow-xs hover:shadow-md transition"
          >
            <img src={b.imageUrl} alt={b.title} className="w-full h-auto object-cover" />
          </Link>
        ))}

        {/* Best Sellers */}
        {bestSellers.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-600" />
                <h2 className="text-xl font-extrabold text-slate-900">Best Sellers</h2>
              </div>
              <Link
                href="/products?sort=best_selling"
                className="text-sm font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
              >
                <span>See More</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {bestSellers.map((p) => (
                <ProductCard key={p.id} product={toCard(p)} />
              ))}
            </div>
          </section>
        )}

        {/* New Arrivals */}
        {newArrivals.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <h2 className="text-xl font-extrabold text-slate-900">New Arrivals</h2>
              </div>
              <Link
                href="/products?sort=newest"
                className="text-sm font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
              >
                <span>See More</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {newArrivals.map((p) => (
                <ProductCard key={p.id} product={toCard(p)} />
              ))}
            </div>
          </section>
        )}

        {/* Special Discounts */}
        {specialDiscounts.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-rose-600" />
                <h2 className="text-xl font-extrabold text-slate-900">Special Discounts</h2>
              </div>
              <Link
                href="/products?sort=biggest_discount"
                className="text-sm font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
              >
                <span>See More</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {specialDiscounts.map((p) => (
                <ProductCard key={p.id} product={toCard(p)} />
              ))}
            </div>
          </section>
        )}

        {/* Recommended & Popular Products */}
        {(featuredProducts.length > 0 || popularProducts.length > 0) && (
          <section className="grid grid-cols-1 gap-10">
            {featuredProducts.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Recommended Products
                  </h2>
                  <Link
                    href="/products?featured=true"
                    className="text-sm font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                  >
                    <span>See More</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {featuredProducts.map((p) => (
                    <ProductCard key={p.id} product={toCard(p)} />
                  ))}
                </div>
              </div>
            )}

            {popularProducts.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-500" />
                    <h2 className="text-xl font-extrabold text-slate-900">
                      Popular Products
                    </h2>
                  </div>
                  <Link
                    href="/products?sort=highest_rated"
                    className="text-sm font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                  >
                    <span>See More</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {popularProducts.map((p) => (
                    <ProductCard key={p.id} product={toCard(p)} />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Featured Shops */}
        {featuredShops.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Store className="w-5 h-5 text-orange-600" />
              <h2 className="text-xl font-extrabold text-slate-900">Featured Shops</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featuredShops.map((shop) => (
                <Link
                  key={shop.id}
                  href={`/products?shop=${shop.slug}`}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 hover:border-orange-400 hover:shadow-md transition"
                >
                  <div className="h-14 w-14 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center font-black text-xl shrink-0 overflow-hidden">
                    {shop.logoUrl ? (
                      <img
                        src={shop.logoUrl}
                        alt={shop.shopName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      shop.shopName.slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 truncate">{shop.shopName}</h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                      {shop.description || "Verified Sri Lankan Seller"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
