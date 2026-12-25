import {
  Banknote,
  Briefcase,
  Building2,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Film,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PiggyBank,
  Plane,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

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
  briefcase: Briefcase,
  laptop: Laptop,
  gift: Gift,
  utensils: Utensils,
  coffee: Coffee,
  car: Car,
  "shopping-bag": ShoppingBag,
  zap: Zap,
  "heart-pulse": HeartPulse,
  film: Film,
  "graduation-cap": GraduationCap,
  home: Home,
  plane: Plane,
  shirt: Shirt,
  "gamepad-2": Gamepad2,
  sparkles: Sparkles,
  tag: Tag,
};

export const ACCOUNT_ICON_OPTIONS = [
  { key: "landmark", label: "Bank" },
  { key: "smartphone", label: "E-Wallet" },
  { key: "trending-up", label: "Investasi" },
  { key: "banknote", label: "Tunai" },
  { key: "wallet", label: "Dompet" },
  { key: "credit-card", label: "Kartu" },
  { key: "piggy-bank", label: "Tabungan" },
  { key: "building-2", label: "Aset" },
];

export const CATEGORY_ICON_OPTIONS = [
  { key: "utensils", label: "Makan" },
  { key: "coffee", label: "Kopi" },
  { key: "car", label: "Transport" },
  { key: "shopping-bag", label: "Belanja" },
  { key: "zap", label: "Tagihan" },
  { key: "home", label: "Rumah" },
  { key: "heart-pulse", label: "Kesehatan" },
  { key: "film", label: "Hiburan" },
  { key: "graduation-cap", label: "Pendidikan" },
  { key: "plane", label: "Travel" },
  { key: "shirt", label: "Fashion" },
  { key: "gamepad-2", label: "Game" },
  { key: "briefcase", label: "Gaji" },
  { key: "laptop", label: "Freelance" },
  { key: "gift", label: "Bonus" },
  { key: "trending-up", label: "Investasi" },
  { key: "coins", label: "Uang" },
  { key: "sparkles", label: "Lainnya" },
  { key: "tag", label: "Label" },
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
  const Icon = ICON_MAP[name] ?? Tag;
  return <Icon className={className} style={style} />;
}
