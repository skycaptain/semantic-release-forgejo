// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import { HOME_URL } from "./definitions/constants.js";

const linkify = (releaseInfo) =>
  `${releaseInfo.url ? `[${releaseInfo.name}](${releaseInfo.url})` : `\`${releaseInfo.name}\``}`;

export default (issueOrPullRequest, releaseInfos, nextRelease) =>
  `:tada: This ${
    issueOrPullRequest.pull_request ? "PR is included" : "issue has been resolved"
  } in version ${nextRelease.version} :tada:${
    releaseInfos.length > 0
      ? `\n\nThe release is available on${
          releaseInfos.length === 1
            ? ` ${linkify(releaseInfos[0])}`
            : `:\n${releaseInfos.map((releaseInfo) => `- ${linkify(releaseInfo)}`).join("\n")}`
        }`
      : ""
  }

Your **[semantic-release](${HOME_URL})** bot :package::rocket:`;
