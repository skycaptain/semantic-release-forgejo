// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "ava";
import sinon from "sinon";

import { RELEASE_NAME } from "../lib/definitions/constants.js";
import publish from "../lib/publish.js";
import { apiUrl, createFetchMock, FORGEJO_TOKEN, FORGEJO_URL } from "./helpers/mock-forgejo.js";

const owner = "test_user";
const repo = "test_repo";
const repositoryUrl = `${FORGEJO_URL}/${owner}/${repo}.git`;
const fixturesDir = fileURLToPath(new URL("./fixtures/files", import.meta.url));

const makeContext = (overrides = {}) => {
  const base = {
    cwd: fixturesDir,
    options: { repositoryUrl },
    branch: { name: "main", type: "release", main: true },
    nextRelease: { gitTag: "v1.0.0", version: "1.0.0", notes: "Release notes", name: "v1.0.0" },
    logger: { log: sinon.stub(), error: sinon.stub() },
    env: { FORGEJO_TOKEN, FORGEJO_SERVER_URL: FORGEJO_URL },
  };
  return { ...base, ...overrides };
};

test("Publish a release without assets", async (t) => {
  const releaseId = 42;
  const releaseUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0`;
  const log = sinon.stub();

  const fetch = createFetchMock().postOnce(apiUrl(`/repos/${owner}/${repo}/releases`), {
    status: 200,
    body: { html_url: releaseUrl, id: releaseId },
  });

  const result = await publish(
    { customFetch: fetch.fetchHandler },
    makeContext({ logger: { log, error: sinon.stub() } }),
  );

  t.is(result.url, releaseUrl);
  t.is(result.name, RELEASE_NAME);
  t.is(result.id, releaseId);
  t.true(log.calledWith("Published Forgejo release: %s", releaseUrl));
});

test("Publish a prerelease", async (t) => {
  const releaseId = 43;
  const releaseUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v2.0.0-beta.1`;
  const log = sinon.stub();

  const fetch = createFetchMock().postOnce(
    apiUrl(`/repos/${owner}/${repo}/releases`),
    (callLog) => {
      const body = JSON.parse(callLog.options.body);
      t.true(body.prerelease);
      return { status: 200, body: { html_url: releaseUrl, id: releaseId } };
    },
  );

  const result = await publish(
    { customFetch: fetch.fetchHandler },
    makeContext({
      branch: { name: "beta", type: "prerelease", prerelease: "beta" },
      nextRelease: {
        gitTag: "v2.0.0-beta.1",
        version: "2.0.0-beta.1",
        notes: "Beta notes",
        name: "v2.0.0-beta.1",
      },
      logger: { log, error: sinon.stub() },
    }),
  );

  t.is(result.url, releaseUrl);
  t.true(log.calledWith("Published Forgejo release: %s", releaseUrl));
});

