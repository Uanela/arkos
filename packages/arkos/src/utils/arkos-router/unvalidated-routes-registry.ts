import { getArkosConfig } from "../helpers/arkos-config.helpers";
import sheu from "../sheu";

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

    const detailed = config?.warnings?.detailed?.unvalidatedRoutes;
    let message =
      "Validation is not strict and some routes have no validation for their request inputs (body, query or params), unvalidated inputs can lead to mass assignment vulnerabilities. Enable { validation: { strict: true } } in your arkos config to prohibit undeclared inputs.";

    if (detailed) {
      const listed = routes.join("\n  - ");
      message += `\nRoutes without validation (${routes.length}):\n  - ${listed}`;
    } else
      message +=
        "\nSet { warnings: { detailed: { unvalidatedRoutes: true } } } to see which routes, or silence this with { warnings: { suppress: { validation: { unvalidatedRoutes: true } } } }.";

    sheu.warn(message);
  }
}
