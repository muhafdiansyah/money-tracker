"use client";

import { useState } from "react";
import { Gem } from "lucide-react";
import type { AccountType } from "@/types/database";

export interface InstitutionPreset {
  id: string;
  name: string;
  shortName: string;
  type: Extract<AccountType, "BANK" | "EWALLET" | "INVESTMENT">;
  color: string;
  domain?: string;
}

export const INSTITUTION_PRESETS: InstitutionPreset[] = [
  // === BANK ===
  {
    id: "bca",
    name: "BCA",
    shortName: "BCA",
    type: "BANK",
    color: "#0060AF",
    domain: "bca.co.id",
  },
  {
    id: "mandiri",
    name: "Bank Mandiri",
    shortName: "MDR",
    type: "BANK",
    color: "#003D79",
    domain: "bankmandiri.co.id",
  },
  {
    id: "bri",
    name: "BRI",
    shortName: "BRI",
    type: "BANK",
    color: "#00529C",
    domain: "bri.co.id",
  },
  {
    id: "bni",
    name: "BNI",
    shortName: "BNI",
    type: "BANK",
    color: "#F15A23",
    domain: "bni.co.id",
  },
  {
    id: "bsi",
    name: "BSI",
    shortName: "BSI",
    type: "BANK",
    color: "#00A39D",
    domain: "bankbsi.co.id",
  },
  {
    id: "cimb",
    name: "CIMB Niaga",
    shortName: "CIMB",
    type: "BANK",
    color: "#790008",
    domain: "cimbniaga.co.id",
  },
  {
    id: "jago",
    name: "Bank Jago",
    shortName: "JAGO",
    type: "BANK",
    color: "#F59E0B",
    domain: "jago.com",
  },
  {
    id: "seabank",
    name: "SeaBank",
    shortName: "SEA",
    type: "BANK",
    color: "#EE4D2D",
    domain: "seabank.co.id",
  },
  {
    id: "blu",
    name: "blu by BCA",
    shortName: "blu",
    type: "BANK",
    color: "#00B4D8",
    domain: "bcadigital.co.id",
  },
  {
    id: "jenius",
    name: "Jenius",
    shortName: "JEN",
    type: "BANK",
    color: "#00AEEF",
    domain: "jenius.com",
  },
  {
    id: "permata",
    name: "PermataBank",
    shortName: "PRM",
    type: "BANK",
    color: "#00843D",
    domain: "permatabank.com",
  },
  {
    id: "danamon",
    name: "Danamon",
    shortName: "BDM",
    type: "BANK",
    color: "#F58220",
    domain: "danamon.co.id",
  },
  {
    id: "ocbc",
    name: "OCBC",
    shortName: "OCBC",
    type: "BANK",
    color: "#E31837",
    domain: "ocbc.id",
  },
  {
    id: "btn",
    name: "BTN",
    shortName: "BTN",
    type: "BANK",
    color: "#0055A5",
    domain: "btn.co.id",
  },
  {
    id: "allobank",
    name: "Allo Bank",
    shortName: "ALLO",
    type: "BANK",
    color: "#7C3AED",
    domain: "allobank.com",
  },
  {
    id: "wise",
    name: "Wise",
    shortName: "WIS",
    type: "BANK",
    color: "#163300",
    domain: "wise.com",
  },
  {
    id: "payoneer",
    name: "Payoneer",
    shortName: "PYN",
    type: "BANK",
    color: "#FF4800",
    domain: "payoneer.com",
  },

  // === E-WALLET ===
  {
    id: "gopay",
    name: "GoPay",
    shortName: "GP",
    type: "EWALLET",
    color: "#00AED6",
    domain: "gojek.com",
  },
  {
    id: "ovo",
    name: "OVO",
    shortName: "OVO",
    type: "EWALLET",
    color: "#4C3494",
    domain: "ovo.id",
  },
  {
    id: "dana",
    name: "DANA",
    shortName: "DANA",
    type: "EWALLET",
    color: "#118EEA",
    domain: "dana.id",
  },
  {
    id: "shopeepay",
    name: "ShopeePay",
    shortName: "SP",
    type: "EWALLET",
    color: "#EE4D2D",
    domain: "shopee.co.id",
  },
  {
    id: "linkaja",
    name: "LinkAja",
    shortName: "LA",
    type: "EWALLET",
    color: "#E82529",
    domain: "linkaja.id",
  },
  {
    id: "astrapay",
    name: "AstraPay",
    shortName: "APay",
    type: "EWALLET",
    color: "#00468C",
    domain: "astrapay.com",
  },
  {
    id: "isaku",
    name: "i.saku",
    shortName: "iSaku",
    type: "EWALLET",
    color: "#0066B3",
    domain: "i-saku.com",
  },
  {
    id: "paypal",
    name: "PayPal",
    shortName: "PP",
    type: "EWALLET",
    color: "#003087",
    domain: "paypal.com",
  },
  {
    id: "tiktokshop",
    name: "TikTok",
    shortName: "TTS",
    type: "EWALLET",
    color: "#111827",
    domain: "tiktok.com",
  },

  // === INVESTASI ===
  {
    id: "bibit",
    name: "Bibit",
    shortName: "BBT",
    type: "INVESTMENT",
    color: "#00AB6B",
    domain: "bibit.id",
  },
  {
    id: "stockbit",
    name: "Stockbit",
    shortName: "SB",
    type: "INVESTMENT",
    color: "#00AA5B",
    domain: "stockbit.com",
  },
  {
    id: "ajaib",
    name: "Ajaib",
    shortName: "AJB",
    type: "INVESTMENT",
    color: "#2563EB",
    domain: "ajaib.co.id",
  },
  {
    id: "bareksa",
    name: "Bareksa",
    shortName: "BRK",
    type: "INVESTMENT",
    color: "#16A34A",
    domain: "bareksa.com",
  },
  {
    id: "pluang",
    name: "Pluang",
    shortName: "PLG",
    type: "INVESTMENT",
    color: "#1D4ED8",
    domain: "pluang.com",
  },
  {
    id: "indodax",
    name: "Indodax",
    shortName: "IDX",
    type: "INVESTMENT",
    color: "#0284C7",
    domain: "indodax.com",
  },
  {
    id: "pintu",
    name: "Pintu",
    shortName: "PNT",
    type: "INVESTMENT",
    color: "#0F172A",
    domain: "pintu.co.id",
  },
  {
    id: "tokocrypto",
    name: "Tokocrypto",
    shortName: "TKO",
    type: "INVESTMENT",
    color: "#10B981",
    domain: "tokocrypto.com",
  },
  {
    id: "ipot",
    name: "IPOT",
    shortName: "IPOT",
    type: "INVESTMENT",
    color: "#7C3AED",
    domain: "indopremier.com",
  },
  {
    id: "tring",
    name: "Tring",
    shortName: "TRG",
    type: "INVESTMENT",
    color: "#008542",
    domain: "pegadaian.co.id",
  },
  {
    id: "emas-fisik",
    name: "Emas Fisik",
    shortName: "GLD",
    type: "INVESTMENT",
    color: "#D97706",
  },
];