test("Create a draft release without assets", async (t) => {
  const releaseId = 44;
  const releaseUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0`;
  const log = sinon.stub();

  const fetch = createFetchMock().postOnce(
    apiUrl(`/repos/${owner}/${repo}/releases`),
    (callLog) => {
      const body = JSON.parse(callLog.options.body);
      t.true(body.draft);
      return { status: 200, body: { html_url: releaseUrl, id: releaseId } };
    },
  );

  const result = await publish(
    { customFetch: fetch.fetchHandler, draftRelease: true },
    makeContext({ logger: { log, error: sinon.stub() } }),
  );

  t.is(result.url, releaseUrl);
  t.is(result.id, releaseId);
  t.true(log.calledWith("Created Forgejo draft release: %s", releaseUrl));
});

test("Publish a release with assets", async (t) => {
  const releaseId = 50;
  const draftUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0-draft`;
  const publishedUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0`;
  const downloadUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/download/v1.0.0/upload.txt`;
  const log = sinon.stub();

  const fetch = createFetchMock()
    .postOnce(apiUrl(`/repos/${owner}/${repo}/releases`), {
      status: 200,
      body: { html_url: draftUrl, id: releaseId },
    })
    .postOnce(
      ({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/releases/${releaseId}/assets`)),
      { status: 200, body: { browser_download_url: downloadUrl } },
    )
    .patchOnce(apiUrl(`/repos/${owner}/${repo}/releases/${releaseId}`), {
      status: 200,
      body: { html_url: publishedUrl },
    });

  const result = await publish(
    { customFetch: fetch.fetchHandler, assets: ["upload.txt"] },
    makeContext({ logger: { log, error: sinon.stub() } }),
  );

  t.is(result.url, publishedUrl);
  t.is(result.id, releaseId);
  t.true(log.calledWith("Published file %s", downloadUrl));
  t.true(log.calledWith("Published Forgejo release: %s", publishedUrl));
});

test("Create a draft release with assets (stays draft)", async (t) => {
  const releaseId = 51;
  const draftUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0-draft`;
  const downloadUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/download/v1.0.0/upload.txt`;
  const log = sinon.stub();

  const fetch = createFetchMock()
    .postOnce(apiUrl(`/repos/${owner}/${repo}/releases`), {
      status: 200,
      body: { html_url: draftUrl, id: releaseId },
    })
    .postOnce(
      ({ url }) => url.startsWith(apiUrl(`/repos/${owner}/${repo}/releases/${releaseId}/assets`)),
      { status: 200, body: { browser_download_url: downloadUrl } },
    );

  const result = await publish(
    { customFetch: fetch.fetchHandler, assets: ["upload.txt"], draftRelease: true },
    makeContext({ logger: { log, error: sinon.stub() } }),
  );

  t.is(result.url, draftUrl);
  t.is(result.id, releaseId);
  t.true(log.calledWith("Published file %s", downloadUrl));
  t.true(log.calledWith("Created Forgejo draft release: %s", draftUrl));
});

test("Skip an asset that cannot be read", async (t) => {
  const releaseId = 52;
  const draftUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0-draft`;
  const publishedUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0`;
  const log = sinon.stub();
  const error = sinon.stub();

  const fetch = createFetchMock()
    .postOnce(apiUrl(`/repos/${owner}/${repo}/releases`), {
      status: 200,
      body: { html_url: draftUrl, id: releaseId },
    })
    .patchOnce(apiUrl(`/repos/${owner}/${repo}/releases/${releaseId}`), {
      status: 200,
      body: { html_url: publishedUrl },
    });

  const result = await publish(
    { customFetch: fetch.fetchHandler, assets: ["nonexistent-file.txt"] },
    makeContext({ logger: { log, error } }),
  );

  t.is(result.url, publishedUrl);
  t.true(
    error.calledWith("The asset %s cannot be read, and will be ignored.", "nonexistent-file.txt"),
  );
});

test("Use a custom releaseBodyTemplate", async (t) => {
  const releaseId = 60;
  const releaseUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0`;

  const fetch = createFetchMock().postOnce(
    apiUrl(`/repos/${owner}/${repo}/releases`),
    (callLog) => {
      const body = JSON.parse(callLog.options.body);
      t.is(body.body, "Custom body for 1.0.0");
      return { status: 200, body: { html_url: releaseUrl, id: releaseId } };
    },
  );

  await publish(
    {
      customFetch: fetch.fetchHandler,
      releaseBodyTemplate: "Custom body for <%= nextRelease.version %>",
    },
    makeContext(),
  );

  t.pass();
});

test("Use a custom releaseNameTemplate", async (t) => {
  const releaseId = 61;
  const releaseUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0`;

  const fetch = createFetchMock().postOnce(
    apiUrl(`/repos/${owner}/${repo}/releases`),
    (callLog) => {
      const body = JSON.parse(callLog.options.body);
      t.is(body.name, "My Release 1.0.0");
      return { status: 200, body: { html_url: releaseUrl, id: releaseId } };
    },
  );

  await publish(
    {
      customFetch: fetch.fetchHandler,
      releaseNameTemplate: "My Release <%= nextRelease.version %>",
    },
    makeContext(),
  );

  t.pass();
});

test("Skip asset that is a directory, not a file", async (t) => {
  const tempDir = await mkdtemp(join(tmpdir(), "sr-test-"));
  t.teardown(() => rm(tempDir, { recursive: true }));

  const releaseId = 54;
  const draftUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0-draft`;
  const publishedUrl = `${FORGEJO_URL}/${owner}/${repo}/releases/tag/v1.0.0`;
  const log = sinon.stub();
  const error = sinon.stub();

  const fetch = createFetchMock()
    .postOnce(apiUrl(`/repos/${owner}/${repo}/releases`), {
      status: 200,
      body: { html_url: draftUrl, id: releaseId },
    })
    .patchOnce(apiUrl(`/repos/${owner}/${repo}/releases/${releaseId}`), {
      status: 200,
      body: { html_url: publishedUrl },
    });

  const result = await publish(
    { customFetch: fetch.fetchHandler, assets: [{ path: tempDir }] },
    makeContext({ logger: { log, error } }),
  );

  t.is(result.url, publishedUrl);
  t.true(error.calledWith("The asset %s is not a file, and will be ignored.", tempDir));
  t.true(fetch.callHistory.done());
});
