// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import test from "ava";

import parseGitUrl from "../lib/parse-git-url.js";

test("Returns empty object for URL that cannot be parsed", (t) => {
  // "not-a-valid-url" has no "://" so the outer regex does not match,
  // new URL("not-a-valid-url") throws, and the catch block returns {}
  t.deepEqual(parseGitUrl("not-a-valid-url"), {});
});

test("Parses SSH URL without auth prefix", (t) => {
  // Outer regex matches (no ://); auth is empty string (falsy) → ssh://host/path constructed without user
  const result = parseGitUrl("@forgejo.example.com:owner/repo.git");
  t.is(result.owner, "owner");
  t.is(result.repo, "repo");
});

test("Parses SSH URL with auth prefix", (t) => {
  // auth is "git" (truthy) → ssh://git@host/path constructed with user, covers auth branch
  const result = parseGitUrl("git@forgejo.example.com:owner/repo.git");
  t.is(result.owner, "owner");
  t.is(result.repo, "repo");
});
