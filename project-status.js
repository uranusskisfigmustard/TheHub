// Shared read-only calculations. No storage, sessions, transport or mutation.
(() => {
  'use strict';
  const exact = (value, keys) => value && Object.keys(value).sort().join(',') === keys;

  function research(feed, catalog, revision = 0) {
    const check = ok => { if (!ok) throw Error('Invalid research state'); };
    const byId = new Map(catalog.map(n => [n.id, n]));
    const labs = new Set(catalog.flatMap(n => n.labs));
    check(exact(feed, 'access,free,ok,projects,revision,version') && feed.ok === true && feed.version === 1);
    check(Number.isSafeInteger(feed.revision) && feed.revision >= revision);
    check(Array.isArray(feed.projects) && Array.isArray(feed.access) && Array.isArray(feed.free));
    check(feed.access.every(a => Array.isArray(a) && a.every(id => labs.has(id))));
    const access = new Set(feed.access.flat());
    check(feed.free.every(id => access.has(id)));
    const jobs = new Map();
    for (const p of feed.projects) {
      check(exact(p, 'days,id,state') && byId.has(p.id) && !jobs.has(p.id));
      check(['Active', 'Paused', 'Blocked', 'Awaiting validation', 'Completed'].includes(p.state));
      const required = byId.get(p.id).days;
      check(Number.isInteger(p.days) && p.days >= 0 && p.days <= required);
      if (['Completed', 'Awaiting validation'].includes(p.state)) check(p.days === required);
      jobs.set(p.id, p);
    }
    const learned = id => jobs.get(id)?.state === 'Completed';
    for (const id of jobs.keys()) check(byId.get(id).pre.every(learned));
    const nodes = catalog.map(n => {
      const job = jobs.get(n.id);
      const joint = feed.access.some(a => n.labs.every(id => a.includes(id)));
      const status = learned(n.id) ? 'Completed' : job ? 'In progress'
        : joint && n.pre.every(learned) ? 'Available' : 'Locked';
      return {
        ...n, status, split: !joint && n.labs.every(id => access.has(id)),
        progress: job?.days || 0, phase: job && job.state !== 'Active' ? job.state : '',
      };
    });
    return { access, nodes };
  }

  function repairs(items) {
    if (!Array.isArray(items) || !items.length || new Set(items.map(r => r.id)).size !== items.length ||
        items.some(r => !r.system || !r.status || !r.effect || !Number.isFinite(r.estimate) || r.estimate <= 0 ||
          !Number.isFinite(r.completion) || r.completion < 0 || r.completion > 100)) throw Error('Invalid repair data');
    const total = items.reduce((s,r) => s + r.estimate, 0);
    const done = items.reduce((s,r) => s + r.estimate * r.completion / 100, 0);
    return { total, done, percent: done / total * 100 };
  }

  function shipSummary(feed) {
    const data = feed?.data;
    const systems = new Set(['life-support', 'thruster-vector', 'long-range-sensors', 'cargo-handling', 'warp-core']);
    if (feed?.ok !== true || !exact(data, 'asOf,items') || !/^\d{4}-\d{3}$/.test(data.asOf) ||
        !Array.isArray(data.items) || data.items.length !== systems.size ||
        !data.items.every(r => exact(r, 'completion,effect,estimate,id,status,system') && systems.has(r.id)))
      throw Error('Incomplete repair record');
    const { percent } = repairs(data.items);
    const partial = data.items.filter(r => r.completion > 0 && r.completion < 100);
    return {
      percent: Number(percent.toFixed(1)), date: data.asOf,
      complete: data.items.filter(r => r.completion === 100).length, count: data.items.length,
      partial: partial.map(r => r.system + ' ' + r.completion + '%'),
    };
  }

  const api = Object.freeze({ research, repairs, shipSummary });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.HubProjectStatus = api;
})();
