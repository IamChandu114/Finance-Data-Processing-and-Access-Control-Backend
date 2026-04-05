import { ForbiddenError, UnauthorizedError } from "../../utils/errors.js";

function extractBearerToken(authorizationHeader) {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token] = authorizationHeader.split(" ");
  if (scheme !== "Bearer" || !token) {
    return null;
  }

  return token.trim();
}

export function requireAuth(authService) {
  return async (req, res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    req.auth = authService.authenticateBearerToken(token);
    await next();
  };
}

export function allowRoles(...roles) {
  return async (req, res, next) => {
    if (!req.auth?.user) {
      throw new UnauthorizedError();
    }

    if (!roles.includes(req.auth.user.role)) {
      throw new ForbiddenError(`This action requires one of the following roles: ${roles.join(", ")}.`);
    }

    await next();
  };
}
