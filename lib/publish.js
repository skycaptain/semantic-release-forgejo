// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import { readFile, stat } from "node:fs/promises";
import { basename, resolve } from "node:path";

import debugFactory from "debug";
import { forgejoApi } from "forgejo-js";
import { isPlainObject, template } from "lodash-es";
import { RELEASE_NAME } from "./definitions/constants.js";
import globAssets from "./glob-assets.js";
import isPrerelease from "./is-prerelease.js";
import parseGitUrl from "./parse-git-url.js";
import resolveConfig from "./resolve-config.js";

const debug = debugFactory("semantic-release-forgejo");

export default async (pluginConfig, context) => {
  const {
    cwd,
    options: { repositoryUrl },
    branch,
    nextRelease: { gitTag },
    logger,
  } = context;
  const {
    forgejoToken,
    forgejoUrl,
    customFetch,
    assets,
    draftRelease,
    releaseNameTemplate,
    releaseBodyTemplate,
  } = resolveConfig(pluginConfig, context);
  const { owner, repo } = parseGitUrl(repositoryUrl);
  const api = forgejoApi(forgejoUrl, { token: forgejoToken, customFetch });

  const releaseBody = {
    body: template(releaseBodyTemplate)(context),
    name: template(releaseNameTemplate)(context),
    prerelease: isPrerelease(branch),
    tag_name: gitTag,
    target_commitish: branch.name,
  };
  debug("release body: %o", releaseBody);

  if (!assets || assets.length === 0) {
    // When there are no assets, publish directly (or as draft if draftRelease is set).
    const body = draftRelease ? { ...releaseBody, draft: true } : releaseBody;
    const {
      data: { html_url: url, id: releaseId },
    } = await api.repos.repoCreateRelease(owner, repo, body);

    if (draftRelease) {
      logger.log("Created Forgejo draft release: %s", url);
    } else {
      logger.log("Published Forgejo release: %s", url);
    }

    return { url, name: RELEASE_NAME, id: releaseId };
  }

  // We'll create a draft release, append the assets to it, and then publish it.
  // This is so that the assets are available when we get a Forgejo release event.
  const {
    data: { html_url: draftUrl, id: releaseId },
  } = await api.repos.repoCreateRelease(owner, repo, { ...releaseBody, draft: true });

  // Append assets to the release
  const globbedAssets = await globAssets(context, assets);
  debug("globbed assets: %o", globbedAssets);

  await Promise.all(
    globbedAssets.map(async (asset) => {
      const filePath = isPlainObject(asset) ? asset.path : asset;
      const resolved = resolve(cwd, filePath);
      debug("file path: %o", resolved);

      let file;
      try {
        file = await stat(resolved);
      } catch {
        logger.error("The asset %s cannot be read, and will be ignored.", filePath);
        return;
      }
      if (!file?.isFile()) {
        logger.error("The asset %s is not a file, and will be ignored.", resolved);
        return;
      }

      const fileName = template(asset.name || basename(filePath))(context);
      debug("file name: %o", fileName);

      const fileContent = await readFile(resolved);
      const {
        data: { browser_download_url: downloadUrl },
      } = await api.repos.repoCreateReleaseAttachment(
        owner,
        repo,
        releaseId,
        { attachment: new Blob([fileContent]) },
        { name: fileName },
      );
      logger.log("Published file %s", downloadUrl);
    }),
  );

  if (draftRelease) {
    // If we want to create a draft we don't need to update the release again
    logger.log("Created Forgejo draft release: %s", draftUrl);
    return { url: draftUrl, name: RELEASE_NAME, id: releaseId };
  }

  const {
    data: { html_url: url },
  } = await api.repos.repoEditRelease(owner, repo, releaseId, { draft: false });
  logger.log("Published Forgejo release: %s", url);

  return { url, name: RELEASE_NAME, id: releaseId };
};
