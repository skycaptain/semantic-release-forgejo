// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import debugFactory from "debug";
import { forgejoApi } from "forgejo-js";
import { template } from "lodash-es";
import { ISSUE_ID, RELEASE_FAIL_LABEL } from "./definitions/constants.js";
import getFailComment from "./get-fail-comment.js";
import parseGitUrl from "./parse-git-url.js";
import resolveConfig from "./resolve-config.js";

const debug = debugFactory("semantic-release-forgejo");

export default async (pluginConfig, context) => {
  const {
    options: { repositoryUrl },
    branch,
    errors,
    logger,
  } = context;
  const {
    forgejoToken,
    forgejoUrl,
    customFetch,
    failTitle,
    failComment,
    failCommentCondition,
    labels,
    assignees,
  } = resolveConfig(pluginConfig, context);

  if (failCommentCondition === false) {
    logger.log("Skip issue creation.");
    return;
  }

  const api = forgejoApi(forgejoUrl, { token: forgejoToken, customFetch });

  // In case the repo changed name, get the new `repo`/`owner` as the search API will not follow redirects
  const { owner: parsedOwner, repo: parsedRepo } = parseGitUrl(repositoryUrl);
  const {
    data: { full_name },
  } = await api.repos.repoGet(parsedOwner, parsedRepo);
  const [owner, repo] = full_name.split("/");

  const { data: existingIssues } = await api.repos.issueListIssues(owner, repo, {
    state: "open",
    labels: (labels || []).concat([RELEASE_FAIL_LABEL]).join(","),
    q: ISSUE_ID,
    type: "issues",
    limit: 1,
    sort: "latest",
  });
  const existingIssue = existingIssues?.[0];
  debug("existing issue: %o", existingIssue);

  const canCommentOnOrCreateIssue = failCommentCondition
    ? template(failCommentCondition)({ ...context, issue: existingIssue })
    : true;

  if (!canCommentOnOrCreateIssue) {
    logger.log("Skip commenting on or creating an issue.");
    return;
  }

  const body = failComment
    ? template(failComment)({ branch, errors })
    : getFailComment(branch, errors);

  if (existingIssue) {
    logger.log("Found existing semantic-release issue #%d.", existingIssue.number);

    debug("create comment with: %o", { owner, repo, index: existingIssue.number, body });

    const {
      data: { html_url: url },
    } = await api.repos.issueCreateComment(owner, repo, existingIssue.number, { body });
    logger.log("Added comment to issue #%d: %s.", existingIssue.number, url);
  } else {
    const newIssueBody = {
      body: `${body}\n\n${ISSUE_ID}`,
      assignees: assignees,
      labels: (labels || []).concat([RELEASE_FAIL_LABEL]),
      title: failTitle,
    };
    debug("create issue with: %o", newIssueBody);

    const {
      data: { number: issueNumber, html_url: url },
    } = await api.repos.issueCreateIssue(owner, repo, newIssueBody);
    logger.log("Created issue #%d: %s.", issueNumber, url);
  }
};
