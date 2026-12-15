// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import SemanticReleaseError from "@semantic-release/error";
import test from "ava";
import sinon from "sinon";

import { ISSUE_ID, RELEASE_FAIL_LABEL } from "../lib/definitions/constants.js";
import fail from "../lib/fail.js";
import { apiUrl, createFetchMock, FORGEJO_TOKEN, FORGEJO_URL } from "./helpers/mock-forgejo.js";

test.beforeEach((t) => {
  t.context.log = sinon.stub();
  t.context.error = sinon.stub();
  t.context.warn = sinon.stub();
  t.context.logger = { log: t.context.log, error: t.context.error, warn: t.context.warn };
});

const makeErrors = () => [
  new SemanticReleaseError("Error message 1", "ERR1", "Error 1 details"),
  new SemanticReleaseError("Error message 2", "ERR2", "Error 2 details"),
  new SemanticReleaseError("Error message 3", "ERR3", "Error 3 details"),
];

test("Open a new issue with the list of errors", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const failTitle = "The automated release is failing 🚨";
  const errors = makeErrors();

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/issues`)), { body: [] })
    .postOnce(
      ({ url, options }) => {
        t.is(url, apiUrl(`/repos/${owner}/${repo}/issues`));
        const data = JSON.parse(options.body);
        t.is(data.title, failTitle);
        t.regex(
          data.body,
          /---\n\n### Error message 1\n\nError 1 details\n\n---\n\n### Error message 2\n\nError 2 details\n\n---\n\n### Error message 3\n\nError 3 details\n\n---/,
        );
        t.deepEqual(data.labels, ["semantic-release", RELEASE_FAIL_LABEL]);
        return true;
      },
      { number: 1, html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/1` },
    );

  await fail(
    { customFetch: fetch.fetchHandler, failTitle },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      branch: { name: "main" },
      errors,
      logger: t.context.logger,
    },
  );

  t.true(
    t.context.log.calledWith(
      "Created issue #%d: %s.",
      1,
      `${FORGEJO_URL}/${owner}/${repo}/issues/1`,
    ),
  );
  t.true(fetch.callHistory.done());
});

test("Open a new issue with custom title and comment", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const failTitle = "Custom title";
  const failComment = `branch \${branch.name} \${errors[0].message} \${errors[1].message} \${errors[2].message}`;
  const errors = makeErrors();

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/issues`)), { body: [] })
    .postOnce(
      ({ url, options }) => {
        const data = JSON.parse(options.body);
        t.is(data.title, failTitle);
        t.is(
          data.body,
          `branch main Error message 1 Error message 2 Error message 3\n\n${ISSUE_ID}`,
        );
        return url === apiUrl(`/repos/${owner}/${repo}/issues`);
      },
      { number: 1, html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/1` },
    );

  await fail(
    { customFetch: fetch.fetchHandler, failTitle, failComment },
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

test("Open a new issue with assignees", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const failTitle = "The automated release is failing 🚨";
  const assignees = ["user1", "user2"];
  const errors = makeErrors().slice(0, 2);

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/issues`)), { body: [] })
    .postOnce(
      ({ url, options }) => {
        const data = JSON.parse(options.body);
        t.deepEqual(data.assignees, assignees);
        return url === apiUrl(`/repos/${owner}/${repo}/issues`);
      },
      { number: 1, html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/1` },
    );

  await fail(
    { customFetch: fetch.fetchHandler, failTitle, assignees },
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

test("Comment on existing issue", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };
  const failTitle = "The automated release is failing 🚨";
  const existingIssueNumber = 5;
  const errors = makeErrors();

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/issues`)), {
      body: [{ number: existingIssueNumber, title: failTitle, body: ISSUE_ID }],
    })
    .postOnce(apiUrl(`/repos/${owner}/${repo}/issues/${existingIssueNumber}/comments`), {
      html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/${existingIssueNumber}#comment-1`,
    });

  await fail(
    { customFetch: fetch.fetchHandler, failTitle },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      branch: { name: "main" },
      errors,
      logger: t.context.logger,
    },
  );

  t.true(
    t.context.log.calledWith("Found existing semantic-release issue #%d.", existingIssueNumber),
  );
  t.true(fetch.callHistory.done());
});

test("Skip issue creation when failCommentCondition is false", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  await fail(
    { customFetch: createFetchMock(), failCommentCondition: false },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      branch: { name: "main" },
      errors: makeErrors(),
      logger: t.context.logger,
    },
  );

  t.true(t.context.log.calledWith("Skip issue creation."));
});

test("Skip commenting when failCommentCondition template evaluates to false", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/issues`)), { body: [] });

  await fail(
    // Template renders to empty string (falsy) → canCommentOnOrCreateIssue is false
    { customFetch: fetch.fetchHandler, failCommentCondition: "<%= false ? 'yes' : '' %>" },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      branch: { name: "main" },
      errors: makeErrors(),
      logger: t.context.logger,
    },
  );

  t.true(t.context.log.calledWith("Skip commenting on or creating an issue."));
  t.true(fetch.callHistory.done());
});

test("Falls back to empty array when labels is false", async (t) => {
  const owner = "test_user";
  const repo = "test_repo";
  const env = { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL };

  const fetch = createFetchMock()
    .getOnce(apiUrl(`/repos/${owner}/${repo}`), { full_name: `${owner}/${repo}` })
    .getOnce(({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/issues`)), { body: [] })
    .postOnce(apiUrl(`/repos/${owner}/${repo}/issues`), {
      number: 1,
      html_url: `${FORGEJO_URL}/${owner}/${repo}/issues/1`,
    });

  // labels: false → resolveConfig returns false → (labels || []) uses [] in both query and issue body
  await fail(
    { customFetch: fetch.fetchHandler, labels: false },
    {
      env,
      options: { repositoryUrl: `${FORGEJO_URL}/${owner}/${repo}.git` },
      branch: { name: "main" },
      errors: makeErrors().slice(0, 1),
      logger: t.context.logger,
    },
  );

  t.true(fetch.callHistory.done());
});
