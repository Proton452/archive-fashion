/* ==============================================
   Vercel environment of this deployment — GET /api/env → { "env": "production" | "preview" | "development" }
   Read by js/analytics.js: Google Analytics and Clarity only run on production,
   never on previews (branch dev, test URLs). Follows the domain automatically:
   whatever domain is promoted to production gets the stats.
   Vercel's CDN cache is per deployment, so caching can't mix up environments.
============================================== */

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, s-maxage=86400');
  res.status(200).json({ env: process.env.VERCEL_ENV || 'development' });
};
