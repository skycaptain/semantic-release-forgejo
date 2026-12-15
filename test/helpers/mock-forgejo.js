// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import fetchMock from "fetch-mock";

export const FORGEJO_URL = "https://forgejo.example.com";
export const FORGEJO_TOKEN = "forgejo_token";

/**
 * Creates an isolated fetch-mock instance pre-configured for Forgejo API tests.
 * Chain route matchers on the returned instance, then pass `.fetchHandler` as
 * `customFetch` in pluginConfig to intercept API calls.
 *
 * Base URL for all mocked endpoints: ${FORGEJO_URL}/api/v1
 *
 * @example
 * const mock = createFetchMock()
 *   .getOnce(apiUrl("/repos/owner/repo"), { full_name: "owner/repo" });
 * await verify({ customFetch: mock.fetchHandler }, context);
 */
export function createFetchMock() {
  return fetchMock.createInstance();
}

/**
 * Returns the full API URL for a given path under the test Forgejo instance.
 * Example: apiUrl("/repos/owner/repo") → "https://forgejo.example.com/api/v1/repos/owner/repo"
 */
export function apiUrl(path) {
  return `${FORGEJO_URL}/api/v1${path}`;
}
