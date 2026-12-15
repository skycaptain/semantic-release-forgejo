// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import failForgejo from "./lib/fail.js";
import publishForgejo from "./lib/publish.js";
import successForgejo from "./lib/success.js";
import verifyForgejo from "./lib/verify.js";

let verified;

export async function verifyConditions(pluginConfig, context) {
  await verifyForgejo(pluginConfig, context);
  verified = true;
}

export async function publish(pluginConfig, context) {
  if (!verified) {
    await verifyForgejo(pluginConfig, context);
    verified = true;
  }

  return publishForgejo(pluginConfig, context);
}

export async function success(pluginConfig, context) {
  if (!verified) {
    await verifyForgejo(pluginConfig, context);
    verified = true;
  }

  return successForgejo(pluginConfig, context);
}

export async function fail(pluginConfig, context) {
  if (!verified) {
    await verifyForgejo(pluginConfig, context);
    verified = true;
  }

  return failForgejo(pluginConfig, context);
}
