import { NotFoundError } from "../utils/errors.js";
import { getRequestUrl, pickQueryParams } from "../utils/http.js";

function compilePath(pathname) {
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      if (segment.startsWith(":")) {
        return {
          part: "([^/]+)",
          parameterName: segment.slice(1),
        };
      }

      return {
        part: segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        parameterName: null,
      };
    });

  return {
    regex: new RegExp(`^/${segments.map((segment) => segment.part).join("/")}/?$`),
    parameterNames: segments
      .map((segment) => segment.parameterName)
      .filter(Boolean),
  };
}

export class Router {
  constructor() {
    this.routes = [];
  }

  register(method, path, ...handlers) {
    const { regex, parameterNames } = compilePath(path);
    this.routes.push({
      method: method.toUpperCase(),
      path,
      regex,
      parameterNames,
      handlers,
    });
  }

  get(path, ...handlers) {
    this.register("GET", path, ...handlers);
  }

  post(path, ...handlers) {
    this.register("POST", path, ...handlers);
  }

  patch(path, ...handlers) {
    this.register("PATCH", path, ...handlers);
  }

  delete(path, ...handlers) {
    this.register("DELETE", path, ...handlers);
  }

  async handle(req, res) {
    const url = getRequestUrl(req);
    const route = this.routes.find(
      (candidate) => candidate.method === req.method && candidate.regex.test(url.pathname),
    );

    if (!route) {
      throw new NotFoundError(`No route found for ${req.method} ${url.pathname}.`);
    }

    const match = url.pathname.match(route.regex);
    req.params = {};
    req.query = pickQueryParams(url.searchParams);
    req.context = {};

    if (match) {
      for (const [index, parameterName] of route.parameterNames.entries()) {
        req.params[parameterName] = decodeURIComponent(match[index + 1]);
      }
    }

    let currentIndex = -1;

    const dispatch = async (index) => {
      if (index <= currentIndex) {
        throw new Error("next() was called multiple times.");
      }

      currentIndex = index;
      const handler = route.handlers[index];
      if (!handler) {
        return;
      }

      await handler(req, res, () => dispatch(index + 1));
    };

    await dispatch(0);
  }
}
