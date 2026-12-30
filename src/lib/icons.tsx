import {
  Baby,
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gem,
  Gift,
  GraduationCap,
  HandCoins,
  Heart,
  HeartPulse,
  Home,
  KeyRound,
  Landmark,
  Laptop,
  Music,
  PawPrint,
  Phone,
  PiggyBank,
  Pill,
  Pizza,
  Plane,
  Scissors,
  Shield,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/lib/institutions";

export const ICON_MAP: Record<string, LucideIcon> = {
  wallet: Wallet,
  banknote: Banknote,
  landmark: Landmark,
  smartphone: Smartphone,
  "trending-up": TrendingUp,
  "credit-card": CreditCard,
  "piggy-bank": PiggyBank,
  "building-2": Building2,
  coins: Coins,
  "hand-coins": HandCoins,
  briefcase: Briefcase,
  laptop: Laptop,
  gift: Gift,
  gem: Gem,
  shield: Shield,
  "key-round": KeyRound,
  utensils: Utensils,
  coffee: Coffee,
  pizza: Pizza,
  car: Car,
  fuel: Fuel,
  bus: Bus,
  "shopping-bag": ShoppingBag,
  "shopping-cart": ShoppingCart,
  zap: Zap,
  wifi: Wifi,
  phone: Phone,
  "heart-pulse": HeartPulse,
  pill: Pill,
  dumbbell: Dumbbell,
  film: Film,
  music: Music,
  "book-open": BookOpen,
  "graduation-cap": GraduationCap,
  home: Home,
  plane: Plane,
  shirt: Shirt,
  scissors: Scissors,
  "paw-print": PawPrint,
  baby: Baby,
  wrench: Wrench,
  "gamepad-2": Gamepad2,
  heart: Heart,
  star: Star,
  sparkles: Sparkles,
  tag: Tag,
};

export const ACCOUNT_TYPE_DEFAULT_ICON: Record<string, string> = {
  BANK: "landmark",
  EWALLET: "smartphone",
  INVESTMENT: "trending-up",
  CASH: "banknote",
  OTHER: "wallet",
};

export const ACCOUNT_ICON_OPTIONS = [
  { key: "wallet", label: "Dompet" },
  { key: "banknote", label: "Tunai" },
  { key: "coins", label: "Koin" },
  { key: "hand-coins", label: "Pinjaman / Piutang" },
  { key: "piggy-bank", label: "Tabungan" },
  { key: "credit-card", label: "Kartu" },
  { key: "briefcase", label: "Bisnis" },
  { key: "building-2", label: "Aset / Properti" },
  { key: "gem", label: "Emas / Perhiasan" },
  { key: "shield", label: "Dana Darurat" },
  { key: "key-round", label: "Brankas" },
  { key: "gift", label: "Hadiah / Voucher" },
  { key: "home", label: "Rumah" },
  { key: "car", label: "Kendaraan" },
  { key: "shopping-bag", label: "Belanja" },
  { key: "heart", label: "Keluarga" },
  { key: "star", label: "Prioritas" },
  { key: "sparkles", label: "Lainnya" },
];

export const CATEGORY_ICON_OPTIONS = [
  { key: "utensils", label: "Makan" },
  { key: "coffee", label: "Kopi & Minuman" },
  { key: "pizza", label: "Jajan & Camilan" },
  { key: "shopping-bag", label: "Belanja" },
  { key: "shopping-cart", label: "Kebutuhan Harian" },
  { key: "car", label: "Transportasi" },
  { key: "fuel", label: "Bensin / BBM" },
  { key: "bus", label: "Transport Umum" },
  { key: "plane", label: "Perjalanan" },
  { key: "home", label: "Rumah & Sewa" },
  { key: "zap", label: "Listrik & Tagihan" },
  { key: "wifi", label: "Internet & WiFi" },
  { key: "phone", label: "Pulsa & Paket Data" },
  { key: "heart-pulse", label: "Kesehatan" },
  { key: "pill", label: "Obat & Apotek" },
  { key: "dumbbell", label: "Olahraga" },
  { key: "film", label: "Hiburan & Film" },
  { key: "music", label: "Musik & Langganan" },
  { key: "gamepad-2", label: "Game" },
  { key: "book-open", label: "Buku & Bacaan" },
  { key: "graduation-cap", label: "Pendidikan" },
  { key: "shirt", label: "Fashion & Pakaian" },
  { key: "scissors", label: "Perawatan Diri" },
  { key: "paw-print", label: "Hewan Peliharaan" },
  { key: "baby", label: "Anak & Keluarga" },
  { key: "gift", label: "Hadiah & Donasi" },
  { key: "wrench", label: "Perbaikan & Servis" },
  { key: "briefcase", label: "Gaji & Pekerjaan" },
  { key: "laptop", label: "Freelance & Proyek" },
  { key: "trending-up", label: "Investasi & Dividen" },
  { key: "coins", label: "Uang & Kas" },
  { key: "hand-coins", label: "Piutang / Bagi Hasil" },
  { key: "piggy-bank", label: "Tabungan" },
  { key: "heart", label: "Sosial & Amal" },
  { key: "sparkles", label: "Khusus / Lainnya" },
  { key: "tag", label: "Umum" },
];

export const COLOR_SWATCHES = [
  "#10b981", // emerald
  "#059669", // dark emerald
  "#2563eb", // blue
  "#0ea5e9", // sky
  "#7c3aed", // violet
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#ef4444", // red
  "#f97316", // orange
  "#f59e0b", // amber
  "#eab308", // yellow
  "#06b6d4", // cyan
  "#64748b", // slate
];

export function DynamicIcon({
  name,
  className = "h-5 w-5",
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (name.startsWith("brand:")) {
    return <BrandLogo brandId={name.slice(6)} className={className} />;
  }
  const Icon = ICON_MAP[name] ?? Tag;
  return <Icon className={className} style={style} />;
}
