import { NextFunction, Request, Response } from "express";
import {
  PrismaQueryOptions,
  ArkosNextFunction,
  ArkosRequest,
  ArkosRequestHandler,
  ArkosResponse,
  AuthPrismaQueryOptions,
} from "../../types";
import { getArkosConfig } from "../../server";
import deepmerge from "../../utils/helpers/deepmerge.helper";
import {
  AppError,
  BadRequestError,
  catchAsync,
} from "../../exports/error-handler";
import validateDto from "../../utils/validate-dto";
import validateSchema from "../../utils/validate-schema";
import { ClassConstructor } from "class-transformer";
import { ValidatorOptions } from "class-validator";
import { resolvePrismaQueryOptions } from "./utils/helpers/base.middlewares.helpers";
import { ArkosRouteConfig } from "../../utils/arkos-router/types";
import { capitalize } from "../../utils/helpers/text.helpers";
import errorPrettifier from "./utils/error-prettifier";
import { lenientDecode } from "../../utils/helpers/url-helpers";
import { pascalCase } from "../../exports/utils";
import validationManager from "../../types/validation/validation-manager";
import { ZodType } from "zod";
import { isZodSchema } from "../../utils/dynamic-loader";

export function callNext(_: Request, _1: Response, next: NextFunction) {
  next();
}

/**
 * Deep comparison helper for objects
 */
function deepEqual(a: any, b: any): boolean {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a !== "object" || typeof b !== "object") return a === b;

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);

  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    if (!keysB.includes(key)) return false;
    if (!deepEqual(a[key], b[key])) return false;
  }

  return true;
}

/**
 * Sends response with backward compatibility support
 * Compares current values against original values to detect middleware changes
 * If values were modified by subsequent middleware, use the modified version
 */
export function sendResponse(req: ArkosRequest, res: ArkosResponse) {
  let responseData;
  let responseStatus;

  const originalData = (res as any).originalData;
  const originalStatus = (res as any).originalStatus;

  const currentReqData = req.responseData;
  const currentReqStatus = req.responseStatus;
  const currentLocalsData = res.locals?.data;
  const currentLocalsStatus = res.locals?.status;

  if (
    currentReqData !== undefined &&
    !deepEqual(currentReqData, originalData)
  ) {
    responseData = currentReqData;
  } else if (
    currentLocalsData !== undefined &&
    !deepEqual(currentLocalsData, originalData)
  ) {
    responseData = currentLocalsData;
  } else if (originalData !== undefined) {
    responseData = originalData;
  } else {
    responseData = currentReqData ?? currentLocalsData;
  }

  if (currentReqStatus !== undefined && currentReqStatus !== originalStatus) {
    responseStatus = currentReqStatus;
  } else if (
    currentLocalsStatus !== undefined &&
    currentLocalsStatus !== originalStatus
  ) {
    responseStatus = currentLocalsStatus;
  } else if (originalStatus !== undefined) {
    responseStatus = originalStatus;
  } else {
    responseStatus = currentReqStatus ?? currentLocalsStatus;
  }

  // Send response

  if (Number(responseStatus) === 204) {
    res.status(Number(responseStatus)).send();
  } else if (
    (responseData !== undefined || responseData !== null) &&
    responseStatus
  ) {
    res.status(Number(responseStatus)).json(responseData);
  } else if (
    Number(responseStatus) &&
    (responseData === undefined || responseData === null)
  ) {
    res.status(Number(responseStatus)).send();
  } else {
    res.status(500).json({
      message: "No status or data attached to the response",
    });
  }
}

/**
 * Type representing all possible actions that can be performed on a controller
 * Combines both standard CRUD operations and auth-specific operations
 */
export type ControllerActions =
  | keyof PrismaQueryOptions<any>
  | keyof Omit<AuthPrismaQueryOptions<any>, keyof PrismaQueryOptions<any>>;

/**
 * Middleware to add Prisma query options to the request's query parameters.
 *
 * @template T - The type of the Prisma model.
 * @param {PrismaQueryOptions<T> | AuthPrismaQueryOptions<T>} prismaQueryOptions - The Prisma query options to attach.
 * @param {ControllerActions} action - The controller action to apply.
 * @returns A middleware function that attaches the query options to the request.
 */
