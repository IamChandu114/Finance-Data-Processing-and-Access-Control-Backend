import { ValidationError } from "./errors.js";

export function json(res, status, data) {
  const payload = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

export function noContent(res) {
  res.writeHead(204);
  res.end();
}

export async function readJsonBody(req, { limitBytes = 1024 * 1024 } = {}) {
  if (req.body !== undefined) {
    return req.body;
  }

  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) {
      throw new ValidationError(`Request body is too large. Maximum size is ${limitBytes} bytes.`);
    }

    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    req.body = {};
    return req.body;
  }

  const rawBody = Buffer.concat(chunks).toString("utf8");

  try {
    req.body = JSON.parse(rawBody);
    if (
      req.body === null ||
      Array.isArray(req.body) ||
      typeof req.body !== "object"
    ) {
      throw new ValidationError("Request body must be a JSON object.");
    }

    return req.body;
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }

    throw new ValidationError("Request body must be valid JSON.");
  }
}

export function getRequestUrl(req) {
  return new URL(req.url, `http://${req.headers.host ?? "localhost"}`);
}

export function pickQueryParams(searchParams) {
  const result = {};
  for (const [key, value] of searchParams.entries()) {
    result[key] = value;
  }
  return result;
}
