import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { qualify, followUp } from './qualification.mjs';
import { salesforceClient } from './salesforce.mjs';

const assets = new Map(Object.entries({
    '/': ['index.html', 'text/html'], '/dashboard': ['dashboard.html', 'text/html'],
    '/styles.css': ['styles.css', 'text/css'], '/capture.js': ['capture.js', 'text/javascript'],
    '/dashboard.js': ['dashboard.js', 'text/javascript']
}));
const industries = ['Technology', 'Financial services', 'Retail', 'Healthcare', 'Education', 'Other'];
const idPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

class InputError extends Error {}

function clean(input) {
    if (!input || typeof input !== 'object') throw new InputError('Enter the required lead details.');
    const text = (key, max, required = true) => {
        const value = typeof input[key] === 'string' ? input[key].trim() : '';
        if ((required && !value) || value.length > max) throw new InputError(`Check the ${key} field.`);
        return value;
    };
    const lead = { id: text('id', 36).toLowerCase(), firstName: text('firstName', 40), lastName: text('lastName', 80),
        company: text('company', 255), email: text('email', 80).toLowerCase(), industry: text('industry', 40),
        need: text('need', 600, false), demo: input.demo === true, consent: input.consent === true,
        pricing: input.pricing === true, visits: input.visits, timelineDays: input.timelineDays };
    if (!idPattern.test(lead.id)) throw new InputError('The submission reference is invalid. Reload the form and try again.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) throw new InputError('Enter a valid email address.');
    if (!industries.includes(lead.industry)) throw new InputError('Choose a recognized industry.');
    if (!Number.isInteger(lead.visits) || lead.visits < 0 || lead.visits > 999) throw new InputError('Website activity is invalid.');
    if (lead.timelineDays !== null && (!Number.isInteger(lead.timelineDays) || lead.timelineDays < 0 || lead.timelineDays > 999)) {
        throw new InputError('Choose a valid purchase timeline.');
    }
    return lead;
}

async function readInput(request) {
    if (request.headers['content-type']?.split(';')[0] !== 'application/json') throw new InputError('Send a JSON request.');
    const chunks = [];
    let length = 0;
    for await (const chunk of request) {
        length += chunk.length;
        if (length > 4096) throw new InputError('The request is too large.');
        chunks.push(chunk);
    }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { throw new InputError('The request is invalid.'); }
}

function authorized(request, password) {
    if (!password) return true;
    const supplied = request.headers.authorization;
    if (!supplied?.startsWith('Basic ')) return false;
    const hash = (value) => createHash('sha256').update(value).digest();
    return timingSafeEqual(hash(Buffer.from(supplied.slice(6), 'base64')), hash(`admin:${password}`));
}

export function createApp({ databasePath = ':memory:', crm = null, password = '' } = {}) {
    if (databasePath !== ':memory:') mkdirSync(dirname(resolve(databasePath)), { recursive: true });
    const db = new DatabaseSync(databasePath);
    db.exec(`PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS leads (
            id TEXT PRIMARY KEY, payload TEXT NOT NULL, assessment TEXT NOT NULL, follow_up TEXT NOT NULL,
            captured_at TEXT NOT NULL, crm_status TEXT NOT NULL, error TEXT, converted INTEGER NOT NULL DEFAULT 0
        );`);
    const get = db.prepare('SELECT * FROM leads WHERE id = ?');
    const save = db.prepare('INSERT INTO leads VALUES (?, ?, ?, ?, ?, ?, NULL, 0)');
    const syncStatus = db.prepare('UPDATE leads SET crm_status = ?, error = ? WHERE id = ?');
    const setConverted = db.prepare('UPDATE leads SET converted = ? WHERE id = ?');
    const pending = new Map();

    async function sync(row) {
        if (!crm || !['pending', 'retry'].includes(row.crm_status)) return;
        if (pending.has(row.id)) return pending.get(row.id);
        const work = (async () => {
            try {
                await crm.upsert(JSON.parse(row.payload), JSON.parse(row.assessment));
                syncStatus.run('synced', null, row.id);
            } catch (error) {
                syncStatus.run('retry', error.message, row.id);
            }
        })().finally(() => pending.delete(row.id));
        pending.set(row.id, work);
        return work;
    }

    const server = createServer(async (request, response) => {
        response.setHeader('Cache-Control', 'no-store');
        response.setHeader('X-Content-Type-Options', 'nosniff');
        response.setHeader('Content-Security-Policy', "default-src 'self'; form-action 'self'; frame-ancestors 'none'");
        const send = (status, payload) => {
            response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            response.end(JSON.stringify(payload));
        };
        try {
            const url = new URL(request.url, 'http://localhost');
            const path = url.pathname;
            const admin = path === '/dashboard' || path.startsWith('/api/admin/');
            if (admin && !authorized(request, password)) {
                response.setHeader('WWW-Authenticate', 'Basic realm="Lead dashboard", charset="UTF-8"');
                return send(401, { error: 'Dashboard access is required.' });
            }
            if (request.method === 'POST' && request.headers['sec-fetch-site'] === 'cross-site') {
                return send(403, { error: 'Submit this request from the portal.' });
            }
            if (request.method === 'GET' && assets.has(path)) {
                const [file, type] = assets.get(path);
                response.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` });
                return response.end(readFileSync(new URL(`public/${file}`, import.meta.url)));
            }
            if (request.method === 'POST' && path === '/api/leads') {
                const lead = clean(await readInput(request));
                let row = get.get(lead.id);
                if (row && row.payload !== JSON.stringify(lead)) return send(409, { error: 'That reference belongs to another submission.' });
                if (!row) {
                    const assessment = qualify(lead);
                    const time = new Date().toISOString();
                    const next = followUp(assessment.priority, lead.consent, time);
                    const status = assessment.priority === 'Cold' ? 'local' : crm ? 'pending' : 'demo';
                    save.run(lead.id, JSON.stringify(lead), JSON.stringify(assessment), JSON.stringify(next), time, status);
                    row = get.get(lead.id);
                }
                if (row.crm_status === 'pending') void sync(row);
                return send(202, { reference: lead.id });
            }
            if (request.method === 'GET' && path === '/api/admin/leads') {
                const rows = db.prepare('SELECT * FROM leads ORDER BY captured_at DESC').all();
                return send(200, { mode: crm ? 'salesforce' : 'demo', leads: rows.map((row) => {
                    const { firstName, lastName, company, industry } = JSON.parse(row.payload);
                    return { id: row.id, firstName, lastName, company, industry, ...JSON.parse(row.assessment),
                        followUp: JSON.parse(row.follow_up), capturedAt: row.captured_at, status: row.crm_status,
                        syncError: row.error, converted: row.converted === 1 };
                }) });
            }
            const action = path.match(/^\/api\/admin\/leads\/([^/]+)\/(retry|refresh|convert)$/);
            if (request.method === 'POST' && action) {
                const input = await readInput(request);
                if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length) {
                    return send(400, { error: 'Unexpected request body.' });
                }
                const [, id, operation] = action;
                const row = get.get(id);
                if (!row) return send(404, { error: 'Lead not found.' });
                if (operation === 'retry' && crm && ['retry', 'pending'].includes(row.crm_status)) {
                    await sync(row);
                } else if (operation === 'refresh' && crm && row.crm_status === 'synced') {
                    setConverted.run(Number(await crm.converted(id)), id);
                } else if (operation === 'convert' && !crm && row.crm_status === 'demo') {
                    setConverted.run(1, id);
                } else {
                    return send(409, { error: 'That action is unavailable for this lead.' });
                }
                return send(200, { updated: true });
            }
            return send(404, { error: 'Page not found.' });
        } catch (error) {
            if (error instanceof InputError) return send(400, { error: error.message });
            console.error(error.message);
            return send(502, { error: 'The request could not be completed. Try again.' });
        }
    });
    server.on('close', () => void Promise.allSettled([...pending.values()]).then(() => db.close()));
    server.on('listening', () => {
        if (!crm) return;
        // Resume requests saved before a previous process could complete the handoff.
        for (const row of db.prepare("SELECT * FROM leads WHERE crm_status = 'pending'").all()) void sync(row);
    });
    return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const host = process.env.HOST ?? '127.0.0.1';
    const port = Number(process.env.PORT ?? 4173);
    const crm = salesforceClient(process.env);
    const password = process.env.DASHBOARD_PASSWORD;
    if ((crm || !['127.0.0.1', '::1', 'localhost'].includes(host)) && !password) {
        throw new Error('Set DASHBOARD_PASSWORD for live Salesforce or network access.');
    }
    const databasePath = process.env.DATABASE_PATH || (crm ? 'runtime/leads-salesforce.sqlite' : 'runtime/leads.sqlite');
    createApp({ databasePath, crm, password })
        .listen(port, host, () => console.log(`Lead portal available at http://${host}:${port}`));
}
