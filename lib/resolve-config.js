// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import { castArray, isNil } from "lodash-es";
import { EnvHttpProxyAgent, fetch } from "undici";

export default (
  {
    forgejoUrl,
    customFetch: customFetchOverride,
    assets,
    successComment,
    successCommentCondition,
    failTitle,
    failComment,
    failCommentCondition,
    labels,
    assignees,
    releasedLabels,
    addReleases,
    draftRelease,
    releaseNameTemplate,
    releaseBodyTemplate,
  },
  {
    env: {
      FORGEJO_SERVER_URL,
      FORGEJO_URL,
      FORGEJO_TOKEN,
      GITEA_SERVER_URL,
      GITEA_URL,
      HTTP_PROXY,
      HTTPS_PROXY,
      NO_PROXY,
      http_proxy,
      https_proxy,
      no_proxy,
    } = {},
  },
) => {
  const httpProxy = HTTP_PROXY || http_proxy;
  const httpsProxy = HTTPS_PROXY || https_proxy;
  const noProxy = NO_PROXY || no_proxy;

  return {
    forgejoToken: FORGEJO_TOKEN,
    forgejoUrl: forgejoUrl || FORGEJO_SERVER_URL || FORGEJO_URL || GITEA_SERVER_URL || GITEA_URL,
    customFetch: customFetchOverride ?? getProxyAwareFetch(httpProxy, httpsProxy, noProxy),
    assets: assets ? castArray(assets) : assets,
    successComment,
    successCommentCondition,
    failTitle: isNil(failTitle) ? "The automated release is failing 🚨" : failTitle,
    failComment,
    failCommentCondition,
    labels: isNil(labels) ? ["semantic-release"] : labels === false ? false : castArray(labels),
    assignees: assignees ? castArray(assignees) : assignees,
    releasedLabels: isNil(releasedLabels)
      ? [`released<%= nextRelease.channel ? \` on @\${nextRelease.channel}\` : "" %>`]
      : releasedLabels === false
        ? false
        : castArray(releasedLabels),
    addReleases: isNil(addReleases) ? false : addReleases,
    draftRelease: isNil(draftRelease) ? false : draftRelease,
    releaseBodyTemplate: !isNil(releaseBodyTemplate)
      ? releaseBodyTemplate
      : "<%= nextRelease.notes %>",
    releaseNameTemplate: !isNil(releaseNameTemplate)
      ? releaseNameTemplate
      : "<%= nextRelease.name %>",
  };
};

function getProxyAwareFetch(httpProxy, httpsProxy, noProxy) {
  if (!httpProxy && !httpsProxy) {
    return undefined;
  }

  const dispatcher = new EnvHttpProxyAgent({ httpProxy, httpsProxy, noProxy });

  return (requestUrl, init = {}) =>
    init.dispatcher ? fetch(requestUrl, init) : fetch(requestUrl, { ...init, dispatcher });
}
