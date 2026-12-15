// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import { inspect } from "node:util";

import pkg from "../../package.json" with { type: "json" };

const [homepage] = pkg.homepage.split("#");
const stringify = (object) =>
  inspect(object, { breakLength: Number.POSITIVE_INFINITY, depth: 2, maxArrayLength: 5 });
const linkify = (file) => `${homepage}/blob/main/${file}`;

export default {
  EINVALIDASSETS: ({ assets }) => ({
    message: "Invalid `assets` option.",
    details: `The [assets option](${linkify("README.md#assets")}) must be an \`Array\` of \`Strings\` or \`Objects\` with a \`path\` property.

Your configuration for the \`assets\` option is \`${stringify(assets)}\`.`,
  }),

  EINVALIDSUCCESSCOMMENT: ({ successComment }) => ({
    message: "Invalid `successComment` option.",
    details: `The [successComment option](${linkify("README.md#successcomment")}) if defined, must be a non empty \`String\`.

Your configuration for the \`successComment\` option is \`${stringify(successComment)}\`.`,
  }),

  EINVALIDFAILTITLE: ({ failTitle }) => ({
    message: "Invalid `failTitle` option.",
    details: `The [failTitle option](${linkify("README.md#failtitle")}) if defined, must be a non empty \`String\`.

Your configuration for the \`failTitle\` option is \`${stringify(failTitle)}\`.`,
  }),

  EINVALIDFAILCOMMENT: ({ failComment }) => ({
    message: "Invalid `failComment` option.",
    details: `The [failComment option](${linkify("README.md#failcomment")}) if defined, must be a non empty \`String\`.

Your configuration for the \`failComment\` option is \`${stringify(failComment)}\`.`,
  }),

  EINVALIDLABELS: ({ labels }) => ({
    message: "Invalid `labels` option.",
    details: `The [labels option](${linkify("README.md#labels")}) if defined, must be a non empty \`String\`.

Your configuration for the \`labels\` option is \`${stringify(labels)}\`.`,
  }),

  EINVALIDASSIGNEES: ({ assignees }) => ({
    message: "Invalid `assignees` option.",
    details: `The [assignees option](${linkify("README.md#assignees")}) if defined, must be an \`Array\` of non empty \`String\`.

Your configuration for the \`assignees\` option is \`${stringify(assignees)}\`.`,
  }),

  EINVALIDRELEASEDLABELS: ({ releasedLabels }) => ({
    message: "Invalid `releasedLabels` option.",
    details: `The [releasedLabels option](${linkify("README.md#releasedlabels")}) if defined, must be an \`Array\` of non empty \`String\`.

Your configuration for the \`releasedLabels\` option is \`${stringify(releasedLabels)}\`.`,
  }),

  EINVALIDFORGEJOPATH: () => ({
    message: "The git repository URL is not a valid Forgejo URL.",
    details: `The **semantic-release** \`repositoryUrl\` option must a valid Git URL with the format \`<Forgejo_URL>/<owner>/<repo>.git\`.

By default the \`repositoryUrl\` option is retrieved from the \`repository\` property of your \`package.json\` or the [git origin url](https://git-scm.com/book/en/v2/Git-Basics-Working-with-Remotes) of the repository cloned by your CI environment.`,
  }),

  EMISSINGREPO: ({ projectPath }) => ({
    message: `The repository ${projectPath} doesn't exist.`,
    details: `The **semantic-release** \`repositoryUrl\` option must refer to your Forgejo repository. The repository must be accessible with the [Forgejo API](https://forgejo.org/docs/latest/user/api-usage/).

By default the \`repositoryUrl\` option is retrieved from the \`repository\` property of your \`package.json\` or the [git origin url](https://git-scm.com/book/en/v2/Git-Basics-Working-with-Remotes) of the repository cloned by your CI environment.`,
  }),

  EGLNOPUSHPERMISSION: ({ projectPath }) => ({
    message: `The Forgejo token doesn't allow to push on the repository ${projectPath}.`,
    details: `The user associated with the [Forgejo token](${linkify("README.md#forgejo-authentication")}) configured in the \`FORGEJO_TOKEN\` environment variable must allows to push to the repository ${projectPath}.

Please make sure the Forgejo access token has the [permission to push](https://forgejo.org/docs/latest/user/token-scope/) to the repository ${projectPath}.`,
  }),

  EGLNOPULLPERMISSION: ({ projectPath }) => ({
    message: `The Forgejo token doesn't allow to pull from the repository ${projectPath}.`,
    details: `The user associated with the [Forgejo token](${linkify("README.md#forgejo-authentication")}) configured in the \`FORGEJO_TOKEN\` environment variable must allow pull from the repository ${projectPath}.

Please make sure the Forgejo access token has the [permission to pull](https://forgejo.org/docs/latest/user/token-scope/) from the repository ${projectPath}.`,
  }),

  ENOFORGEJOTOKEN: ({ repositoryUrl }) => ({
    message: "No Forgejo token specified.",
    details: `A [Forgejo access token](${linkify("README.md#forgejo-authentication")}) must be created and set in the \`FORGEJO_TOKEN\` environment variable on your CI environment.

Please make sure to create a [Forgejo access token](https://forgejo.org/docs/latest/user/api-usage/#authentication) and to set it in the \`FORGEJO_TOKEN\` environment variable on your CI environment. The token must allow to push to the repository ${repositoryUrl}.`,
  }),

  EINVALIDFORGEJOTOKEN: ({ projectPath }) => ({
    message: "Invalid Forgejo token.",
    details: `The [Forgejo token](${linkify("README.md#forgejo-authentication")}) configured in the \`FORGEJO_TOKEN\` environment variable must be a valid [access token](https://forgejo.org/docs/latest/user/api-usage/#authentication) allowing to push to the repository ${projectPath}.

Please make sure to set the \`FORGEJO_TOKEN\` environment variable in your CI with the exact value of the access token.`,
  }),

  EINVALIDRELEASEBODYTEMPLATE: ({ releaseBodyTemplate }) => ({
    message: "Invalid `releaseBodyTemplate` option.",
    details: `The [releaseBodyTemplate option](${linkify("README.md#releasebodytemplate")}) if defined, must be a non empty \`String\`.

Your configuration for the \`releaseBodyTemplate\` option is \`${stringify(releaseBodyTemplate)}\`.`,
  }),

  EINVALIDRELEASENAMETEMPLATE: ({ releaseNameTemplate }) => ({
    message: "Invalid `releaseNameTemplate` option.",
    details: `The [releaseNameTemplate option](${linkify("README.md#releasenametemplate")}) if defined, must be a non empty \`String\`.

Your configuration for the \`releaseNameTemplate\` option is \`${stringify(releaseNameTemplate)}\`.`,
  }),
};