export const INSTITUTION_MAP: Record<string, InstitutionPreset> =
  Object.fromEntries(INSTITUTION_PRESETS.map((p) => [p.id, p]));

export function getInstitutionsByType(type: AccountType): InstitutionPreset[] {
  return INSTITUTION_PRESETS.filter((p) => p.type === type);
}

export function BrandLogo({
  brandId,
  className = "h-5 w-5",
}: {
  brandId: string;
  className?: string;
}) {
  // Backward-compatibility jika akun lama masih menyimpan brand:pegadaian
  const normalizedId = brandId === "pegadaian" ? "tring" : brandId;
  const preset = INSTITUTION_MAP[normalizedId];
  const [imgFailed, setImgFailed] = useState(false);

  if (!preset) return null;

  if (preset.id === "emas-fisik" || !preset.domain) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-md text-white ${className}`}
        style={{ backgroundColor: preset.color }}
      >
        <Gem className="h-3.5 w-3.5" strokeWidth={1.9} />
      </span>
    );
  }

  if (imgFailed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-md font-mono text-[8.5px] font-bold leading-none tracking-tight text-white ${className}`}
        style={{ backgroundColor: preset.color }}
      >
        {preset.shortName.slice(0, 3)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(
        preset.domain
      )}&sz=128`}
      alt={preset.name}
      loading="lazy"
      decoding="async"
      onLoad={(e) => {
        // Google mengembalikan globe generik 16x16 jika favicon domain tidak ditemukan
        if (e.currentTarget.naturalWidth <= 16) {
          setImgFailed(true);
        }
      }}
      onError={() => setImgFailed(true)}
      className={`shrink-0 rounded-md bg-white object-contain p-[1.5px] ${className}`}
    />
  );
}
