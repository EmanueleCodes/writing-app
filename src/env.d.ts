// Secrets are not in wrangler.jsonc, so `wrangler types` does not generate them.
declare namespace Cloudflare {
  interface Env {
    TOKEN: string
  }
}
