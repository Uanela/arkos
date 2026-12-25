import { Router } from "express";
import pluralize from "pluralize";
import { RouterConfig } from "../../../../exports";
import { kebabCase } from "../../../../exports/utils";
import { PrismaQueryOptions } from "../../../../types";
import {
  AuthRouterEndpoint,
  FileUploadRouterEndpoint,
  RouterEndpoint,
} from "../../../../types/router-config";
import { getModuleComponents } from "../../../../utils/dynamic-loader";
import { BaseController } from "../../base.controller";
import {
  addPrismaQueryOptionsToRequest,
  sendResponse,
} from "../../base.middlewares";
import {
  createRouteConfig,
  processMiddleware,
} from "../../../../utils/helpers/routers.helpers";
import routerValidator from "../router-validator";
import { getUserFileExtension } from "../../../../utils/helpers/fs.helpers";
import prismaSchemaParser from "../../../../utils/prisma/prisma-schema-parser";
import debuggerService from "../../../debugger/debugger.service";
import { IArkosRouter } from "../../../../utils/arkos-router/types";
import { UserArkosConfig } from "../../../../utils/define-config";
import ExitError from "../../../../utils/helpers/exit-error";
import modelOpenAPIGenerator from "../model-openapi-generator";
import { getPrismaInstance } from "../../../../utils/helpers/prisma.helpers";
import { preventUserPrivilegeEscalation } from "../../../auth/utils/helpers/auth.controller.helpers";

