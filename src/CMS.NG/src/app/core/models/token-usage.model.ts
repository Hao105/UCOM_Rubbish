/** One row of the admin daily rollup (GET-shaped response of POST api/token-usage/query). */
export interface TokenUsageDailyRow {
  userId: string;
  usageDate: string;
  project: string;
  model: string;
  tokensIn: number;
  cacheWrite5mTokens: number;
  cacheWrite1hTokens: number;
  cacheReadTokens: number;
  tokensOut: number;
  costUsd: number;
}

/** Admin query body. Unset filters are null; dates are 'yyyy-MM-dd'. */
export interface TokenUsageQuery {
  userId: string | null;
  usageDateFrom: string | null;
  usageDateTo: string | null;
  project: string | null;
  model: string | null;
}
