export const demoEnabled = process.env.NODE_ENV === 'development' || process.env.DREAM_UI_DEMO === '1';
export const cloudflareBuild = process.env.NEXT_PUBLIC_DREAM_CF_BUILD === '1';
export const integrationEnabled = cloudflareBuild || (process.env.NODE_ENV === 'development' && process.env.DREAM_BACKEND_LOCAL === '1');
export const integrationOrigin = new URL(process.env.DREAM_INTEGRATION_ORIGIN || 'http://127.0.0.1:3016').origin;
export const productionBuild = cloudflareBuild && process.env.NEXT_PUBLIC_DREAM_LIVE === '1';
export const indexingEnabled = !demoEnabled && (productionBuild || (!cloudflareBuild && process.env.DREAM_ENABLE_INDEXING === '1'));