export function setupRouters(
  router: IArkosRouter,
  arkosConfig: UserArkosConfig,
) {
  if (!getPrismaInstance()) return [];

  return prismaSchemaParser.getModelsAsArrayOfStrings().map(async (model) => {
    const modelNameInKebab = kebabCase(model);
    const modelModules = getModuleComponents(modelNameInKebab) || {};

    const {
      interceptors,
      authConfigs,
      prismaQueryOptions,
      router: customRouterModule,
      dtos,
      schemas,
    } = modelModules;

    const routeName = pluralize.plural(modelNameInKebab);
    const controller = new BaseController(model);

    const routerConfig: RouterConfig<any> = customRouterModule?.config || {};

    const customRouter = customRouterModule?.default as Router;
    const hasCustomImplementation = (path: string, method: string) => {
      return customRouter?.stack?.some(
        (layer) =>
          (layer.path === `/api/${path}` ||
            layer.path === `api/${path}` ||
            layer.path === `api/${path}/` ||
            layer.path === `/api/${path}/`) &&
          layer.method.toLowerCase() === method.toLowerCase(),
      );
    };

    const getValidationSchemaOrDto = (
      key: "create" | "update" | "createMany" | "updateMany",
    ) => {
      const validationConfigs = arkosConfig?.validation;
      if (validationConfigs?.resolver === "class-validator") {
        return (dtos as any)?.[key];
      } else if (validationConfigs?.resolver === "zod") {
        return (schemas as any)?.[key];
      } else if (validationConfigs?.resolver === "hybrid") {
        const dto = (dtos as any)?.[key];
        const schema = (schemas as any)?.[key];
        if (dto && schema) return undefined;
        return dto ?? schema;
      }
      return undefined;
    };

    if (customRouter && customRouterModule) {
      if (routerValidator.isExpressRouter(customRouter))
        router.use({ path: `/${routeName}` }, customRouter);
      else
        throw ExitError(
          `ValidationError: The exported router from ${modelNameInKebab}.router.${getUserFileExtension()} is not a valid express Router.`,
        );
    }

    const validationMap: Record<
      string,
      "create" | "update" | "createMany" | "updateMany"
    > = {
      createOne: "create",
      updateOne: "update",
      createMany: "createMany",
      updateMany: "updateMany",
    };

    const endpoints: RouterEndpoint[] = [
      "createOne",
      "findMany",
      "createMany",
      "updateMany",
      "deleteMany",
      "findOne",
      "updateOne",
      "deleteOne",
    ];

    for (const endpoint of endpoints) {
      let endpointConfig = (routerConfig as any)[endpoint];

      const validationKey = validationMap[endpoint];
      if (validationKey) {
        const schema = getValidationSchemaOrDto(validationKey);
        if (
          schema &&
          endpointConfig?.validation !== false &&
          endpointConfig?.validation !== null &&
          endpointConfig?.validation?.body !== false &&
          endpointConfig?.validation?.body !== null
        )
          endpointConfig = {
            ...(endpointConfig || {}),
            validation: {
              ...(endpointConfig?.validation || {}),
              body: schema,
            },
          };
      }

      if (endpointConfig?.experimental?.openapi !== false)
        endpointConfig = {
          ...(endpointConfig || {}),
          experimental: {
            ...(endpointConfig?.experimental || {}),
            openapi: modelOpenAPIGenerator.getOpenApiConfig(
              endpointConfig,
              endpoint,
              modelNameInKebab,
              prismaQueryOptions as PrismaQueryOptions<any>,
            ),
          },
        };

      (routerConfig as any)[endpoint] = endpointConfig;
    }

    // CREATE ONE
    if (!hasCustomImplementation(`/${routeName}`, "post")) {
      router.post(
        createRouteConfig(
          arkosConfig,
          "createOne",
          routeName,
          "",
          routerConfig,
          modelNameInKebab,
          authConfigs,
        ),
        addPrismaQueryOptionsToRequest<any>(
          prismaQueryOptions as PrismaQueryOptions<any>,
          "createOne",
        ),
        ...(modelNameInKebab === "user"
          ? [preventUserPrivilegeEscalation]
          : []),
        ...processMiddleware(interceptors?.beforeCreateOne),
        controller.createOne,
        ...processMiddleware(interceptors?.afterCreateOne),
        sendResponse,
        ...processMiddleware(interceptors?.onCreateOneError, { type: "error" }),
      );
    }

    // FIND MANY
    if (!hasCustomImplementation(`/${routeName}`, "get")) {
      router.get(
        createRouteConfig(
          arkosConfig,
          "findMany",
          routeName,
          "",
          routerConfig,
          modelNameInKebab,
          authConfigs,
        ),
        addPrismaQueryOptionsToRequest<any>(
          prismaQueryOptions as PrismaQueryOptions<any>,
          "findMany",
        ),
        ...processMiddleware(interceptors?.beforeFindMany),
        controller.findMany,
        ...processMiddleware(interceptors?.afterFindMany),
        sendResponse,
        ...processMiddleware(interceptors?.onFindManyError, { type: "error" }),
      );
    }

    // CREATE MANY
    if (!hasCustomImplementation(`/${routeName}/many`, "post")) {
      router.post(
        createRouteConfig(
          arkosConfig,
          "createMany",
          routeName,
          "/many",
          routerConfig,
          modelNameInKebab,
          authConfigs,
        ),
        addPrismaQueryOptionsToRequest<any>(
          prismaQueryOptions as PrismaQueryOptions<any>,
          "createMany",
        ),
        ...(modelNameInKebab === "user"
          ? [preventUserPrivilegeEscalation]
          : []),
        ...processMiddleware(interceptors?.beforeCreateMany),
        controller.createMany,
        ...processMiddleware(interceptors?.afterCreateMany),
        sendResponse,
        ...processMiddleware(interceptors?.onCreateManyError, {
          type: "error",
        }),
      );
    }

    // UPDATE MANY
    if (!hasCustomImplementation(`/${routeName}/many`, "patch")) {
      router.patch(
        createRouteConfig(
          arkosConfig,
          "updateMany",
          routeName,
          "/many",
          routerConfig,
          modelNameInKebab,
          authConfigs,
        ),
        addPrismaQueryOptionsToRequest<any>(
          prismaQueryOptions as PrismaQueryOptions<any>,
          "updateMany",
        ),
        ...(modelNameInKebab === "user"
          ? [preventUserPrivilegeEscalation]
          : []),
        ...processMiddleware(interceptors?.beforeUpdateMany),
        controller.updateMany,
        ...processMiddleware(interceptors?.afterUpdateMany),
        sendResponse,
        ...processMiddleware(interceptors?.onUpdateManyError, {
          type: "error",
        }),
      );
    }

    // DELETE MANY
    if (!hasCustomImplementation(`/${routeName}/many`, "delete")) {
      router.delete(
        createRouteConfig(
          arkosConfig,
          "deleteMany",
          routeName,
          "/many",
          routerConfig,
          modelNameInKebab,
          authConfigs,
        ),
        addPrismaQueryOptionsToRequest<any>(
          prismaQueryOptions as PrismaQueryOptions<any>,
          "deleteMany",
        ),
        ...processMiddleware(interceptors?.beforeDeleteMany),
        controller.deleteMany,
        ...processMiddleware(interceptors?.afterDeleteMany),
        sendResponse,
        ...processMiddleware(interceptors?.onDeleteManyError, {
          type: "error",
        }),
      );
    }

    // FIND ONE
    if (!hasCustomImplementation(`/${routeName}/:id`, "get")) {
      router.get(
        createRouteConfig(
          arkosConfig,
          "findOne",
          routeName,
          "/:id",
          routerConfig,
          modelNameInKebab,
          authConfigs,
        ),
        addPrismaQueryOptionsToRequest<any>(
          prismaQueryOptions as PrismaQueryOptions<any>,
          "findOne",
        ),
        ...processMiddleware(interceptors?.beforeFindOne),
        controller.findOne,
        ...processMiddleware(interceptors?.afterFindOne),
        sendResponse,
        ...processMiddleware(interceptors?.onFindOneError, { type: "error" }),
      );
    }

    // UPDATE ONE
    if (!hasCustomImplementation(`/${routeName}/:id`, "patch")) {
      router.patch(
        createRouteConfig(
          arkosConfig,
          "updateOne",
          routeName,
          "/:id",
          routerConfig,
          modelNameInKebab,
          authConfigs,
        ),
        addPrismaQueryOptionsToRequest<any>(
          prismaQueryOptions as PrismaQueryOptions<any>,
          "updateOne",
        ),
        ...(modelNameInKebab === "user"
          ? [preventUserPrivilegeEscalation]
          : []),
        ...processMiddleware(interceptors?.beforeUpdateOne),
        controller.updateOne,
        ...processMiddleware(interceptors?.afterUpdateOne),
        sendResponse,
        ...processMiddleware(interceptors?.onUpdateOneError, { type: "error" }),
      );
    }

    // DELETE ONE
    if (!hasCustomImplementation(`/${routeName}/:id`, "delete")) {
      router.delete(
        createRouteConfig(
          arkosConfig,
          "deleteOne",
          routeName,
          "/:id",
          routerConfig,
          modelNameInKebab,
          authConfigs,
        ),
        addPrismaQueryOptionsToRequest<any>(
          prismaQueryOptions as PrismaQueryOptions<any>,
          "deleteOne",
        ),
        ...processMiddleware(interceptors?.beforeDeleteOne),
        controller.deleteOne,
        ...processMiddleware(interceptors?.afterDeleteOne),
        sendResponse,
        ...processMiddleware(interceptors?.onDeleteOneError, { type: "error" }),
      );
    }

    debuggerService.logModuleFinalRouter(modelNameInKebab, router as any);
  });
}

export function isEndpointDisabled(
  routerConfig: RouterConfig<any>,
  endpoint: RouterEndpoint | AuthRouterEndpoint | FileUploadRouterEndpoint,
): boolean {
  if (!routerConfig?.disable) return false;

  if (routerConfig.disable === true) return true;

  if (typeof routerConfig.disable === "object")
    return routerConfig.disable[endpoint as never] === true;

  return false;
}

