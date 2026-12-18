export type SearchResultType = "ALL" | "PROJECT" | "TASK" | "ISSUE_KEY" | "EMPLOYEE";

export type SearchItemKind = "PROJECT" | "TASK" | "EMPLOYEE";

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
    projects: number;
    tasks: number;
    issueKeys: number;
    employees: number;
  };
}
