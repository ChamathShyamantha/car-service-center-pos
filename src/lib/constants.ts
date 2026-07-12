// Central home for the enum-like string values used across the app.

export const CUSTOMER_TYPES = ["individual", "business"] as const;

export const EMPLOYEE_ROLES = [
  "Admin",
  "Manager",
  "Cashier",
  "Mechanic",
  "InventoryClerk",
] as const;
export type EmployeeRole = (typeof EMPLOYEE_ROLES)[number];

export const PAYMENT_METHODS = ["cash", "card", "bank", "wallet", "credit"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  bank: "Bank Transfer",
  wallet: "Mobile Wallet",
  credit: "On Account",
};

// Job card status flow (spec §2.2)
export const JOB_STATUSES = [
  "Received",
  "Diagnosing",
  "AwaitingApproval",
  "InProgress",
  "Ready",
  "Delivered",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const JOB_STATUS_LABELS: Record<string, string> = {
  Received: "Received",
  Diagnosing: "Diagnosing",
  AwaitingApproval: "Awaiting Approval",
  InProgress: "In Progress",
  Ready: "Ready",
  Delivered: "Delivered",
};

// Tone used for status badges — maps to badge color helpers
export const JOB_STATUS_TONE: Record<string, string> = {
  Received: "muted",
  Diagnosing: "info",
  AwaitingApproval: "warning",
  InProgress: "info",
  Ready: "success",
  Delivered: "muted",
};

export const PRICE_LEVELS = [
  { key: "retailPrice", label: "Retail" },
  { key: "wholesalePrice", label: "Wholesale" },
  { key: "tradePrice", label: "Trade" },
] as const;
export type PriceLevelKey = (typeof PRICE_LEVELS)[number]["key"];

export const RETURN_REASONS = [
  "Defective",
  "Wrong part",
  "Customer changed mind",
  "Warranty",
  "Other",
] as const;
