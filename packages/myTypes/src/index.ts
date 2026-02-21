/**
 * Shared types for the 42 monorepo.
 */

export type User = {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
};

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  error?: string;
};

export type AppConfig = {
  apiUrl: string;
  environment: "development" | "staging" | "production";
  version: string;
};