export function addPrismaQueryOptionsToRequest<T extends Record<string, any>>(
  prismaQueryOptions: PrismaQueryOptions<T> | AuthPrismaQueryOptions<T>,
  action: ControllerActions,
) {
  return (req: ArkosRequest, _: ArkosResponse, next: NextFunction) => {
    const configs = getArkosConfig();

    const resolvedOptions = resolvePrismaQueryOptions(
      prismaQueryOptions,
      action,
    );

    const requestQueryOptions = configs?.request?.parameters
      ?.allowDangerousPrismaQueryOptions
      ? JSON.parse((req.query?.prismaQueryOptions as string) || "{}")
      : {};

    req.prismaQueryOptions = deepmerge(resolvedOptions, requestQueryOptions);

    next();
  };
}

/**
 * Logs request events with colored text such as errors, requests responses.
 *
 */
export function handleRequestLogs(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const startTime = Date.now();

  const methodColors = {
    GET: "\x1b[36m", // Cyan
    POST: "\x1b[32m", // Green
    PUT: "\x1b[33m", // Orange/Yellow
    PATCH: "\x1b[33m", // Orange/Yellow
    DELETE: "\x1b[31m", // Red
    HEAD: "\x1b[34m", // Blue
    OPTIONS: "\x1b[34m", // Blue
  };

  const getStatusColor = (statusCode: number) => {
    if (statusCode >= 200 && statusCode < 300) return "\x1b[32m";
    if (statusCode >= 300 && statusCode < 400) return "\x1b[33m";
    if (statusCode >= 400 && statusCode < 500) return "\x1b[33m";
    if (statusCode >= 500) return "\x1b[31m";
    return "\x1b[0m";
  };

  res.on("finish", () => {
    const isProduction = process.env.ARKOS_BUILD == "true";
    const duration = Date.now() - startTime;

    const now = new Date();

    const date = now.toISOString().split("T")[0];
    const time = now.toTimeString().split(" ")[0];

    const timestamp = isProduction ? `${date} ${time}` : time;

    const methodColor =
      methodColors[req.method as keyof typeof methodColors] || "\x1b[0m";
    const statusColor = getStatusColor(res.statusCode);

    console.info(
      `[\x1b[36mInfo\x1b[0m] \x1b[90m${timestamp}\x1b[0m ${methodColor}${
        req.method
      }\x1b[0m ${lenientDecode(req.originalUrl)} ${statusColor}${
        res.statusCode
      }\x1b[0m \x1b[35m${duration}ms\x1b[0m`,
    );
  });

  next();
}

/**
 * @deprecated Will be removed in v2.0, please ArkosRouter instead.
 */
export function handleRequestBodyValidationAndTransformation<T extends object>(
  schemaOrDtoClass?: ClassConstructor<T>,
  classValidatorValidationOptions?: ValidatorOptions,
): ArkosRequestHandler;
export function handleRequestBodyValidationAndTransformation<T extends object>(
  schemaOrDtoClass?: ZodType<T>,
): ArkosRequestHandler;
export function handleRequestBodyValidationAndTransformation<T extends object>(
  schemaOrDtoClass?: ZodType<T> | ClassConstructor<T>,
  classValidatorValidationOptions?: ValidatorOptions,
) {
  return catchAsync(
    async (req: ArkosRequest, _: ArkosResponse, next: ArkosNextFunction) => {
      const validationConfigs = getArkosConfig()?.validation;
      const resolver = validationConfigs?.resolver;
      const body = req.body;

      const dtoValidationOptions = deepmerge(
        {
          whitelist: true,
          forbidNonWhitelisted: true,
          ...classValidatorValidationOptions,
        },
        validationConfigs?.validationOptions || {},
      );

      const runDtoValidation = () =>
        validateDto(
          schemaOrDtoClass as ClassConstructor<T>,
          body,
          dtoValidationOptions,
        );

      const runZodValidation = () =>
        validateSchema(schemaOrDtoClass as any, body);

      if (schemaOrDtoClass) {
        if (resolver === "class-validator") req.body = await runDtoValidation();
        else if (resolver === "zod") req.body = await runZodValidation();
        else if (resolver === "hybrid")
          req.body = isZodSchema(schemaOrDtoClass)
            ? await runZodValidation()
            : await runDtoValidation();
      }

      next();
    },
  );
}

