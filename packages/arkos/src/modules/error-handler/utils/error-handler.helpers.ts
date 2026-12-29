import { pascalCase } from "../../../utils/helpers/change-case.helpers";
import AppError from "./app-error";

function getDriverAdapterCause(err: any): Record<string, any> | null {
  if (err?.name === "DriverAdapterError") return err?.cause ?? null;
  return err?.meta?.driverAdapterError?.cause ?? null;
}

function resolveConstraint(err: any): string | string[] | undefined {
  const constraint = getDriverAdapterCause(err)?.constraint;

  if (!constraint) return undefined;

  return constraint.fields ?? constraint.index;
}

export function handleJWTError() {
  return new AppError("Invalid token. Please log in again!", 401);
}

export function handleJWTExpired() {
  return new AppError("Your token has expired, Please log again!", 401);
}

export function handlePrismaClientValidationError(err: AppError) {
  const message =
    err?.message?.split("\n")[err?.message?.split("\n").length - 1] ||
    "Invalid query arguments";
  return new AppError(
    message.split(". Did you")[0],
    400,
    "InvalidQueryArgument"
  );
}

export function handleAuthenticationError(_: AppError) {
  const message =
    "Authentication failed against the database server. Please check your credentials.";
  return new AppError(message, 401);
}

export function handleServerNotReachableError(_: AppError) {
  const message =
    "The database server is not reachable. Verify your connection string or ensure the server is online.";
  return new AppError(message, 503);
}

export function handleConnectionTimeoutError(_: AppError) {
  const message =
    "Connection to the database timed out. Please check server performance or network connectivity.";
  return new AppError(message, 504);
}

export function handleDatabaseNotFoundError(_: AppError) {
  const message = "The specified database does not exist on the server.";
  return new AppError(message, 404);
}

export function handleFieldValueTooLargeError(err: AppError) {
  const fieldName = (err?.meta as any)?.field_name;
  const field =
    fieldName !== undefined
      ? fieldName
      : getDriverAdapterCause(err)?.column;
  const message = `The value for the field "${field}" is too large. Please provide a smaller value.`;
  return new AppError(message, 400);
}

export function handleRecordNotFoundError(_: AppError) {
  const message =
    "No record found for the given query. Ensure the query parameters are correct.";
  return new AppError(message, 404);
}

export function handleUniqueConstraintError(err: any) {
  const field =
    err?.meta?.target || resolveConstraint(err) || "unknown";
  const message = `Duplicate unique field(s) ${Array.isArray(field) ? field.map((f) => `'${f}'`).join(", ") : `'${field}'`}`;
  return new AppError(message, 409, "DuplicateRecords");
}

function firstConstraintValue(value: any): any {
  if (value && typeof value === "object" && !Array.isArray(value))
    return value.fields ?? value.index ?? value.name ?? value.constraint;
  return value;
}

function resolveForeignKeyTarget(err: any): string | undefined {
  const adapterConstraint = getDriverAdapterCause(err)?.constraint;
  const raw = firstConstraintValue(
    err?.meta?.constraint ??
      err?.meta?.field_name ??
      adapterConstraint?.index ??
      adapterConstraint?.fields ??
      err?.meta?.target
  );

  if (raw === undefined || raw === null) return undefined;

  const names = (Array.isArray(raw) ? raw : [raw])
    .map((name) =>
      String(name)
        .replace(/\s*\(index\)\s*$/i, "")
        .trim()
    )
    .filter(Boolean);

  return names.length
    ? names.map((name) => `"${name}"`).join(", ")
    : undefined;
}

function resolveForeignKeyOperation(
  err: any,
  operationOrRequest?: string | { method?: string }
): string | undefined {
  let operation: string | undefined;

  if (typeof operationOrRequest === "string") operation = operationOrRequest;
  else if (
    operationOrRequest &&
    typeof operationOrRequest === "object" &&
    typeof operationOrRequest.method === "string"
  )
    operation = operationOrRequest.method;

  if (!operation) operation = err?.meta?.operation || err?.operation;

  if (!operation && typeof err?.message === "string") {
    const match = err.message.match(
      /prisma(?:\.[\w$]+)+\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/i
    );
    if (match) operation = match[1];
  }

  if (
    !operation &&
    getDriverAdapterCause(err)?.kind === "RestrictViolation"
  )
    operation = "delete";

  return operation?.toLowerCase();
}

