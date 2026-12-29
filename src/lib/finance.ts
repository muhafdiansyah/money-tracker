import type {
  Account,
  AccountWithBalance,
  Transaction,
} from "@/types/database";
import { formatMonthLabel, shiftMonth } from "@/lib/format";

export type TransactionSummaryRow = Pick<
  Transaction,
  | "type"
  | "amount"
  | "date"
  | "account_id"
  | "to_account_id"
  | "is_incidental"
  | "admin_fee"
>;

export interface MonthlyTrendPoint {
  month: string; // YYYY-MM
  label: string; // e.g., "Des 26"
  fullLabel: string; // e.g., "Desember 2026"
  income: number;
  expense: number; // rutin + insidental + biaya admin
  routineExpense: number; // di luar insidental (termasuk biaya admin rutin/transfer)
  incidentalExpense: number; // khusus / insidental
  balance: number;
}

export function computeAccountsWithBalances(
  accounts: Account[],
  transactions: Pick<
    Transaction,
    "type" | "amount" | "account_id" | "to_account_id" | "admin_fee"
  >[]
): AccountWithBalance[] {
  const deltaMap = new Map<string, number>();
  const countMap = new Map<string, number>();

  for (const tx of transactions) {
    const amt = Number(tx.amount);
    const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));
    countMap.set(tx.account_id, (countMap.get(tx.account_id) ?? 0) + 1);

    if (tx.type === "INCOME") {
      deltaMap.set(tx.account_id, (deltaMap.get(tx.account_id) ?? 0) + amt);
    } else if (tx.type === "EXPENSE") {
      deltaMap.set(
        tx.account_id,
        (deltaMap.get(tx.account_id) ?? 0) - (amt + fee)
      );
    } else if (tx.type === "TRANSFER") {
      deltaMap.set(
        tx.account_id,
        (deltaMap.get(tx.account_id) ?? 0) - (amt + fee)
      );
      if (tx.to_account_id) {
        countMap.set(
          tx.to_account_id,
          (countMap.get(tx.to_account_id) ?? 0) + 1
        );
        deltaMap.set(
          tx.to_account_id,
          (deltaMap.get(tx.to_account_id) ?? 0) + amt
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
 * Menghitung tren bulanan (Pemasukan, Pengeluaran Rutin & Insidental,
 * biaya admin, dan Jumlah Saldo kumulatif) selama `monthsCount` bulan hingga `anchorMonth`.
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
  const routineExpenseByMonth = new Map<string, number>();
  const incidentalExpenseByMonth = new Map<string, number>();
  const activeDeltaByMonth = new Map<string, number>();
  let priorActiveDelta = 0;

  for (const tx of transactions) {
    if (!tx.date) continue;
    const txMonth = tx.date.slice(0, 7);
    const amt = Number(tx.amount);
    const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));

    if (tx.type === "INCOME") {
      incomeByMonth.set(txMonth, (incomeByMonth.get(txMonth) ?? 0) + amt);
    } else if (tx.type === "EXPENSE") {
      if (tx.is_incidental) {
        incidentalExpenseByMonth.set(
          txMonth,
          (incidentalExpenseByMonth.get(txMonth) ?? 0) + amt + fee
        );
      } else {
        routineExpenseByMonth.set(
          txMonth,
          (routineExpenseByMonth.get(txMonth) ?? 0) + amt + fee
        );
      }
    } else if (tx.type === "TRANSFER" && fee > 0) {
      // Biaya admin transfer dihitung sebagai pengeluaran rutin
      routineExpenseByMonth.set(
        txMonth,
        (routineExpenseByMonth.get(txMonth) ?? 0) + fee
      );
    }

    let activeDelta = 0;
    const fromActive = activeAccountIds.has(tx.account_id);
    const toActive = tx.to_account_id
      ? activeAccountIds.has(tx.to_account_id)
      : false;

    if (tx.type === "INCOME" && fromActive) {
      activeDelta = amt;
    } else if (tx.type === "EXPENSE" && fromActive) {
      activeDelta = -(amt + fee);
    } else if (tx.type === "TRANSFER") {
      if (fromActive) activeDelta -= fee;
      if (fromActive && !toActive) activeDelta -= amt;
      else if (!fromActive && toActive) activeDelta += amt;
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
    const routineExpense = routineExpenseByMonth.get(m) ?? 0;
    const incidentalExpense = incidentalExpenseByMonth.get(m) ?? 0;
    const fullLabel = formatMonthLabel(m);
    const shortLabel = `${fullLabel.slice(0, 3)} ${m.slice(2, 4)}`;

    return {
      month: m,
      label: shortLabel,
      fullLabel,
      income: incomeByMonth.get(m) ?? 0,
      expense: routineExpense + incidentalExpense,
      routineExpense,
      incidentalExpense,
      balance: runningBalance,
    };
  });
}

/** Menghitung jumlah bulan dari transaksi paling awal hingga `anchorMonth`. */
export function getMonthsSpan(
  transactions: Pick<Transaction, "date">[],
  anchorMonth: string
): number {
  let earliest = anchorMonth;
  for (const tx of transactions) {
    if (!tx.date) continue;
    const m = tx.date.slice(0, 7);
    if (m < earliest) earliest = m;
  }
  const [ey, em] = earliest.split("-").map(Number);
  const [ay, am] = anchorMonth.split("-").map(Number);
  return Math.max(1, (ay - ey) * 12 + (am - em) + 1);
}
