// Display name and URL prefix for the app.
//
// - The display name ("Recitation", "Precept", "Lab", ...) comes from naming.json.
//   Change it there and commit; do not edit naming.json directly on the server.
// - The URL prefix ("/recitation") comes from the path in CMULAB_LOC, which nginx
//   strips before requests reach this app. It must match the nginx location block.
//
// Note: internal names (the Entry `precept` field, the `manualPrecept` config key,
// the /admin/assignprecept route) intentionally do not follow the display name.
const naming = require('./../naming.json');

const term = naming.term || 'Precept';
const termPlural = naming.termPlural || `${term}s`;

// "https://host/recitation/" -> "/recitation"; unset -> "" (serve at root, e.g. local dev)
let basePath = '';
if (process.env.CMULAB_LOC) {
  try {
    basePath = new URL(process.env.CMULAB_LOC).pathname.replace(/\/+$/, '');
  } catch (err) {
    throw new Error(`CMULAB_LOC must be a full URL such as https://host/recitation (got "${process.env.CMULAB_LOC}")`);
  }
}

module.exports = {
  term,
  termLower: term.toLowerCase(),
  termPlural,
  termPluralLower: termPlural.toLowerCase(),
  basePath,
  // prefix an app-relative path: url('/login') -> '/recitation/login'
  url: p => `${basePath}${p}`,
};
