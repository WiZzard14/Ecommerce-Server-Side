import { ApiError } from './ApiError';

/**
 * Express 5 parameter typings allow string[] for wildcard parameters.
 * These routes use named scalar parameters only, so normalize and guard them
 * before passing values to services that require a string.
 */
export function getRouteParam(value: string | string[] | undefined, name = 'id'): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ApiError(400, `Invalid route parameter: ${name}`);
  }
  return value;
}