export function validateRequestInputs(routeConfig: ArkosRouteConfig) {
  const arkosConfig = getArkosConfig();
  const validationConfig = arkosConfig.validation;
  const validators = routeConfig?.validation;
  const openapi = routeConfig?.experimental?.openapi;

  const validationToParameterMapping = {
    query: "query",
    params: "path",
    headers: "header",
    cookies: "cookie",
  };

  if (
    !validationConfig?.resolver &&
    Object.keys(routeConfig.validation || {}).length > 0
  )
    throw Error(
      `Trying to pass validators into route \"${routeConfig.path}\" config validation option without choosing a validation resolver under arkos config { validation: {} }.`,
    );

  if ((validators as any) === true)
    throw Error(
      `Invalid value ${validators} passed to validation option, it can only receive false, null or object of { query, body, params }.`,
    );

  const validatorsKey: ("body" | "query" | "params")[] = [
    "body",
    "query",
    "params",
  ];

  const { validationFn, validatorNameType, validatorName } = validationManager;

  if (validators && typeof validators === "object")
    validatorsKey.forEach((key) => {
      if (
        openapi &&
        typeof openapi === "object" &&
        key != "body" &&
        openapi.parameters?.some(
          (parameter: any) =>
            parameter.in === validationToParameterMapping[key],
        ) &&
        validators?.[key]
      ) {
        throw Error(
          `Error in ${routeConfig.path}: when usign validation.${key} you must not define parameters under openapi.parameters as documentation of req.${key} because the ${validatorName} you passed under validation.${key} will be added as jsonSchema into the api documenation, if you wish to define documenation by yourself do not define validation.${key}.

Read more about strict validation at https://www.arkosjs.com/docs/guides/validation/setup#strict-mode.
`,
        );
      }

      if (
        openapi &&
        typeof openapi === "object" &&
        openapi.requestBody &&
        validators?.[key] &&
        key === "body"
      ) {
        throw Error(
          `When usign validation.${key} you must not define json-schema under openapi.requestBody as documentation for req.${key}, because the ${validatorName} you passed under validation.${key} will be added as json-schema into the api documenation, if you wish to define documenation by yourself do not define validation.${key}.`,
        );
      }

      if (
        validators?.[key] &&
        !validationManager.isValidator(validators?.[key])
      )
        throw Error(
          `Your validation resolver is set to ${arkosConfig?.validation?.resolver}, please provide a valid ${validatorName} in order to use in { validation: { ${key}: ${validatorNameType} } } under route ${routeConfig.path}. Received ${validators?.[key]}`,
        );
    });

  return catchAsync(
    async (req: ArkosRequest, _: ArkosResponse, next: ArkosNextFunction) => {
      for (const key of validatorsKey) {
        const validator =
          validators === false || validators === null
            ? validators
            : (validators as any)?.[key];
        const NotAllowedInputError = new BadRequestError(
          `Request ${key} is not allowed on this route`,
          `Request${capitalize(key)}NotAllowed`,
          { [key]: req[key] },
        );

        const shouldValidate = validationManager.shouldValidate(
          validator,
          req?.[key],
        );

        if (shouldValidate === "prohibit") {
          if (
            process.env.NODE_ENV !== "production" &&
            validationConfig?.strict &&
            validator === undefined
          )
            NotAllowedInputError.meta = {
              ...NotAllowedInputError.meta,
              hint: `Validation is strict and no validator was set for req.${key} on this route. Add a validator, or false to let it through unvalidated, under { validation: { ${key}: ... } } for this route, or remove { validation: { strict: true } } from your arkos config. See https://www.arkosjs.com/docs/guides/validation/setup#strict-mode`,
            };
          throw NotAllowedInputError;
        } else if (shouldValidate === "passthrough") continue;

        if (validator)
          try {
            req[key] = await (validationFn as any)(
              validator,
              req[key],
              arkosConfig.validation?.validationOptions,
            );
          } catch (err: any) {
            const isZod = isZodSchema(validator);

            const prettifiedError = errorPrettifier.prettify(
              isZod ? "zod" : ("class-validator" as any),
              err,
            );

            const error = prettifiedError[0];
            throw new AppError(
              error?.message || err?.message || `Request ${key} is invalid`,
              400,
              `InvalidRequest${pascalCase(key)}`,
              isZod && typeof err?.format === "function" ? err.format() : err,
            );
          }
      }

      next();
    },
  );
}

