const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const digits = s => String(s).replace(/[^\d+]/g, '');
module.exports = { ROOT, read, digits };
