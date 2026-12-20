// Shared public clock, visibility checks and ordering for News and Home.
window.HubNewsFeed = (() => {
  'use strict';
  const validStamp = (value) => /^\d{4}-\d{3}$/.test(String(value || ''));
  // Defense in depth: malformed comments or accidental private editorial copy must never render.
  const privateAnnotation =
    /in[- ]character|warden[- ]only|internal warden|no new event established|consistent with existing|unverified hearsay|no public incident confirmed/i;
  const publicComment = (c) =>
    c &&
    typeof c.by === 'string' &&
    c.by.trim() &&
    typeof c.text === 'string' &&
    c.text.trim() &&
    validStamp(c.date) &&
    !privateAnnotation.test(c.text) &&
    !privateAnnotation.test(c.by) &&
    Object.keys(c).every((key) => ['by', 'date', 'text'].includes(key));
  // Calendar anchor: campaign date advances one day per real New York calendar day.
  // To fast-forward or correct campaign time, update anchorCampaignDate and
  // anchorRealDate together in data/campaign-date.json.
  const nyToday = () => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    return { year: get('year'), month: get('month'), day: get('day') };
  };
  const dayNumber = ({ year, month, day }) => Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  const parseRealDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) throw new Error('Invalid clock anchor date.');
    const [year, month, day] = value.split('-').map(Number);
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() !== year || d.getUTCMonth() + 1 !== month || d.getUTCDate() !== day)
      throw new Error('Invalid clock anchor date.');
    return { year, month, day };
  };
  const stampToDay = (stamp) => {
    if (!validStamp(stamp)) throw new Error('Invalid campaign anchor.');
    const [year, ordinal] = stamp.split('-').map(Number);
    const max = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
    if (ordinal < 1 || ordinal > max) throw new Error('Invalid campaign ordinal.');
    return dayNumber({ year, month: 1, day: 1 }) + ordinal - 1;
  };
  const dayToStamp = (absolute) => {
    const date = new Date(absolute * 86400000);
    const year = date.getUTCFullYear();
    const ordinal = absolute - dayNumber({ year, month: 1, day: 1 }) + 1;
    return year + '-' + String(ordinal).padStart(3, '0');
  };
  const lastActivity = (post) =>
    (post.comments || []).reduce((latest, item) => (item.date > latest ? item.date : latest), post.date);
  async function currentDate() {
    // The campaign clock is derived from canon, never the real-world date.
    // Fail closed if the clock cannot be read.
    const clock = await window.HubData.read('campaign-date');
    if (clock.schemaVersion !== 1 || !validStamp(clock.asOf)) throw new Error('Invalid campaign clock.');
    if (clock.anchorRealDate && clock.anchorCampaignDate) {
      const elapsed = dayNumber(nyToday()) - dayNumber(parseRealDate(clock.anchorRealDate));
      return dayToStamp(stampToDay(clock.anchorCampaignDate) + elapsed);
    } else {
      return clock.asOf; // Compatibility with older clock files.
    }
  }
  async function posts(campaignDate) {
    const due = (date) => validStamp(date) && campaignDate && date <= campaignDate;
    const payload = await window.HubData.read('hub-news');
    if (payload.schemaVersion !== 1 || !Array.isArray(payload.posts) || !validStamp(payload.asOf)) {
      throw new Error('Public feed format is not valid.');
    }
    const ids = new Set();
    let records = payload.posts.filter((post) => {
      const okay =
        post &&
        post.visibility === 'PUBLIC' &&
        /^[a-z0-9-]{2,80}$/.test(post.id || '') &&
        !ids.has(post.id) &&
        due(post.date) &&
        ['local', 'outside', 'discussion'].includes(post.category) &&
        typeof post.title === 'string' &&
        typeof post.source === 'string' &&
        typeof post.summary === 'string' &&
        typeof post.typeLabel === 'string' &&
        Array.isArray(post.body) &&
        post.body.every((p) => typeof p === 'string') &&
        (post.comments === undefined || (Array.isArray(post.comments) && post.comments.every(publicComment)));
      if (okay) ids.add(post.id);
      return okay;
    });
    records = records.map((post) => ({
      ...post,
      comments: (post.comments || []).filter((c) => due(c.date) && c.date >= post.date),
    }));
    records.sort(
      (a, b) =>
        lastActivity(b).localeCompare(lastActivity(a)) ||
        b.date.localeCompare(a.date) ||
        a.id.localeCompare(b.id),
    );
    return records;
  }
  return Object.freeze({ currentDate, posts, lastActivity });
})();
