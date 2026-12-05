// Claude Created these Test Files.

/** @jest-environment jsdom */

const fs = require("fs");
const path = require("path");

const JS_DIR = path.resolve(__dirname, "../../src/spike/static/js");

// Run a browser script and hand back the named functions/constants.
// Scripts have no `export`, so we append a return statement to the source.
function loadScript(file, names) {
  const code = fs.readFileSync(path.join(JS_DIR, file), "utf8");
  return new Function(`${code}\n;return { ${names.join(", ")} };`)();
}

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

// Replace fetch with a fake keyed by URL. A route is {status, body} or a function.
function mockFetch(routes) {
  global.fetch = jest.fn(async (url, options) => {
    const route = routes[url];
    if (!route) return jsonResponse(404, { message: `no mock for ${url}` });
    if (typeof route === "function") return route(options);
    return jsonResponse(route.status ?? 200, route.body);
  });
}

// Wait for pending promises (async handlers) to settle.
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

// jsdom can't navigate, so swap location for a plain object we can inspect.
function setLocation(props = {}) {
  delete window.location;
  window.location = { href: "", pathname: "/", search: "", ...props };
}

module.exports = { loadScript, jsonResponse, mockFetch, flush, setLocation };