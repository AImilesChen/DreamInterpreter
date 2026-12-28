import {aliasRedirects} from './backend/dictionary.mjs';

export default {
  turbopack: {resolveAlias:{'dream-page-model':process.env.DREAM_COMPILE_VIEWS==='1'
    ?'./lib/compiled-page.mjs':'./lib/page-model.mjs'}},
  async redirects() { return aliasRedirects(); },
  distDir: process.env.DREAM_BACKEND_LOCAL === '1' ? '.next-integration' : '.next',
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  experimental: {agentUpgrade: false},
  htmlLimitedBots: /.*/,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        {key: 'Referrer-Policy', value: 'no-referrer'},
        {key: 'X-Content-Type-Options', value: 'nosniff'},
      ],
    }];
  },
};
