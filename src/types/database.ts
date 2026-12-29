export type AccountType = "BANK" | "EWALLET" | "INVESTMENT" | "CASH" | "OTHER";
export type CategoryType = "INCOME" | "EXPENSE";
export type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER";

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  initial_balance: number;
  color: string;
  icon: string;
  is_archived: boolean;
  created_at: string;
}

export interface AccountWithBalance extends Account {
  current_balance: number;
  transaction_count: number;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  category_id: string | null;
  account_id: string;
  to_account_id: string | null;
  note: string;
  is_incidental?: boolean;
  admin_fee?: number;
  created_at: string;
}

export interface TransactionWithRelations extends Transaction {
  category: Pick<Category, "id" | "name" | "type" | "color" | "icon"> | null;
  account: Pick<Account, "id" | "name" | "type" | "color" | "icon"> | null;
  to_account: Pick<Account, "id" | "name" | "type" | "color" | "icon"> | null;
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  BANK: "Bank",
  EWALLET: "E-Wallet",
  INVESTMENT: "Investasi",
  CASH: "Tunai",
  OTHER: "Lainnya",
};
