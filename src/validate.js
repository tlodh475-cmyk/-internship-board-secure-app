'use strict';
// Input rules for internships. Returns a list of { field, message }; an empty list means valid.
const DOMAINS = ["Cloud Computing", "Content Writing", "Cyber Security", "Data Analytics", "Digital Marketing", "Full Stack Development", "Python Development", "UI/UX"];
const MODES = ['Remote', 'Hybrid', 'On-site'];
const FIELDS = ['id', 'title', 'domain', 'mode', 'location', 'skills', 'openings', 'duration_weeks', 'apply_by',
  'applications_open', 'summary', 'team', 'organisation'];
const REQUIRED = ['id', 'title', 'domain', 'mode', 'location', 'skills', 'openings', 'duration_weeks', 'apply_by'];

function isRealDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

/** partial = true for PATCH: only check fields that are present, and id may not change. */
function validateInternship(body, { partial = false } = {}) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return [{ field: 'body', message: 'Send a JSON object' }];
  }
  const errors = [];
  const has = (f) => Object.prototype.hasOwnProperty.call(body, f);

  for (const key of Object.keys(body)) {
    if (!FIELDS.includes(key)) errors.push({ field: key, message: 'Unknown field' });
  }
  if (!partial) {
    for (const f of REQUIRED) if (!has(f)) errors.push({ field: f, message: 'Required' });
  }

  if (has('id')) {
    if (partial) {
      errors.push({ field: 'id', message: 'Cannot change id' });
    } else if (typeof body.id !== 'string' || !/^INT-\d{3,}$/.test(body.id)) {
      errors.push({ field: 'id', message: 'Must match INT- followed by 3 or more digits' });
    }
  }

  if (has('title')) {
    if (typeof body.title !== 'string' || body.title.trim().length < 3 || body.title.trim().length > 80) {
      errors.push({ field: 'title', message: '3-80 characters' });
    }
  }

  if (has('domain')) {
    if (typeof body.domain !== 'string' || !DOMAINS.includes(body.domain)) {
      errors.push({ field: 'domain', message: `Must be one of: ${DOMAINS.join(', ')}` });
    }
  }

  if (has('mode')) {
    if (typeof body.mode !== 'string' || !MODES.includes(body.mode)) {
      errors.push({ field: 'mode', message: `Must be one of: ${MODES.join(', ')}` });
    }
  }

  if (has('location')) {
    if (typeof body.location !== 'string' || body.location.trim().length < 2 || body.location.trim().length > 60) {
      errors.push({ field: 'location', message: '2-60 characters' });
    }
  }

  if (has('skills')) {
    const validSkills = Array.isArray(body.skills) &&
      body.skills.length >= 1 &&
      body.skills.length <= 8 &&
      body.skills.every((s) => typeof s === 'string' && s.trim().length >= 1 && s.trim().length <= 30);

    if (!validSkills) {
      errors.push({ field: 'skills', message: 'Array of 1-8 items, each 1-30 characters' });
    }
  }

  if (has('openings')) {
    if (!Number.isInteger(body.openings) || body.openings < 1 || body.openings > 50) {
      errors.push({ field: 'openings', message: 'Whole number from 1 to 50' });
    }
  }

  if (has('duration_weeks')) {
    if (!Number.isInteger(body.duration_weeks) || body.duration_weeks < 1 || body.duration_weeks > 26) {
      errors.push({ field: 'duration_weeks', message: 'Whole number from 1 to 26' });
    }
  }

  if (has('apply_by')) {
    if (!isRealDate(body.apply_by)) {
      errors.push({ field: 'apply_by', message: 'Valid date in YYYY-MM-DD format' });
    }
  }

  if (has('applications_open')) {
    if (typeof body.applications_open !== 'boolean') {
      errors.push({ field: 'applications_open', message: 'Must be true or false' });
    }
  }

  for (const optField of ['summary', 'team', 'organisation']) {
    if (has(optField)) {
      if (typeof body[optField] !== 'string' || body[optField].length > 300) {
        errors.push({ field: optField, message: 'String up to 300 characters' });
      }
    }
  }

  return errors;
}

module.exports = { validateInternship, isRealDate, DOMAINS, MODES, FIELDS };

