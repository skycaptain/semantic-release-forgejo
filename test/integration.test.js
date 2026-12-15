// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import SemanticReleaseError from "@semantic-release/error";
import test from "ava";
import sinon from "sinon";

import { apiUrl, createFetchMock, FORGEJO_TOKEN, FORGEJO_URL } from "./helpers/mock-forgejo.js";

const cwd = "test/fixtures/files";
let cacheBuster = 0;

test.beforeEach(async (t) => {
  t.context.m = await import(`../index.js?${++cacheBuster}`);
  t.context.log = sinon.stub();
  t.context.error = sinon.stub();
  t.context.warn = sinon.stub();
  t.context.logger = { log: t.context.log, error: t.context.error, warn: t.context.warn };
});

test("Verify Forgejo auth", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      permission: "write",
    });

  await t.notThrowsAsync(
    t.context.m.verifyConditions(
      { customFetch: fetch.fetchHandler },
      {
        cwd,
        env,
        options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.true(fetch.callHistory.done());
});

test("Fail with ENOFORGEJOTOKEN when no token is set", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_SERVER_URL: FORGEJO_URL };

  const { errors } = await t.throwsAsync(
    t.context.m.verifyConditions(
      { customFetch: createFetchMock() },
      {
        cwd,
        env,
        options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.is(errors[0].code, "ENOFORGEJOTOKEN");
});

test("Collect multiple invalid option errors", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  // No token → skips API calls, so no mock needed. Still gets validation errors.
  const env = { FORGEJO_SERVER_URL: FORGEJO_URL };

  const error = await t.throwsAsync(
    t.context.m.verifyConditions(
      {
        assets: [{}],
        successComment: 42,
        failTitle: 42,
        failComment: 42,
        labels: [42],
      },
      {
        cwd,
        env,
        options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );
  const errors = error.errors;

  t.true(errors.some((e) => e.code === "EINVALIDASSETS"));
  t.true(errors.some((e) => e.code === "EINVALIDSUCCESSCOMMENT"));
  t.true(errors.some((e) => e.code === "EINVALIDFAILTITLE"));
  t.true(errors.some((e) => e.code === "EINVALIDFAILCOMMENT"));
  t.true(errors.some((e) => e.code === "EINVALIDLABELS"));
});

test("Publish a release (verify + publish flow)", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const nextRelease = { gitTag: "v1.0.0", name: "v1.0.0", notes: "Test release note body" };
  const options = { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` };
  const releaseUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0`;
  const releaseId = 1;

  // publish() calls verify first (since verified flag is module-level and reset per import)
  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      permission: "write",
    })
    .postOnce(apiUrl(`/repos/${owner}/${repo}/releases`), {
      html_url: releaseUrl,
      id: releaseId,
    });

  const result = await t.context.m.publish(
    { customFetch: fetch.fetchHandler },
    {
      cwd,
      env,
      options,
      branch: { name: "main", type: "release", main: true },
      nextRelease,
      logger: t.context.logger,
    },
  );

  t.is(result.url, releaseUrl);
  t.is(result.id, releaseId);
  t.true(t.context.log.calledWith("Published Forgejo release: %s", releaseUrl));
  t.true(fetch.callHistory.done());
});

test("Create a fail issue", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const errors = [new SemanticReleaseError("Something failed", "EFAIL", "Details here")];

  // fail() calls verify first (since verified is false in fresh module import)
  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      permission: "write",
    })
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/issues`)), { body: [] })
    .postOnce(apiUrl(`/repos/${owner}/${repo}/issues`), {
      number: 1,
      html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/1`,
    });

  await t.context.m.fail(
    { customFetch: fetch.fetchHandler },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      branch: { name: "main" },
      errors,
      logger: t.context.logger,
    },
  );

  t.true(fetch.callHistory.done());
});

test("Run success flow via index export (verify once)", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      permission: "write",
    });

  await t.notThrowsAsync(
    t.context.m.success(
      { customFetch: fetch.fetchHandler, successCommentCondition: false },
      {
        cwd,
        env,
        options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
        commits: [{ hash: "abc123", message: "feat: one" }],
        releases: [],
        nextRelease: { version: "1.0.0", name: "v1.0.0" },
        logger: t.context.logger,
      },
    ),
  );

  t.true(t.context.log.calledWith("Skip commenting on pull requests."));
  t.true(fetch.callHistory.done());

  await t.notThrowsAsync(
    t.context.m.success(
      { customFetch: createFetchMock().fetchHandler, successCommentCondition: false },
      {
        cwd,
        env,
        options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
        commits: [{ hash: "def456", message: "feat: two" }],
        releases: [],
        nextRelease: { version: "1.0.1", name: "v1.0.1" },
        logger: t.context.logger,
      },
    ),
  );
});
