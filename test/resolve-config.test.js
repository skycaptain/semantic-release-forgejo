// Skycaptain: Semantic Release Plugin for Forgejo
//
// SPDX-License-Identifier: MIT
//
import http from "node:http";

import test from "ava";
import { Agent } from "undici";

import resolveConfig from "../lib/resolve-config.js";

async function startMockProxy() {
  let proxyCount = 0;
  const server = http.createServer((req, res) => {
    proxyCount += 1;
    res.writeHead(200, { "content-type": "application/json", connection: "close" });
    res.end(JSON.stringify({ proxied: true, url: req.url }));
  });
  server.on("connect", (req, socket) => {
    proxyCount += 1;
    socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    socket.once("data", () => {
      const body = JSON.stringify({ proxied: true, url: req.url });
      socket.end(
        `HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n${body}`,
      );
    });
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  return {
    url: `http://127.0.0.1:${port}`,
    getProxyCount: () => proxyCount,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  };
}

async function startDirectServer() {
  let requestCount = 0;
  const server = http.createServer((_req, res) => {
    requestCount += 1;
    res.writeHead(200, { "content-type": "application/json", connection: "close" });
    res.end(JSON.stringify({ proxied: false }));
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  return {
    port,
    url: `http://127.0.0.1:${port}`,
    getRequestCount: () => requestCount,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  };
}

test("No proxy env returns undefined customFetch", (t) => {
  const config = resolveConfig({}, { env: {} });

  t.is(config.customFetch, undefined);
});

test("Resolves disabled and array-wrapped options", (t) => {
  const disabled = resolveConfig({ labels: false, releasedLabels: false }, { env: {} });
  t.is(disabled.labels, false);
  t.is(disabled.releasedLabels, false);

  const custom = resolveConfig({ labels: "custom", releasedLabels: "released" }, { env: {} });
  t.deepEqual(custom.labels, ["custom"]);
  t.deepEqual(custom.releasedLabels, ["released"]);
});

test("Custom fetch override takes precedence over proxy env", (t) => {
  const override = () => {};
  const config = resolveConfig(
    { customFetch: override },
    { env: { HTTP_PROXY: "http://127.0.0.1:8080" } },
  );

  t.is(config.customFetch, override);
});

test("Proxy env creates customFetch function for HTTP and HTTPS", (t) => {
  const httpConfig = resolveConfig({}, { env: { HTTP_PROXY: "http://127.0.0.1:8080" } });
  const httpsConfig = resolveConfig({}, { env: { https_proxy: "http://127.0.0.1:8080" } });

  t.is(typeof httpConfig.customFetch, "function");
  t.is(typeof httpsConfig.customFetch, "function");
});

test("Proxy-aware fetch routes HTTP requests through HTTP_PROXY", async (t) => {
  const proxy = await startMockProxy();
  t.teardown(() => proxy.close());

  const { customFetch } = resolveConfig(
    {},
    {
      env: {
        HTTP_PROXY: proxy.url,
        NO_PROXY: "",
      },
    },
  );

  const response = await customFetch("http://target.example.test/api");
  t.is(response.status, 200);
  t.deepEqual(await response.json(), { proxied: true, url: "http://target.example.test/api" });
  t.is(proxy.getProxyCount(), 1);
});

test("Proxy-aware fetch bypasses proxy when host matches NO_PROXY", async (t) => {
  const proxy = await startMockProxy();
  const direct = await startDirectServer();
  t.teardown(async () => {
    await proxy.close();
    await direct.close();
  });

  const { customFetch } = resolveConfig(
    {},
    {
      env: {
        http_proxy: proxy.url,
        no_proxy: "127.0.0.1",
      },
    },
  );

  const response = await customFetch(`${direct.url}/api`);
  t.is(response.status, 200);
  t.deepEqual(await response.json(), { proxied: false });
  t.is(proxy.getProxyCount(), 0);
  t.is(direct.getRequestCount(), 1);
});

test("Proxy-aware fetch respects caller-provided dispatcher", async (t) => {
  const proxy = await startMockProxy();
  const direct = await startDirectServer();
  const customDispatcher = new Agent();
  t.teardown(async () => {
    await customDispatcher.close();
    await proxy.close();
    await direct.close();
  });

  const { customFetch } = resolveConfig(
    {},
    {
      env: {
        HTTP_PROXY: proxy.url,
        NO_PROXY: "",
      },
    },
  );

  const response = await customFetch(`${direct.url}/api`, { dispatcher: customDispatcher });
  t.is(response.status, 200);
  t.deepEqual(await response.json(), { proxied: false });
  t.is(proxy.getProxyCount(), 0);
  t.is(direct.getRequestCount(), 1);
});
