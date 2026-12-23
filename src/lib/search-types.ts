export type SearchResultType =
  | "ALL"
  | "CUSTOMER"
  | "BRANCH"
  | "PROJECT"
  | "TASK"
  | "ISSUE_KEY"
  | "EMPLOYEE";

export type SearchItemKind =
  | "CUSTOMER"
  | "BRANCH"
  | "PROJECT"
  | "TASK"
  | "EMPLOYEE";

export interface GlobalSearchItem {
  id: string;
  kind: SearchItemKind;
  title: string;
  subtitle: string;
  badge: string;
  meta: string | null;
  href: string;
  updatedAt: string;
}

export interface GlobalSearchResponse {
  query: string;
  type: SearchResultType;
  items: GlobalSearchItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: {
    customers: number;
    branches: number;
    projects: number;
    tasks: number;
    issueKeys: number;
    employees: number;
  };
}
