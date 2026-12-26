import {
  describeDatabaseError,
  getErrorCode,
  isDatabaseConnectionError,
  isMissingSchemaError,
} from "@/lib/prisma-errors";

describe("Phase 1: Prisma error classification", () => {
  test("isMissingSchemaError returns true ONLY for P2021 and P2022", () => {
    expect(isMissingSchemaError({ code: "P2021" })).toBe(true);
    expect(isMissingSchemaError({ code: "P2022" })).toBe(true);
    expect(isMissingSchemaError({ cause: { code: "P2021" } })).toBe(true);

    // Must NOT match generic messages or connection/query failures
    expect(isMissingSchemaError(new Error("relation does not exist"))).toBe(false);
    expect(isMissingSchemaError(new Error("File does not exist"))).toBe(false);
    expect(isMissingSchemaError({ code: "P1001", message: "Can't reach database server" })).toBe(false);
    expect(isMissingSchemaError({ code: "P1000", message: "Authentication failed" })).toBe(false);
    expect(isMissingSchemaError({ code: "P2025", message: "Record not found" })).toBe(false);
    expect(isMissingSchemaError(null)).toBe(false);
  });

  test("isDatabaseConnectionError identifies connectivity failures", () => {
    expect(isDatabaseConnectionError({ code: "P1001" })).toBe(true);
    expect(isDatabaseConnectionError({ code: "P1002" })).toBe(true);
    expect(isDatabaseConnectionError({ code: "ECONNREFUSED" })).toBe(true);
    expect(isDatabaseConnectionError(new Error("Can't reach database server at 127.0.0.1:5433"))).toBe(true);
    expect(isDatabaseConnectionError({ code: "P2021" })).toBe(false);
  });

  test("getErrorCode reads top-level or nested cause code", () => {
    expect(getErrorCode({ code: "P2022" })).toBe("P2022");
    expect(getErrorCode({ cause: { code: "ECONNREFUSED" } })).toBe("ECONNREFUSED");
    expect(getErrorCode(new Error("plain"))).toBe("");
  });

  test("describeDatabaseError produces actionable messages without leaking secrets", () => {
    const authErr = describeDatabaseError({ code: "P1000", message: "postgres://user:supersecret@host" }, "Overview");
    expect(authErr).toContain("P1000");
    expect(authErr).not.toContain("supersecret");

    const connErr = describeDatabaseError({ code: "P1001" }, "Overview");
    expect(connErr).toMatch(/Cannot connect to the database/i);

    const migErr = describeDatabaseError({ code: "P2021" });
    expect(migErr).toMatch(/missing a required table or column/i);

    const genericErr = describeDatabaseError(new Error("syntax error"));
    expect(genericErr).toMatch(/query failed/i);
  });
});
