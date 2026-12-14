
export type * from "./config.js";

import { Prisma, PrismaClient } from "/home/uanela/Documents/development/nodejs/arkos/sandbox/src/generated/prisma";
import { ServiceBaseContext } from "arkos/services";
import { ArkosPrismaInput } from "arkos/prisma";

export interface PrismaField {
  name: string;
  type: string;
  isOptional: boolean;
  isArray: boolean;
  foreignKeyField?: string;
  foreignReferenceField?: string;
  isRelation: boolean;
  defaultValue?: any;
  isId?: boolean;
  isUnique?: boolean;
  attributes: string[];
}

export type PrismaModels<T extends Record<string, any>> = {
  "user": {
    Delegate: Prisma.UserDelegate;
    GetPayload: Prisma.UserGetPayload<T>;
    FindManyArgs: Prisma.UserFindManyArgs;
    FindFirstArgs: Prisma.UserFindFirstArgs;
    CreateArgs: Prisma.UserCreateArgs;
    CreateManyArgs: Prisma.UserCreateManyArgs;
    UpdateArgs: Prisma.UserUpdateArgs;
    UpdateManyArgs: Prisma.UserUpdateManyArgs;
    DeleteArgs: Prisma.UserDeleteArgs;
    DeleteManyArgs: Prisma.UserDeleteManyArgs;
    CountArgs: Prisma.UserCountArgs;
  };
};

export type ExtractPrismaFilters<T> = T extends { where?: infer W; [x: string]: any } ? W : any;
export type ExtractPrismaData<T> = T extends { data: infer D; [x: string]: any } ? D : any;
export type ExtractPrismaQueryOptions<T, K extends keyof T = never> = Omit<T, K>;

export { PrismaClient };
