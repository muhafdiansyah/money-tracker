import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatIDR } from "@/lib/format";
import type { TransactionWithRelations } from "@/types/database";

interface ExportMeta {
  periodLabel: string;
  userName?: string;
  filterSummary?: string;
}

function getTypeLabel(tx: TransactionWithRelations): string {
  if (tx.type === "INCOME") return "Pemasukan";
  if (tx.type === "EXPENSE") return "Pengeluaran";
  return "Transfer";
}

function buildRows(transactions: TransactionWithRelations[]) {
  return transactions.map((tx) => {
    const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));
    const amt = Number(tx.amount);
    const totalOut = tx.type === "INCOME" ? amt : amt + fee;
    return {
      Tanggal: tx.date,
      Tipe: getTypeLabel(tx),
      Keterangan: tx.note?.trim() || tx.category?.name || "-",
      Kategori:
        tx.type === "TRANSFER" ? "Transfer" : tx.category?.name ?? "Tanpa kategori",
      "Sumber Dana": tx.account?.name ?? "-",
      "Tujuan Transfer": tx.to_account?.name ?? "-",
      Sifat:
        tx.type === "EXPENSE"
          ? tx.is_incidental
            ? "Insidental"
            : "Rutin"
          : "-",
      Nominal: amt,
      "Biaya Admin": fee,
      "Total Dampak": totalOut,
    };
  });
}

function computeTotals(transactions: TransactionWithRelations[]) {
  let income = 0;
  let expense = 0;
  let adminFees = 0;
  for (const tx of transactions) {
    const amt = Number(tx.amount);
    const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));
    adminFees += fee;
    if (tx.type === "INCOME") {
      income += amt;
    } else if (tx.type === "EXPENSE") {
      expense += amt + fee;
    } else if (tx.type === "TRANSFER") {
      expense += fee;
    }
  }
  return { income, expense, adminFees, net: income - expense };
}

function sanitizeFilename(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function exportTransactionsToXLSX(
  transactions: TransactionWithRelations[],
  meta: ExportMeta
) {
  const rows = buildRows(transactions);
  const totals = computeTotals(transactions);

  const summaryRows = [
    ["Laporan Transaksi DompetKu"],
    ["Periode", meta.periodLabel],
    ["Akun", meta.userName || "User"],
    ["Filter", meta.filterSummary || "Semua"],
    [],
    ["Total Pemasukan", totals.income],
    ["Total Pengeluaran (termasuk Biaya Admin)", totals.expense],
    ["Total Biaya Admin / Transfer", totals.adminFees],
    ["Selisih", totals.net],
    [],
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary["!cols"] = [{ wch: 38 }, { wch: 24 }];

  const wsData = XLSX.utils.json_to_sheet(rows);
  wsData["!cols"] = [
    { wch: 12 },
    { wch: 13 },
    { wch: 28 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan");
  XLSX.utils.book_append_sheet(wb, wsData, "Transaksi");

  const filename = `dompetku-transaksi-${sanitizeFilename(meta.periodLabel) || "export"}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function exportTransactionsToPDF(
  transactions: TransactionWithRelations[],
  meta: ExportMeta
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const totals = computeTotals(transactions);

  // Header
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text("DompetKu — Laporan Riwayat Transaksi", 14, 16);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Periode: ${meta.periodLabel}   |   Akun: ${meta.userName || "User"}   |   Filter: ${meta.filterSummary || "Semua"}`,
    14,
    22
  );

  // Ringkasan KPI
  doc.setFontSize(9);
  doc.setTextColor(22, 163, 74);
  doc.text(`Pemasukan: ${formatIDR(totals.income)}`, 14, 30);
  doc.setTextColor(220, 38, 38);
  doc.text(`Pengeluaran: ${formatIDR(totals.expense)}`, 78, 30);
  doc.setTextColor(100, 116, 139);
  doc.text(`Biaya Admin: ${formatIDR(totals.adminFees)}`, 148, 30);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Selisih: ${totals.net > 0 ? "+" : ""}${formatIDR(totals.net)}`,
    212,
    30
  );

  // Tabel
  const body = transactions.map((tx) => {
    const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));
    const amt = Number(tx.amount);
    return [
      tx.date,
      getTypeLabel(tx),
      tx.note?.trim() || tx.category?.name || "-",
      tx.type === "TRANSFER" ? "Transfer" : tx.category?.name ?? "Tanpa kategori",
      tx.type === "TRANSFER"
        ? `${tx.account?.name ?? "-"} -> ${tx.to_account?.name ?? "-"}`
        : tx.account?.name ?? "-",
      tx.type === "EXPENSE" ? (tx.is_incidental ? "Insidental" : "Rutin") : "-",
      formatIDR(amt),
      fee > 0 ? formatIDR(fee) : "-",
    ];
  });

  autoTable(doc, {
    startY: 35,
    head: [
      [
        "Tanggal",
        "Tipe",
        "Keterangan",
        "Kategori",
        "Sumber Dana",
        "Sifat",
        "Nominal",
        "Biaya Admin",
      ],
    ],
    body,
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      6: { halign: "right" },
      7: { halign: "right" },
    },
    margin: { left: 14, right: 14 },
  });

  const filename = `dompetku-transaksi-${sanitizeFilename(meta.periodLabel) || "export"}.pdf`;
  doc.save(filename);
}
