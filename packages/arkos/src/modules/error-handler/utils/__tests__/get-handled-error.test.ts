import { getHandledError } from "../get-handled-error";

describe("getHandledError foreign key errors", () => {
  it("preserves the delete operation from the Prisma error message", () => {
    const err = {
      name: "PrismaClientKnownRequestError",
      code: "P2003",
      message:
        "Invalid `prisma.product.delete()` invocation:\n\nForeign key constraint violated on the constraint: `inventory-item-metrics_itemId_fkey`",
      meta: {
        modelName: "Product",
        constraint: "inventory-item-metrics_itemId_fkey",
      },
    };

    const result = getHandledError(err);

    expect(result.statusCode).toBe(409);
    expect(result.code).toBe("RecordStillReferenced");
    expect(result.message).toBe(
      'Cannot delete this record because it is still referenced by "inventory-item-metrics_itemId_fkey".'
    );
  });

  it("uses a DELETE request for an adapter violation without error text", () => {
    const err = {
      name: "DriverAdapterError",
      cause: {
        kind: "ForeignKeyConstraintViolation",
        constraint: { index: "inventory-item-metrics_itemId_fkey" },
      },
    };

    const result = getHandledError(err, { method: "DELETE" });

    expect(result.code).toBe("RecordStillReferenced");
    expect(result.message).toBe(
      'Cannot delete this record because it is still referenced by "inventory-item-metrics_itemId_fkey".'
    );
  });
});
