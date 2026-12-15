// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import debugFactory from "debug";
import { forgejoApi } from "forgejo-js";
import { isEqual, template, uniqWith } from "lodash-es";

import getSuccessComment from "./get-success-comment.js";
import parseGitUrl from "./parse-git-url.js";
import resolveConfig from "./resolve-config.js";

const debug = debugFactory("semantic-release-forgejo");

export default async (pluginConfig, context) => {
  const {
    options: { repositoryUrl },
    nextRelease,
    logger,
    commits,
    releases,
  } = context;
  const { forgejoToken, forgejoUrl, customFetch, successComment, successCommentCondition } =
    resolveConfig(pluginConfig, context);

  if (successCommentCondition === false) {
    logger.log("Skip commenting on pull requests.");
    return;
  }

  const api = forgejoApi(forgejoUrl, { token: forgejoToken, customFetch });

  // In case the repo changed name, get the new `repo`/`owner` as the search API will not follow redirects
  const { owner: parsedOwner, repo: parsedRepo } = parseGitUrl(repositoryUrl);
  const {
    data: { full_name },
  } = await api.repos.repoGet(parsedOwner, parsedRepo);
  const [owner, repo] = full_name.split("/");

  const releaseInfos = releases.filter((release) => Boolean(release.name));
  try {
    const postCommentToPullRequest = (pullRequest) => {
      const canCommentOnPullRequest = successCommentCondition
        ? template(successCommentCondition)({ ...context, pullRequest })
        : true;

      if (canCommentOnPullRequest) {
        const body = successComment
          ? template(successComment)({ ...context, pullRequest })
          : getSuccessComment(pullRequest, releaseInfos, nextRelease);

        debug("Commenting on PR #%s (%s)", pullRequest.number, pullRequest.url);
        return api.repos.issueCreateComment(owner, repo, pullRequest.number, { body });
      } else {
        logger.log("Skip commenting on pull request #%d.", pullRequest.number);
      }
    };

    const getRelatedPullRequest = async (commitHash) => {
      debug("Getting PR related to commit %s", commitHash);
      const { data } = await api.repos.repoGetCommitPullRequest(owner, repo, commitHash);
      return data;
    };

    const relatedPullRequests = uniqWith(
      await Promise.all(commits.map((commit) => getRelatedPullRequest(commit.hash))),
      isEqual,
    );
    await Promise.all(
      relatedPullRequests.map((pullRequest) => postCommentToPullRequest(pullRequest)),
    );
  } catch (error) {
    logger.error("An error occurred while commenting on related pull requests:\n%O", error);
    throw error;
  }
};
