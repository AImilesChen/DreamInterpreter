import {integrationEnabled, integrationOrigin} from '../../../lib/config.mjs';

export const runtime = 'nodejs';
let handler;

export async function GET(request, {params}) {
  if (process.env.NEXT_PUBLIC_DREAM_CF_BUILD === '1' || !integrationEnabled) {
    return Response.json({code: 'integration_unavailable'}, {status: 404});
  }
  const {parts} = await params;
  try {
    if (!handler) {
      const {createNodeIntegration} = await import('../../../backend/node-integration.mjs');
      handler = createNodeIntegration(integrationOrigin);
    }
    return await handler(request, parts);
  } catch {
    return Response.json({code: 'integration_configuration_error', message: 'The integration is unavailable.'},
      {status: 503, headers: {'Cache-Control': 'private, no-store'}});
  }
}

export {GET as POST, GET as PATCH, GET as DELETE};
