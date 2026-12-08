import { rates, applySet } from './lab.mjs';
applySet({});
for (const c of [['shelby','zipper',100],['shelby','zipper',200],['ribbit','zipper',100],['rumble','tubby',100]]) console.log(c.join('/'), JSON.stringify(rates(c), (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
