// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import test from "ava";
import sinon from "sinon";

import verify from "../lib/verify.js";
import { apiUrl, createFetchMock, FORGEJO_TOKEN, FORGEJO_URL } from "./helpers/mock-forgejo.js";

test.beforeEach((t) => {
  t.context.log = sinon.stub();
  t.context.error = sinon.stub();
  t.context.warn = sinon.stub();
  t.context.logger = { log: t.context.log, error: t.context.error, warn: t.context.warn };
});

test("Verify token and repository access", async (t) => {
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
    verify(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.true(fetch.callHistory.done());
});

test("Verify with null optional options", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      permission: "admin",
    });

  await t.notThrowsAsync(
    verify(
      {
        customFetch: fetch.fetchHandler,
        assets: null,
        successComment: null,
        failTitle: null,
        failComment: null,
        labels: null,
      },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.true(fetch.callHistory.done());
});

test("Fail verification when no token is set", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_SERVER_URL: FORGEJO_URL }; // no token

  const { errors } = await t.throwsAsync(
    verify(
      { customFetch: createFetchMock() },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.is(errors[0].code, "ENOFORGEJOTOKEN");
});

test("Fail with EINVALIDFORGEJOTOKEN when token is rejected (401)", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { status: 401, body: { message: "Unauthorized" } });

  const { errors } = await t.throwsAsync(
    verify(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.is(errors[0].code, "EINVALIDFORGEJOTOKEN");
  t.true(fetch.callHistory.done());
});

test("Fail with EMISSINGREPO when repo does not exist (404 on permissions)", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      status: 404,
      body: { message: "Not Found" },
    });

  const { errors } = await t.throwsAsync(
    verify(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.is(errors[0].code, "EMISSINGREPO");
  t.true(fetch.callHistory.done());
});

test("Fail with EGLNOPUSHPERMISSION when user only has read access", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      permission: "read",
    });

  const { errors } = await t.throwsAsync(
    verify(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.is(errors[0].code, "EGLNOPUSHPERMISSION");
  t.true(fetch.callHistory.done());
});

test("Dry run succeeds with read-only access", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      permission: "read",
    });

  await t.notThrowsAsync(
    verify(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: {
          repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git`,
          dryRun: true,
        },
        logger: t.context.logger,
      },
    ),
  );

  t.true(fetch.callHistory.done());
});

test("Fail with multiple invalid options", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  // No token → skips API calls, so no mock needed. Still gets validation errors.
  const env = { FORGEJO_SERVER_URL: FORGEJO_URL };

  const error = await t.throwsAsync(
    verify(
      {
        assets: [{}],
        successComment: 42,
        failTitle: 42,
        failComment: 42,
        labels: [42],
      },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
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

test("Fail with additional invalid options", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_SERVER_URL: FORGEJO_URL };

  const error = await t.throwsAsync(
    verify(
      {
        assignees: [42],
        releasedLabels: [42],
        releaseBodyTemplate: 42,
        releaseNameTemplate: 42,
      },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );
  const errors = error.errors;

  t.true(errors.some((e) => e.code === "EINVALIDASSIGNEES"));
  t.true(errors.some((e) => e.code === "EINVALIDRELEASEDLABELS"));
  t.true(errors.some((e) => e.code === "EINVALIDRELEASEBODYTEMPLATE"));
  t.true(errors.some((e) => e.code === "EINVALIDRELEASENAMETEMPLATE"));
});

test("Fail with EINVALIDFORGEJOPATH when repo path cannot be resolved", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock().getOnce(apiUrl(`/repos/${owner}/${repo}`), {});

  const { errors } = await t.throwsAsync(
    verify(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.is(errors[0].code, "EINVALIDFORGEJOPATH");
  t.true(fetch.callHistory.done());
});

test("Fail with EGLNOPULLPERMISSION in dry run without pull access", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { login: "test_user" })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/collaborators/test_user/permission`), {
      permission: "none",
    });

  const { errors } = await t.throwsAsync(
    verify(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: {
          repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git`,
          dryRun: true,
        },
        logger: t.context.logger,
      },
    ),
  );

  t.is(errors[0].code, "EGLNOPULLPERMISSION");
  t.true(fetch.callHistory.done());
});

test("Re-throws unexpected API errors (non-401/404 status)", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl("/user"), { status: 500, body: { message: "Internal Server Error" } });

  await t.throwsAsync(
    verify(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
    { any: true },
  );

  t.true(fetch.callHistory.done());
});

test("Accepts assets with array path (isStringOrStringArray array branch)", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  // No token → ENOFORGEJOTOKEN; assets with array path must NOT produce a validation error
  const env = { FORGEJO_SERVER_URL: FORGEJO_URL };

  const { errors } = await t.throwsAsync(
    verify(
      {
        // Array path exercises isStringOrStringArray with an array value
        assets: [{ path: ["upload.txt", "other.txt"] }],
      },
      {
        env,
        options: { repositoryUrl: `https://forgejo.example.com/${owner}/${repo}.git` },
        logger: t.context.logger,
      },
    ),
  );

  t.false(errors.some((e) => e.code === "EINVALIDASSETS"));
  t.true(errors.some((e) => e.code === "ENOFORGEJOTOKEN"));
});
