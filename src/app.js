'use strict';
const path = require('node:path');
const express = require('express');
const { validateInternship } = require('./validate');
const { toRow, COLUMNS } = require('./db');
const { securityHeaders } = require('./security');
const { applicationsRouter } = require('./applications');

const PAGE_SIZE_DEFAULT = 10;
const PAGE_SIZE_MAX = 50;

/** Every success looks like { status: "ok", data, ...extra }. */
function ok(res, data, extra = {}, code = 200) {
  return res.status(code).json({ status: 'ok', data, ...extra });
}

/** Every failure looks like { status: "error", error: { code, message, details? } }. */
function fail(res, code, errorCode, message, details) {
  const error = { code: errorCode, message };
  if (details) error.details = details;
  return res.status(code).json({ status: 'error', error });
}

/** Database row -> API object (skills back to an array, 0/1 back to true/false). */
function toApi(row) {
  return { ...row, skills: JSON.parse(row.skills), applications_open: row.applications_open === 1 };
}

function parsePositiveInt(raw, fallback) {
  if (raw === undefined || raw === '') return fallback;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}

function createApp(db, options = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders());
  app.use(express.json({ limit: '20kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use(applicationsRouter(db, { limit: options.applyLimit }));

  app.get('/api/health', (req, res) => ok(res, { uptime_s: Math.round(process.uptime()) }));

  // GET /api/internships?q=&domain=&mode=&page=1&pageSize=10
  app.get('/api/internships', (req, res) => {
    const page = parsePositiveInt(req.query.page, 1);
    const pageSize = parsePositiveInt(req.query.pageSize, PAGE_SIZE_DEFAULT);

    const queryErrors = [];
    if (page === null || page < 1) {
      queryErrors.push({ field: 'page', message: 'Whole number >= 1' });
    }
    if (pageSize === null || pageSize < 1 || pageSize > PAGE_SIZE_MAX) {
      queryErrors.push({ field: 'pageSize', message: `Whole number from 1 to ${PAGE_SIZE_MAX}` });
    }
    if (queryErrors.length > 0) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Invalid pagination parameters', queryErrors);
    }

    const where = [];
    const params = [];

    if (typeof req.query.q === 'string' && req.query.q.trim() !== '') {
      const pattern = `%${req.query.q.trim()}%`;
      where.push('(title LIKE ? OR skills LIKE ?)');
      params.push(pattern, pattern);
    }
    if (typeof req.query.domain === 'string' && req.query.domain.trim() !== '') {
      where.push('domain = ?');
      params.push(req.query.domain.trim());
    }
    if (typeof req.query.mode === 'string' && req.query.mode.trim() !== '') {
      where.push('mode = ?');
      params.push(req.query.mode.trim());
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const totalRow = db.prepare(`SELECT COUNT(*) AS n FROM internships ${whereClause}`).get(...params);
    const total = totalRow ? totalRow.n : 0;
    const totalPages = Math.ceil(total / pageSize);
    const offset = (page - 1) * pageSize;

    const rows = db
      .prepare(`SELECT * FROM internships ${whereClause} ORDER BY id LIMIT ? OFFSET ?`)
      .all(...params, pageSize, offset);

    return ok(res, rows.map(toApi), {
      pagination: { page, pageSize, total, totalPages },
    });
  });

  app.get('/api/internships/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM internships WHERE id = ?').get(req.params.id);
    if (!row) return fail(res, 404, 'NOT_FOUND', 'Internship not found');
    return ok(res, toApi(row));
  });

  app.post('/api/internships', (req, res) => {
    const errors = validateInternship(req.body);
    if (errors.length > 0) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Some fields are not valid', errors);
    }

    const existing = db.prepare('SELECT id FROM internships WHERE id = ?').get(req.body.id);
    if (existing) {
      return fail(res, 409, 'CONFLICT', `Internship ${req.body.id} already exists`);
    }

    const normalized = {
      ...req.body,
      title: req.body.title.trim(),
      location: req.body.location.trim(),
      skills: req.body.skills.map((s) => s.trim()),
    };

    const insertSql = `INSERT INTO internships (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`;
    db.prepare(insertSql).run(...toRow(normalized));

    const newRow = db.prepare('SELECT * FROM internships WHERE id = ?').get(normalized.id);
    res.location(`/api/internships/${normalized.id}`);
    return ok(res, toApi(newRow), {}, 201);
  });

  app.patch('/api/internships/:id', (req, res) => {
    const existingRow = db.prepare('SELECT * FROM internships WHERE id = ?').get(req.params.id);
    if (!existingRow) {
      return fail(res, 404, 'NOT_FOUND', 'Internship not found');
    }

    const errors = validateInternship(req.body, { partial: true });
    if (errors.length > 0) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Some fields are not valid', errors);
    }

    const current = toApi(existingRow);
    const merged = { ...current, ...req.body };
    if (typeof merged.title === 'string') merged.title = merged.title.trim();
    if (typeof merged.location === 'string') merged.location = merged.location.trim();
    if (Array.isArray(merged.skills)) merged.skills = merged.skills.map((s) => s.trim());

    const updateCols = COLUMNS.filter((c) => c !== 'id');
    const rowValues = toRow(merged).slice(1);
    const updateSql = `UPDATE internships SET ${updateCols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`;
    db.prepare(updateSql).run(...rowValues, req.params.id);

    const updatedRow = db.prepare('SELECT * FROM internships WHERE id = ?').get(req.params.id);
    return ok(res, toApi(updatedRow));
  });

  app.delete('/api/internships/:id', (req, res) => {
    const result = db.prepare('DELETE FROM internships WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return fail(res, 404, 'NOT_FOUND', 'Internship not found');
    }
    return res.status(204).end();
  });

  // Unknown routes and unexpected errors keep the same JSON shape.
  app.use((req, res) => fail(res, 404, 'NOT_FOUND', 'No such route'));
  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err.type === 'entity.parse.failed') return fail(res, 400, 'BAD_JSON', 'The request body is not valid JSON');
    if (err.type === 'entity.too.large') return fail(res, 413, 'TOO_LARGE', 'The request body is too large');
    console.error('Unexpected error:', err.message);
    return fail(res, 500, 'SERVER_ERROR', 'Something went wrong');
  });
  return app;
}

module.exports = { createApp, ok, fail, toApi, PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX, COLUMNS, toRow };