export function handleForeignKeyConstraintError(
  err: any,
  operationOrRequest?: string | { method?: string }
) {
  const operation = resolveForeignKeyOperation(err, operationOrRequest);
  const target = resolveForeignKeyTarget(err);
  const isDelete =
    operation?.includes("delete") ||
    getDriverAdapterCause(err)?.kind === "RestrictViolation";

  if (isDelete) {
    const message = target
      ? `Cannot delete this record because it is still referenced by ${target}.`
      : "Cannot delete this record because it is still referenced by other records.";
    return new AppError(message, 409, "RecordStillReferenced");
  }

  const message = target
    ? `Foreign key constraint violation on ${target}. Ensure that the referenced record exists.`
    : "Foreign key constraint violation. Ensure that the referenced record exists.";
  return new AppError(message, 409, "ForeignKeyViolation");
}

export function handleConstraintFailedError(err: AppError) {
  const constraint =
    err?.meta?.constraint || resolveConstraint(err) || "unknown constraint";
  const message = `A database constraint "${constraint}" failed. Please review your input data.`;
  return new AppError(message, 400);
}

export function handleSchemaCreationFailedError(_: AppError) {
  const message =
    "Failed to create the database schema. Verify the schema definition and try again.";
  return new AppError(message, 500);
}

export function handleMigrationAlreadyAppliedError(err: AppError) {
  const migrationName = err?.meta?.migration || "unknown migration";
  const message = `The migration "${migrationName}" has already been applied to the database.`;
  return new AppError(message, 409);
}

export function handleMigrationScriptFailedError(err: AppError) {
  const migrationName = err?.meta?.migration || "unknown migration";
  const message = `The migration script "${migrationName}" failed. Review the script and resolve any issues.`;
  return new AppError(message, 500);
}

export function handleVersionMismatchError(_: AppError) {
  const message = `Version mismatch: The database schema and migration versions are inconsistent. Please check and resolve this issue.`;
  return new AppError(message, 400);
}

export function handleNonExistingRecord(err: {
  meta?: Record<string, any>;
  [x: string]: any;
}) {
  const cause = err?.meta?.cause;

  const model =
    (cause ? cause.split("No '")?.[1]?.split?.("'")?.[0] : "") ||
    err?.meta?.model ||
    "";

  const message =
    cause ||
    (model
      ? `No '${model}' record was found for the requested operation`
      : `Operation could not be completed as some required record was not found`);

  return new AppError(
    message,
    model ? 400 : 404,
    `${model ? "Inline" : ""}${pascalCase(model || "")}RecordNotFound`
  );
}

export function handleDriverAdapterError(
  err: any,
  operationOrRequest?: string | { method?: string }
): AppError | null {
  const kind = getDriverAdapterCause(err)?.kind;

  switch (kind) {
    case "UniqueConstraintViolation":
      return handleUniqueConstraintError(err);
    case "ForeignKeyConstraintViolation":
      return handleForeignKeyConstraintError(err, operationOrRequest);
    case "RestrictViolation":
      return handleForeignKeyConstraintError(err, "delete");
    case "NullConstraintViolation":
      return handleConstraintFailedError(err);
    case "LengthMismatch":
      return handleFieldValueTooLargeError(err);
    case "AuthenticationFailed":
      return handleAuthenticationError(err);
    case "DatabaseNotReachable":
      return handleServerNotReachableError(err);
    case "DatabaseDoesNotExist":
      return handleDatabaseNotFoundError(err);
    case "SocketTimeout":
      return handleConnectionTimeoutError(err);
    case "TransactionWriteConflict":
      return new AppError(
        "The transaction failed due to a write conflict or a deadlock. Please retry.",
        409
      );
    default:
      return null;
  }
}

export function handlePrismaClientInitializationError(_: any) {
  return new AppError(
    "Service temporarily unavailable",
    503,
    "ServiceUnavailable",
    {}
  );
}
