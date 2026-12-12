// Entry point of the `soweread` Worker (wrangler.jsonc).
//
// Pages, sitemap.xml, robots.txt and the rest of out/ are Workers static
// assets: Cloudflare serves them before this code would run, so a normal page
// view never reaches it. Only a URL that matches no file gets here, and the
// assets binding answers it with out/404.html and status 404
// (not_found_handling: "404-page").
//
// Keep this file trivial. On the Workers free plan a request may use 10 ms of
// CPU; this does next to nothing.
const worker = {
  /**
   * @param {Request} request
   * @param {{ ASSETS: { fetch: (request: Request) => Promise<Response> } }} env
   */
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};

export default worker;
