import UnvalidatedRoutesRegistry from "../unvalidated-routes-registry";
import { getArkosConfig } from "../../helpers/arkos-config.helpers";
import sheu from "../../sheu";

jest.mock("../../helpers/arkos-config.helpers", () => ({
  getArkosConfig: jest.fn(),
}));
jest.mock("../../sheu", () => ({
  __esModule: true,
  default: { warn: jest.fn() },
}));

describe("UnvalidatedRoutesRegistry", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    UnvalidatedRoutesRegistry.clear();
    (getArkosConfig as jest.Mock).mockReturnValue({});
  });

  it("should not warn when no route was registered", () => {
    UnvalidatedRoutesRegistry.warn();

    expect(sheu.warn).not.toHaveBeenCalled();
  });

  it("should warn with a short message without listing routes or count by default", () => {
    UnvalidatedRoutesRegistry.register("GET /api/posts");
    UnvalidatedRoutesRegistry.register("POST /api/posts");

    UnvalidatedRoutesRegistry.warn();

    expect(sheu.warn).toHaveBeenCalledTimes(1);
    const message = (sheu.warn as jest.Mock).mock.calls[0][0];
    expect(message).toContain("Validation is not strict");
    expect(message).not.toContain("GET /api/posts");
    expect(message).not.toContain("(2)");
    expect(message).toContain(
      "warnings: { detailed: { unvalidatedRoutes: true }"
    );
  });

  it("should list every route when warnings.detailed.unvalidatedRoutes is true", () => {
    (getArkosConfig as jest.Mock).mockReturnValue({
      warnings: { detailed: { unvalidatedRoutes: true } },
    });
    UnvalidatedRoutesRegistry.register("GET /api/posts");
    UnvalidatedRoutesRegistry.register("POST /api/posts");

    UnvalidatedRoutesRegistry.warn();

    const message = (sheu.warn as jest.Mock).mock.calls[0][0];
    expect(message).toContain("Routes without validation (2)");
    expect(message).toContain("- GET /api/posts");
    expect(message).toContain("- POST /api/posts");
  });

  it("should not warn when validation is strict", () => {
    (getArkosConfig as jest.Mock).mockReturnValue({
      validation: { resolver: "zod", strict: true },
    });
    UnvalidatedRoutesRegistry.register("GET /api/posts");

    UnvalidatedRoutesRegistry.warn();

    expect(sheu.warn).not.toHaveBeenCalled();
  });

  it("should not warn when suppressed through warnings.suppress.validation.unvalidatedRoutes", () => {
    (getArkosConfig as jest.Mock).mockReturnValue({
      warnings: { suppress: { validation: { unvalidatedRoutes: true } } },
    });
    UnvalidatedRoutesRegistry.register("GET /api/posts");

    UnvalidatedRoutesRegistry.warn();

    expect(sheu.warn).not.toHaveBeenCalled();
  });

  it("should clear registered routes after warning", () => {
    UnvalidatedRoutesRegistry.register("GET /api/posts");
    UnvalidatedRoutesRegistry.warn();
    UnvalidatedRoutesRegistry.warn();

    expect(sheu.warn).toHaveBeenCalledTimes(1);
  });
});
