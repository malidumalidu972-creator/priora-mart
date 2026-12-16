import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

async function hashArgon2id(plain: string) {
  return hash(plain, {
    algorithm: 2, // Argon2id
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

const CATEGORIES_SEED = [
  {
    name: "Fashion",
    slug: "fashion",
    icon: "Shirt",
    children: [
      { name: "Men's T-Shirts & Polos", slug: "mens-t-shirts-polos" },
      { name: "Women's Clothing", slug: "womens-clothing" },
      { name: "Sarees & Kurtis", slug: "sarees-kurtis" },
      { name: "Kids Fashion", slug: "kids-fashion" },
    ],
  },
  {
    name: "Electronics",
    slug: "electronics",
    icon: "Smartphone",
    children: [
      { name: "Smartphones & Tablets", slug: "smartphones-tablets" },
      { name: "Audio & Earbuds", slug: "audio-earbuds" },
      { name: "Laptops & Peripherals", slug: "laptops-peripherals" },
      { name: "Smart Gadgets", slug: "smart-gadgets" },
    ],
  },
  {
    name: "Shoes",
    slug: "shoes",
    icon: "Footprints",
    children: [
      { name: "Men's Sneakers", slug: "mens-sneakers" },
      { name: "Women's Heels & Flats", slug: "womens-heels-flats" },
      { name: "Sports Shoes", slug: "sports-shoes" },
      { name: "Sandals & Slippers", slug: "sandals-slippers" },
    ],
  },
  {
    name: "Beauty",
    slug: "beauty",
    icon: "Sparkles",
    children: [
      { name: "Skincare", slug: "skincare" },
      { name: "Makeup", slug: "makeup" },
      { name: "Hair Care", slug: "hair-care" },
      { name: "Fragrances", slug: "fragrances" },
    ],
  },
  {
    name: "Home & Living",
    slug: "home-living",
    icon: "Home",
    children: [
      { name: "Bedding & Cushions", slug: "bedding-cushions" },
      { name: "Decor & Lighting", slug: "decor-lighting" },
      { name: "Storage & Organizers", slug: "storage-organizers" },
    ],
  },
  {
    name: "Kitchen",
    slug: "kitchen",
    icon: "UtensilsCrossed",
    children: [
      { name: "Cookware", slug: "cookware" },
      { name: "Small Appliances", slug: "small-appliances" },
      { name: "Dining & Utensils", slug: "dining-utensils" },
    ],
  },
  {
    name: "Watches",
    slug: "watches",
    icon: "Watch",
    children: [
      { name: "Men's Watches", slug: "mens-watches" },
      { name: "Women's Watches", slug: "womens-watches" },
      { name: "Smartwatches", slug: "smartwatches" },
    ],
  },
  {
    name: "Toys",
    slug: "toys",
    icon: "Gamepad",
    children: [
      { name: "Educational Toys", slug: "educational-toys" },
      { name: "Action Figures", slug: "action-figures" },
      { name: "Board Games", slug: "board-games" },
    ],
  },
  {
    name: "Bags",
    slug: "bags",
    icon: "Briefcase",
    children: [
      { name: "Backpacks", slug: "backpacks" },
      { name: "Handbags", slug: "handbags" },
      { name: "Travel Luggage", slug: "travel-luggage" },
    ],
  },
  {
    name: "Gaming",
    slug: "gaming",
    icon: "Gamepad2",
    children: [
      { name: "Controllers & Consoles", slug: "controllers-consoles" },
      { name: "Gaming Headsets", slug: "gaming-headsets" },
      { name: "Keyboards & Mice", slug: "keyboards-mice" },
    ],
  },
  {
    name: "Accessories",
    slug: "accessories",
    icon: "Headphones",
    children: [
      { name: "Phone Cases & Chargers", slug: "phone-cases-chargers" },
      { name: "Sunglasses", slug: "sunglasses" },
      { name: "Belts & Wallets", slug: "belts-wallets" },
    ],
  },
  {
    name: "Sports",
    slug: "sports",
    icon: "Dumbbell",
    children: [
      { name: "Fitness & Gym", slug: "fitness-gym" },
      { name: "Cricket & Team Sports", slug: "cricket-team-sports" },
      { name: "Cycling & Outdoor", slug: "cycling-outdoor" },
    ],
  },
];

async function main() {
  // 1. Seed initial Admin from env vars if none exists
  const adminCount = await prisma.admin.count();
  if (adminCount === 0) {
    const username = process.env.ADMIN_USERNAME?.trim();
    const password = process.env.ADMIN_PASSWORD;
    if (username && password) {
      await prisma.admin.create({
        data: {
          username,
          fullName: "Marketplace Owner",
          passwordHash: await hashArgon2id(password),
          isActive: true,
        },
      });
      console.log(`Seeded initial admin: ${username}`);
    }
  }

  // 2. Seed Site Settings
  const defaultSettings: Record<string, string> = {
    site_name: "Priora Mega Mart",
    site_tagline: "Sri Lanka's Multi-Vendor Marketplace",
    logo_url: "",
    subscription_fee_lkr: "1500",
    bank_name: "Commercial Bank of Ceylon",
    bank_account_name: "Priora Mega Mart (Pvt) Ltd",
    bank_account_no: "1000458923",
    bank_branch: "Colombo Fort",
    support_phone: "+94 11 234 5678",
    support_email: "support@prioramegamart.lk",
    payhere_enabled: "false",
  };

  for (const [key, value] of Object.entries(defaultSettings)) {
    await prisma.siteSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  // 3. Seed Categories & Subcategories
  for (let i = 0; i < CATEGORIES_SEED.length; i++) {
    const cat = CATEGORIES_SEED[i];
    const parent = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, icon: cat.icon, sortOrder: i + 1 },
      create: {
        name: cat.name,
        slug: cat.slug,
        icon: cat.icon,
        sortOrder: i + 1,
        isActive: true,
      },
    });

    for (let j = 0; j < cat.children.length; j++) {
      const sub = cat.children[j];
      await prisma.category.upsert({
        where: { slug: sub.slug },
        update: { name: sub.name, parentId: parent.id, sortOrder: j + 1 },
        create: {
          name: sub.name,
          slug: sub.slug,
          parentId: parent.id,
          sortOrder: j + 1,
          isActive: true,
        },
      });
    }
  }

  // 4. Seed Hero & Promo Banners if none exist
  const bannerCount = await prisma.banner.count();
  if (bannerCount === 0) {
    await prisma.banner.createMany({
      data: [
        {
          title: "Islandwide Flash Deals — Up to 50% Off",
          subtitle: "Shop verified Sri Lankan sellers with Cash on Delivery & Bank Transfer.",
          imageUrl: "/banners/hero-flash-deals.svg",
          linkUrl: "/products?flash=true",
          placement: "HERO",
          sortOrder: 1,
          isActive: true,
        },
        {
          title: "New Season Fashion & Footwear",
          subtitle: "Breathable cotton T-shirts, casual sneakers & everyday essentials.",
          imageUrl: "/banners/hero-fashion.svg",
          linkUrl: "/products?category=fashion",
          placement: "HERO",
          sortOrder: 2,
          isActive: true,
        },
        {
          title: "Sell on Priora Mega Mart — LKR 1,500/month",
          subtitle: "Zero commission per order. Launch your online shop across all 25 districts.",
          imageUrl: "/banners/promo-seller.svg",
          linkUrl: "/seller/register",
          placement: "PROMO_STRIP",
          sortOrder: 1,
          isActive: true,
        },
      ],
    });
  }

  // 5. Seed Official Priora Direct Seller & Shop (website owner storefront)
  const ownerSeller = await prisma.seller.upsert({
    where: { phone: "0112345678" },
    update: {},
    create: {
      fullName: "Priora Direct Official",
      phone: "0112345678",
      address: "No. 45, Galle Road, Colombo 03",
      district: "Colombo",
      passwordHash: await hashArgon2id("PrioraOfficial#2026!"),
      approvalStatus: "APPROVED",
      accountStatus: "ACTIVE",
      approvedAt: new Date(),
    },
  });

  const ownerShop = await prisma.sellerShop.upsert({
    where: { sellerId: ownerSeller.id },
    update: {},
    create: {
      sellerId: ownerSeller.id,
      shopName: "Priora Official Store",
      slug: "priora-official-store",
      description: "Official flagship store of Priora Mega Mart — authentic electronics, fashion, and home essentials.",
      isFeatured: true,
    },
  });

  const subCount = await prisma.subscription.count({
    where: { sellerId: ownerSeller.id },
  });
  if (subCount === 0) {
    const start = new Date();
    const expiry = new Date(start.getTime() + 365 * 24 * 60 * 60 * 1000);
    await prisma.subscription.create({
      data: {
        sellerId: ownerSeller.id,
        planAmount: 1500,
        startDate: start,
        expiryDate: expiry,
        status: "ACTIVE",
        approvalStatus: "APPROVED",
      },
    });
  }

  // 6. Seed starter catalog products if empty so storefront is immediately browsable
  const productCount = await prisma.product.count();
  if (productCount === 0) {
    const fashionCat = await prisma.category.findUnique({ where: { slug: "fashion" } });
    const tshirtSub = await prisma.category.findUnique({ where: { slug: "mens-t-shirts-polos" } });
    const electronicsCat = await prisma.category.findUnique({ where: { slug: "electronics" } });
    const audioSub = await prisma.category.findUnique({ where: { slug: "audio-earbuds" } });
    const shoesCat = await prisma.category.findUnique({ where: { slug: "shoes" } });
    const kitchenCat = await prisma.category.findUnique({ where: { slug: "kitchen" } });

    if (fashionCat && electronicsCat && shoesCat && kitchenCat) {
      await prisma.product.create({
        data: {
          sellerId: ownerSeller.id,
          shopId: ownerShop.id,
          categoryId: fashionCat.id,
          subcategoryId: tshirtSub?.id,
          name: "Priora Classic 100% Cotton Crew Neck T-Shirt",
          slug: "priora-classic-cotton-crew-neck-t-shirt",
          description:
            "Breathable 180 GSM combed cotton T-shirt tailored for Sri Lanka's tropical climate. Pre-shrunk fabric with reinforced collar stitching.",
          brand: "Priora Basics",
          originalPrice: 2400,
          discountedPrice: 1650,
          discountPercent: 31,
          totalStock: 120,
          isActive: true,
          isFeatured: true,
          isFlashDeal: true,
          isBestSeller: true,
          images: {
            create: [
              { imageUrl: "/products/sample-tshirt.svg", sortOrder: 0, isPrimary: true },
            ],
          },
          variants: {
            create: [
              { size: "S", color: "Black", colorHex: "#111827", sku: "PMM-TS-BLK-S", stock: 25 },
              { size: "M", color: "Black", colorHex: "#111827", sku: "PMM-TS-BLK-M", stock: 30 },
              { size: "L", color: "Navy", colorHex: "#1E3A8A", sku: "PMM-TS-NVY-L", stock: 35 },
              { size: "XL", color: "White", colorHex: "#F9FAFB", sku: "PMM-TS-WHT-XL", stock: 20 },
              { size: "XXL", color: "Black", colorHex: "#111827", sku: "PMM-TS-BLK-XXL", stock: 10 },
            ],
          },
        },
      });

      await prisma.product.create({
        data: {
          sellerId: ownerSeller.id,
          shopId: ownerShop.id,
          categoryId: electronicsCat.id,
          subcategoryId: audioSub?.id,
          name: "SoundCore Pro ANC Wireless Earbuds",
          slug: "soundcore-pro-anc-wireless-earbuds",
          description:
            "Active Noise Cancelling TWS earbuds with 32-hour battery life, USB-C fast charging, and crystal clear call mic.",
          brand: "SoundCore",
          originalPrice: 12500,
          discountedPrice: 8900,
          discountPercent: 29,
          totalStock: 45,
          isActive: true,
          isFeatured: true,
          isFlashDeal: true,
          isSpecialDiscount: true,
          images: {
            create: [
              { imageUrl: "/products/sample-earbuds.svg", sortOrder: 0, isPrimary: true },
            ],
          },
          variants: {
            create: [
              { size: "Free Size", color: "Black", colorHex: "#111827", sku: "PMM-EB-BLK", stock: 30 },
              { size: "Free Size", color: "White", colorHex: "#F9FAFB", sku: "PMM-EB-WHT", stock: 15 },
            ],
          },
        },
      });

      await prisma.product.create({
        data: {
          sellerId: ownerSeller.id,
          shopId: ownerShop.id,
          categoryId: shoesCat.id,
          name: "CeylonStride Lightweight Running Sneakers",
          slug: "ceylonstride-lightweight-running-sneakers",
          description:
            "Shock-absorbing EVA sole with breathable mesh upper. Built for daily walking, gym workouts, and casual wear.",
          brand: "CeylonStride",
          originalPrice: 7800,
          discountedPrice: 5950,
          discountPercent: 24,
          totalStock: 60,
          isActive: true,
          isBestSeller: true,
          isFeatured: true,
          images: {
            create: [
              { imageUrl: "/products/sample-sneakers.svg", sortOrder: 0, isPrimary: true },
            ],
          },
          variants: {
            create: [
              { size: "M", color: "Grey", colorHex: "#6B7280", sku: "PMM-SH-GRY-M", stock: 20 },
              { size: "L", color: "Black", colorHex: "#111827", sku: "PMM-SH-BLK-L", stock: 25 },
              { size: "XL", color: "Navy", colorHex: "#1E3A8A", sku: "PMM-SH-NVY-XL", stock: 15 },
            ],
          },
        },
      });

      await prisma.product.create({
        data: {
          sellerId: ownerSeller.id,
          shopId: ownerShop.id,
          categoryId: kitchenCat.id,
          name: "LankaChef Non-Stick Granite Frying Pan 28cm",
          slug: "lankachef-non-stick-granite-frying-pan-28cm",
          description:
            "PFOA-free granite coated frying pan suitable for gas and induction cookers. Even heat distribution and easy cleaning.",
          brand: "LankaChef",
          originalPrice: 5500,
          discountedPrice: 4200,
          discountPercent: 24,
          totalStock: 35,
          isActive: true,
          isSpecialDiscount: true,
          images: {
            create: [
              { imageUrl: "/products/sample-pan.svg", sortOrder: 0, isPrimary: true },
            ],
          },
          variants: {
            create: [
              { size: "Free Size", color: "Black", colorHex: "#111827", sku: "PMM-KP-BLK", stock: 35 },
            ],
          },
        },
      });
    }
  }

  console.log("Database seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
