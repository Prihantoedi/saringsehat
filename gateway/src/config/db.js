import { Pool } from "pg";

export function createPool(databaseUrl) {
  return new Pool({ connectionString: databaseUrl });
}