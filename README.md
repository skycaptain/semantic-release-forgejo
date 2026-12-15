# semantic-release-forgejo

[**semantic-release**](https://github.com/semantic-release/semantic-release) plugin to publish a
[Forgejo release](https://forgejo.org/docs/latest/user/releases/).

[![Build Status](https://github.com/skycaptain/semantic-release-forgejo/workflows/Test/badge.svg)](https://github.com/skycaptain/semantic-release-forgejo/actions?query=workflow%3ATest+branch%3Amain) [![npm latest version](https://img.shields.io/npm/v/semantic-release-forgejo/latest.svg)](https://www.npmjs.com/package/semantic-release-forgejo)
[![npm next version](https://img.shields.io/npm/v/semantic-release-forgejo/next.svg)](https://www.npmjs.com/package/semantic-release-forgejo)

| Step               | Description                                                                                                           |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `verifyConditions` | Verify the presence and the validity of the authentication (set via [environment variables](#environment-variables)). |
| `publish`          | Publish a [Forgejo release](https://forgejo.org/docs/latest/user/releases/).                                          |
| `success`          | Add a comment to each Forgejo Pull Request included in the release.                                                   |
| `fail`             | Open or update a Forgejo Issue with information about the errors that caused the release to fail.                     |

## Install

```shell
bun add -D semantic-release-forgejo
```

Or with npm:

```shell
npm install -D semantic-release-forgejo
```

Requires Node.js >= 26.13 and `semantic-release` >= 26.0.0.

## Usage

The plugin can be configured in the [**semantic-release** configuration file](https://github.com/semantic-release/semantic-release/blob/master/docs/usage/configuration.md#configuration):

```json
{
  "branches": ["main"],
  "plugins": [
    "@semantic-release/commit-analyzer",
    "@semantic-release/release-notes-generator",
    [
      "semantic-release-forgejo",
      {
        "forgejoUrl": "https://codeberg.org",
        "assets": [
          { "path": "dist/asset.min.css", "name": "asset.min.css" },
          { "path": "dist/asset.min.js", "name": "v${nextRelease.version}.js" }
        ]
      }
    ]
  ]
}
```

With this example, [Forgejo releases](https://forgejo.org/docs/latest/user/releases/) will be published to `https://codeberg.org`.

## Configuration

### Forgejo authentication

The Forgejo authentication configuration is **required** and must be set via
[environment variables](#environment-variables).

Create a [Forgejo access token](https://forgejo.org/docs/latest/user/api-usage/#authentication) with [appropriate token scopes](https://forgejo.org/docs/latest/user/token-scope/) (`write:repository` and `write:issue`, plus `read:user`) and make it available in your CI environment via the `FORGEJO_TOKEN` environment variable.

**Note**: When running with [`dryRun`](https://semantic-release.gitbook.io/semantic-release/usage/configuration#dryrun), read access to the repository is sufficient.

### Environment variables

| Variable                              | Description                                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------------- |
| `FORGEJO_TOKEN`                       | **Required.** The access token used to authenticate with Forgejo.                       |
| `FORGEJO_SERVER_URL` or `FORGEJO_URL` | The Forgejo instance URL (e.g. `https://codeberg.org`).                                 |
| `GITEA_SERVER_URL` or `GITEA_URL`     | Fallback Forgejo/Gitea instance URL when `FORGEJO_*` is not set.                        |
| `HTTP_PROXY` or `HTTPS_PROXY`         | HTTP or HTTPS proxy to use (lowercase `http_proxy` / `https_proxy` are also supported). |
| `NO_PROXY`                            | Patterns for which the proxy should be ignored (`no_proxy` is also supported).          |

#### Proxy configuration

The plugin supports routing requests through an HTTP/HTTPS proxy via `undici`'s `EnvHttpProxyAgent`.

Configure a proxy via `HTTPS_PROXY`: `HTTPS_PROXY=http://proxyurl.com:8080`.

If your proxy requires authentication, include credentials in the URL: `HTTPS_PROXY=http://user:password@proxyurl.com:8080`.

If your Forgejo instance is exposed over plain HTTP (not recommended), use `HTTP_PROXY` instead.

To bypass the proxy for specific hosts, set `NO_PROXY`: `NO_PROXY=*.host.com,host.com`.

### Options

| Option                    | Description                                                                                                                                       | Default                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `forgejoUrl`              | The Forgejo instance URL.                                                                                                                         | `FORGEJO_SERVER_URL`, `FORGEJO_URL`, `GITEA_SERVER_URL`, or `GITEA_URL` environment variable. |
| `assets`                  | A glob or array of globs/objects describing files to upload as release attachments. See [assets](#assets).                                        | -                                                                                             |
| `draftRelease`            | Set to `true` to create a draft release instead of publishing it immediately.                                                                     | `false`                                                                                       |
| `releaseNameTemplate`     | Lodash template for the Forgejo release title.                                                                                                    | `"<%= nextRelease.name %>"`                                                                   |
| `releaseBodyTemplate`     | Lodash template for the Forgejo release description.                                                                                              | `"<%= nextRelease.notes %>"`                                                                  |
| `successComment`          | Comment added to each Pull Request included in the release. Set to `false` to disable. See [successComment](#successcomment).                     | Default release summary comment with release links.                                           |
| `successCommentCondition` | Condition controlling when to comment on Pull Requests. Set to `false` to disable. See [successCommentCondition](#successcommentcondition).       | -                                                                                             |
| `failTitle`               | Title of the issue created when a release fails. Set to `false` to disable.                                                                       | `"The automated release is failing 🚨"`                                                       |
| `failComment`             | Content of the issue created when a release fails. Set to `false` to disable. See [failComment](#failcomment).                                    | Friendly message with links to **semantic-release** documentation and the list of errors.     |
| `failCommentCondition`    | Condition controlling when to create or comment on a failure issue. Set to `false` to disable. See [failCommentCondition](#failcommentcondition). | -                                                                                             |
| `labels`                  | Array of labels to add to the failure issue. Set to `false` to disable additional labels.                                                         | `["semantic-release"]`                                                                        |
| `assignees`               | Array of Forgejo usernames to assign to the failure issue.                                                                                        | -                                                                                             |
| `releasedLabels`          | Array of labels (supporting Lodash templating) for released items. Set to `false` to disable.                                                     | ``[`released<%= nextRelease.channel ? ` on @${nextRelease.channel}` : "" %>`]``               |
| `addReleases`             | Whether to add links to other releases in the release body (`"top"`, `"bottom"`, or `false`).                                                     | `false`                                                                                       |

#### assets

Can be a glob `String` or an `Array` of glob `String`s, arrays of glob `String`s, and `Object`s with the following properties:

| Property | Description                                                                                                                       | Default                              |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `path`   | **Required.** A glob (or array of globs) identifying the file(s) to upload as release attachments.                                | -                                    |
| `name`   | Name of the uploaded attachment on the Forgejo release. Ignored if `path` matches more than one file. Supports Lodash templating. | File name extracted from the `path`. |

Each entry in the `assets` `Array` is globbed individually. A glob can be a `String` (`"dist/**/*.js"` or `"dist/mylib.js"`) or an `Array` of `String`s globbed together (`["dist/**", "!**/*.css"]`).

If a directory is configured, all files under that directory and its subdirectories will be included.

**Note**: If a file matches an entry in `assets`, it will be included even if it is also matched by `.gitignore`.

##### assets examples

`'dist/*.js'`: include all `.js` files in the `dist` directory, excluding subdirectories.

`[['dist', '!**/*.css']]`: include all files in `dist` and its subdirectories excluding `.css` files.

`[{ path: 'dist/MyLibrary.js', name: 'MyLibrary.js' }, { path: 'dist/MyLibrary.css', name: 'MyLibrary.css' }]`: upload `dist/MyLibrary.js` and `dist/MyLibrary.css` with explicit attachment names.

`[['dist/**/*.{js,css}', '!**/*.min.*'], { path: 'build/MyLibrary.zip', name: 'MyLibrary-v${nextRelease.version}.zip' }]`: upload non-minified `.js`/`.css` files plus a versioned archive.

#### successComment

The Pull Request comment is generated with a [Lodash template](https://lodash.com/docs#template). The following variables are available:

| Parameter     | Description                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `branch`      | `Object` with `name`, `type`, `channel`, `range`, and `prerelease` properties of the branch from which the release is done. |
| `lastRelease` | `Object` with `version`, `channel`, `gitTag`, and `gitHead` of the last release.                                            |
| `nextRelease` | `Object` with `version`, `channel`, `gitTag`, `gitHead`, and `notes` of the release being done.                             |
| `commits`     | `Array` of commit `Object`s with `hash`, `subject`, `body`, `message`, and `author`.                                        |
| `releases`    | `Array` of release `Object`s for each published release, with optional metadata such as `name` and `url`.                   |
| `pullRequest` | The [Forgejo API PullRequest object](https://forgejo.org/docs/latest/user/api-usage/) the comment will be posted to.        |

#### successCommentCondition

The success comment condition is evaluated with a [Lodash template](https://lodash.com/docs#template) using the same variables as [`successComment`](#successcomment).

##### successCommentCondition examples

- Do not create any comments: set to `false` or `"<% return false; %>"`
- Filter by Pull Request labels: `"<% return pullRequest.labels?.some((l) => l.name === 'semantic-release-relevant') %>"`

#### failComment

The failure issue body is generated with a [Lodash template](https://lodash.com/docs#template). The following variables are available:

| Parameter | Description                                                                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `branch`  | The branch from which the release failed.                                                                                                          |
| `errors`  | An `Array` of [SemanticReleaseError](https://github.com/semantic-release/error) objects, each with `message`, `code`, `pluginName`, and `details`. |

##### failComment example

The `failComment` `"This release from branch ${branch.name} failed due to:\n- ${errors.map(err => err.message).join('\n- ')}"` generates:

> This release from branch main failed due to:
>
> - Error message 1
> - Error message 2

#### failCommentCondition

The fail comment condition is evaluated with a [Lodash template](https://lodash.com/docs#template). The following variables are available:

| Parameter     | Description                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `branch`      | `Object` with `name`, `type`, `channel`, `range`, and `prerelease` properties of the branch from which the release is done. |
| `lastRelease` | `Object` with `version`, `channel`, `gitTag`, and `gitHead` of the last release.                                            |
| `nextRelease` | `Object` with `version`, `channel`, `gitTag`, `gitHead`, and `notes` of the release being done.                             |
| `commits`     | `Array` of commit `Object`s with `hash`, `subject`, `body`, `message`, and `author`.                                        |
| `releases`    | `Array` of release `Object`s for each published release.                                                                    |
| `issue`       | The existing open Forgejo API Issue object, if one exists.                                                                  |

##### failCommentCondition examples

- Do not create or comment on issues: set to `false` or `"<% return false; %>"`
- Only report failures on `main`: `"<% return branch.name === 'main' %>"`
- Skip commenting when an open issue has a `wip` label: `"<% return !issue?.labels?.some((l) => l.name === 'wip') %>"`

## Compatibility

The latest version of this plugin is compatible with all [currently-supported versions of Forgejo](https://forgejo.org/docs/latest/admin/release-schedule/). This plugin is not guaranteed to work with unsupported versions of Forgejo.
