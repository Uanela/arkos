import { getArkosConfig } from "../../server";
import sheu from "../sheu";

const MAX_LISTED_ROUTES = 10;

export default class UnvalidatedRoutesRegistry {
  private static routes = new Set<string>();

  static register(route: string) {
    this.routes.add(route);
  }

  static clear() {
    this.routes.clear();
  }

  static warn() {
    const config = getArkosConfig();
    const routes = [...this.routes];
    this.clear();

    if (
      !routes.length ||
      config?.validation?.strict ||
      config?.warnings?.suppress?.validation?.unvalidatedRoutes
    )
      return;

    const listed = routes.slice(0, MAX_LISTED_ROUTES).join("\n  - ");
    const remaining = routes.length - MAX_LISTED_ROUTES;

    sheu.warn(
      `Validation is not strict and found ${routes.length} route(s) without validation in request inputs (body, query or params), unvalidated inputs can lead to mass assignment vulnerabilities:\n  - ${listed}${
        remaining > 0 ? `\n  - ...and ${remaining} more` : ""
      }\nEnable { validation: { strict: true } } or silence this with { warnings: { suppress: { validation: { unvalidatedRoutes: true } } } } in your arkos config.`
    );
  }
}
