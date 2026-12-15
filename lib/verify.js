// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import debugFactory from "debug";
import { forgejoApi } from "forgejo-js";
import { isArray, isNil, isPlainObject, isString } from "lodash-es";
import getError from "./get-error.js";
import parseGitUrl from "./parse-git-url.js";
import resolveConfig from "./resolve-config.js";

const debug = debugFactory("semantic-release-forgejo");

const isNonEmptyString = (value) => isString(value) && value.trim();
const isStringOrStringArray = (value) =>
  isNonEmptyString(value) || (isArray(value) && value.every((item) => isNonEmptyString(item)));
const isArrayOf = (validator) => (array) =>
  isArray(array) && array.every((value) => validator(value));
const canBeDisabled = (validator) => (value) => value === false || validator(value);

const VALIDATORS = {
  assets: isArrayOf(
    (asset) =>
      isStringOrStringArray(asset) ||
      (isPlainObject(asset) && (isNonEmptyString(asset.url) || isStringOrStringArray(asset.path))),
  ),
  successComment: canBeDisabled(isNonEmptyString),
  successCommentCondition: canBeDisabled(isNonEmptyString),
  failTitle: canBeDisabled(isNonEmptyString),
  failComment: canBeDisabled(isNonEmptyString),
  failCommentCondition: canBeDisabled(isNonEmptyString),
  labels: canBeDisabled(isArrayOf(isNonEmptyString)),
  assignees: isArrayOf(isNonEmptyString),
  releasedLabels: canBeDisabled(isArrayOf(isNonEmptyString)),
  releaseBodyTemplate: isNonEmptyString,
  releaseNameTemplate: isNonEmptyString,
};

export default async (pluginConfig, context) => {
  const {
    options: { repositoryUrl },
    logger,
  } = context;
  const { forgejoToken, forgejoUrl, customFetch, ...options } = resolveConfig(
    pluginConfig,
    context,
  );

  const isValid = (option, value) => {
    const validator = VALIDATORS[option];
    return isNil(value) || isNil(validator) || VALIDATORS[option](value);
  };

  const errors = Object.entries({ ...options })
    .filter(([option, value]) => !isValid(option, value))
    .map(([option, value]) => getError(`EINVALID${option.toUpperCase()}`, { [option]: value }));

  if (!forgejoToken) {
    errors.push(getError("ENOFORGEJOTOKEN", { repositoryUrl }));
  } else {
    logger.log("Verify Forgejo authentication for %s", forgejoUrl);
    const api = forgejoApi(forgejoUrl, { token: forgejoToken, customFetch });

    // In case the repo changed name, get the new `repo`/`owner` as the search API will not follow redirects
    const { owner: parsedOwner, repo: parsedRepo } = parseGitUrl(repositoryUrl);
    const {
      data: { full_name: repoPath },
    } = await api.repos.repoGet(parsedOwner, parsedRepo);

    debug("repoPath: %o", repoPath);

    if (!repoPath) {
      errors.push(getError("EINVALIDFORGEJOPATH"));
    } else {
      const [owner, repo] = repoPath.split("/");

      try {
        const {
          data: { login: username },
        } = await api.user.userGetCurrent();
        debug("Authenticated as %s", username);

        // Check the actual permission level for the user
        const {
          data: { permission },
        } = await api.repos.repoGetRepoPermissions(owner, repo, username);
        debug("User %s has permission level '%s' on %s", username, permission, repoPath);

        const canPush = permission === "owner" || permission === "admin" || permission === "write";
        const canPull = canPush || permission === "read";

        if (context.options.dryRun && !canPull) {
          errors.push(getError("EGLNOPULLPERMISSION", { projectPath: repoPath }));
        } else if (!context.options.dryRun && !canPush) {
          errors.push(getError("EGLNOPUSHPERMISSION", { projectPath: repoPath }));
        }
      } catch (error) {
        if (error.status === 401) {
          errors.push(getError("EINVALIDFORGEJOTOKEN", { projectPath: repoPath }));
        } else if (error.status === 404) {
          errors.push(getError("EMISSINGREPO", { projectPath: repoPath }));
        } else {
          throw error;
        }
      }
    }
  }

  if (errors.length > 0) {
    throw new AggregateError(errors);
  }
};
