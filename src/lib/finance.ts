import type {
  Account,
  AccountWithBalance,
  Transaction,
} from "@/types/database";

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
