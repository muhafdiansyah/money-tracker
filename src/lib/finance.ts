import type {
  Account,
  AccountWithBalance,
  Transaction,
} from "@/types/database";
import { formatMonthLabel, shiftMonth } from "@/lib/format";

export type TransactionSummaryRow = Pick<
  Transaction,
  "type" | "amount" | "date" | "account_id" | "to_account_id"
>;

export interface MonthlyTrendPoint {
  month: string; // YYYY-MM
  label: string; // e.g., "Des 26"
  fullLabel: string; // e.g., "Desember 2026"
  income: number;
  expense: number;
  balance: number;
}

export function computeAccountsWithBalances(
  accounts: Account[],
  transactions: Pick<
    Transaction,
    "type" | "amount" | "account_id" | "to_account_id"
  >[]
): AccountWithBalance[] {
  const deltaMap = new Map<string, number>();
  const countMap = new Map<string, number>();

  for (const tx of transactions) {
    countMap.set(tx.account_id, (countMap.get(tx.account_id) ?? 0) + 1);

    if (tx.type === "INCOME") {
      deltaMap.set(
        tx.account_id,
        (deltaMap.get(tx.account_id) ?? 0) + Number(tx.amount)
      );
    } else if (tx.type === "EXPENSE") {
      deltaMap.set(
        tx.account_id,
        (deltaMap.get(tx.account_id) ?? 0) - Number(tx.amount)
      );
    } else if (tx.type === "TRANSFER") {
      deltaMap.set(
        tx.account_id,
        (deltaMap.get(tx.account_id) ?? 0) - Number(tx.amount)
      );
      if (tx.to_account_id) {
        countMap.set(
          tx.to_account_id,
          (countMap.get(tx.to_account_id) ?? 0) + 1
        );
        deltaMap.set(
          tx.to_account_id,
          (deltaMap.get(tx.to_account_id) ?? 0) + Number(tx.amount)
        );
      }
    }
  }

  return accounts.map((acc) => ({
    ...acc,
    initial_balance: Number(acc.initial_balance),
    current_balance: Number(acc.initial_balance) + (deltaMap.get(acc.id) ?? 0),
    transaction_count: countMap.get(acc.id) ?? 0,
  }));
}

/**
 * Menghitung tren bulanan (Pemasukan, Pengeluaran, dan Jumlah Saldo kumulatif)
 * selama `monthsCount` bulan hingga `anchorMonth` (YYYY-MM).
 */
export function computeMonthlyTrends(
  accounts: AccountWithBalance[],
  transactions: TransactionSummaryRow[],
  anchorMonth: string,
  monthsCount = 6
): MonthlyTrendPoint[] {
  const activeAccountIds = new Set(
    accounts.filter((a) => !a.is_archived).map((a) => a.id)
  );
  const baseInitialBalance = accounts
    .filter((a) => !a.is_archived)
    .reduce((sum, a) => sum + Number(a.initial_balance), 0);

  const months: string[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    months.push(shiftMonth(anchorMonth, -i));
  }
  const firstMonth = months[0];

  const incomeByMonth = new Map<string, number>();
  const expenseByMonth = new Map<string, number>();
  const activeDeltaByMonth = new Map<string, number>();
  let priorActiveDelta = 0;

  for (const tx of transactions) {
    if (!tx.date) continue;
    const txMonth = tx.date.slice(0, 7);
    const amt = Number(tx.amount);

    if (tx.type === "INCOME") {
      incomeByMonth.set(txMonth, (incomeByMonth.get(txMonth) ?? 0) + amt);
    } else if (tx.type === "EXPENSE") {
      expenseByMonth.set(txMonth, (expenseByMonth.get(txMonth) ?? 0) + amt);
    }

    // Hitung dampak transaksi terhadap total saldo akun aktif
    let activeDelta = 0;
    const fromActive = activeAccountIds.has(tx.account_id);
    const toActive = tx.to_account_id
      ? activeAccountIds.has(tx.to_account_id)
      : false;

    if (tx.type === "INCOME" && fromActive) {
      activeDelta = amt;
    } else if (tx.type === "EXPENSE" && fromActive) {
      activeDelta = -amt;
    } else if (tx.type === "TRANSFER") {
      if (fromActive && !toActive) activeDelta = -amt;
      else if (!fromActive && toActive) activeDelta = amt;
    }

    if (activeDelta !== 0) {
      if (txMonth < firstMonth) {
        priorActiveDelta += activeDelta;
      } else {
        activeDeltaByMonth.set(
          txMonth,
          (activeDeltaByMonth.get(txMonth) ?? 0) + activeDelta
        );
      }
    }
  }

  let runningBalance = baseInitialBalance + priorActiveDelta;

  return months.map((m) => {
    runningBalance += activeDeltaByMonth.get(m) ?? 0;
    const fullLabel = formatMonthLabel(m);
    const shortLabel = `${fullLabel.slice(0, 3)} ${m.slice(2, 4)}`;

    return {
      month: m,
      label: shortLabel,
      fullLabel,
      income: incomeByMonth.get(m) ?? 0,
      expense: expenseByMonth.get(m) ?? 0,
      balance: runningBalance,
    };
  });
}
