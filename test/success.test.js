// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import test from "ava";
import sinon from "sinon";

import success from "../lib/success.js";
import { apiUrl, createFetchMock, FORGEJO_TOKEN, FORGEJO_URL } from "./helpers/mock-forgejo.js";

test.beforeEach((t) => {
  t.context.log = sinon.stub();
  t.context.error = sinon.stub();
  t.context.warn = sinon.stub();
  t.context.logger = { log: t.context.log, error: t.context.error, warn: t.context.warn };
});

test("Comment on PRs associated with release commits", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const commits = [
    { hash: "abc123", message: "feat: add feature" },
    { hash: "def456", message: "fix: fix bug" },
  ];
  const nextRelease = { version: "1.0.0", name: "v1.0.0" };
  const releases = [
    { name: "Forgejo release", url: `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0` },
  ];

  const pr1 = { number: 1, url: `${FORGEJO_URL}/${owner}/${repo}/pulls/1`, pull_request: {} };
  const pr2 = { number: 2, url: `${FORGEJO_URL}/${owner}/${repo}/pulls/2`, pull_request: {} };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/commits/abc123/pull`), pr1)
    .getOnce(apiUrl(`/repos/${owner}/${repo}/commits/def456/pull`), pr2)
    .postOnce(apiUrl(`/repos/${owner}/${repo}/issues/1/comments`), {
      html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/1#comment-1`,
    })
    .postOnce(apiUrl(`/repos/${owner}/${repo}/issues/2/comments`), {
      html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/2#comment-1`,
    });

  await success(
    { customFetch: fetch.fetchHandler },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      commits,
      nextRelease,
      releases,
      logger: t.context.logger,
    },
  );

  t.true(fetch.callHistory.done());
});

test("Skip duplicate PRs when multiple commits reference the same PR", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const commits = [
    { hash: "abc123", message: "feat: part 1" },
    { hash: "def456", message: "feat: part 2" },
  ];
  const nextRelease = { version: "1.0.0", name: "v1.0.0" };
  const releases = [];

  const pr = { number: 1, url: `${FORGEJO_URL}/${owner}/${repo}/pulls/1`, pull_request: {} };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/commits/abc123/pull`), pr)
    .getOnce(apiUrl(`/repos/${owner}/${repo}/commits/def456/pull`), pr)
    // Only one comment should be posted because both commits resolve to the same PR
    .postOnce(apiUrl(`/repos/${owner}/${repo}/issues/1/comments`), {
      html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/1#comment-1`,
    });

  await success(
    { customFetch: fetch.fetchHandler },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      commits,
      nextRelease,
      releases,
      logger: t.context.logger,
    },
  );

  t.true(fetch.callHistory.done());
});

test("Comment with custom successComment template", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const successComment = "Released in <%= nextRelease.version %> 🎉";
  const commits = [{ hash: "abc123", message: "feat: something" }];
  const nextRelease = { version: "2.0.0", name: "v2.0.0" };
  const releases = [];

  const pr = { number: 3, url: `${FORGEJO_URL}/${owner}/${repo}/pulls/3`, pull_request: {} };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/commits/abc123/pull`), pr)
    .postOnce(
      ({ url, options }) => {
        const data = JSON.parse(options.body);
        t.is(data.body, "Released in 2.0.0 🎉");
        return url === apiUrl(`/repos/${owner}/${repo}/issues/3/comments`);
      },
      { html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/3#comment-1` },
    );

  await success(
    { customFetch: fetch.fetchHandler, successComment },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      commits,
      nextRelease,
      releases,
      logger: t.context.logger,
    },
  );

  t.true(fetch.callHistory.done());
});

test("Skip commenting when successCommentCondition is false", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  await success(
    { customFetch: createFetchMock(), successCommentCondition: false },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      commits: [{ hash: "abc123", message: "feat: something" }],
      nextRelease: { version: "1.0.0" },
      releases: [],
      logger: t.context.logger,
    },
  );

  t.true(t.context.log.calledWith("Skip commenting on pull requests."));
});

test("Skip per-PR comment when successCommentCondition template evaluates to false", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const pr = { number: 5, url: `${FORGEJO_URL}/${owner}/${repo}/pulls/5`, pull_request: {} };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/commits/abc123/pull`), pr);
  // No comment POST expected – the per-PR condition renders to empty string

  await success(
    { customFetch: fetch.fetchHandler, successCommentCondition: "<%= false ? 'yes' : '' %>" },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      commits: [{ hash: "abc123", message: "feat: something" }],
      nextRelease: { version: "1.0.0", name: "v1.0.0" },
      releases: [],
      logger: t.context.logger,
    },
  );

  t.true(t.context.log.calledWith("Skip commenting on pull request #%d.", 5));
  t.true(fetch.callHistory.done());
});

test("Propagates errors thrown inside the try block", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(apiUrl(`/repos/${owner}/${repo}/commits/abc123/pull`), {
      status: 500,
      body: { message: "Internal Server Error" },
    });

  await t.throwsAsync(
    success(
      { customFetch: fetch.fetchHandler },
      {
        env,
        options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
        commits: [{ hash: "abc123", message: "feat: something" }],
        nextRelease: { version: "1.0.0", name: "v1.0.0" },
        releases: [],
        logger: t.context.logger,
      },
    ),
    { any: true },
  );

  t.is(
    t.context.error.firstCall.args[0],
    "An error occurred while commenting on related pull requests:\n%O",
  );
  t.true(fetch.callHistory.done());
});
