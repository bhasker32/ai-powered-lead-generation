import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../server.mjs';
import { salesforceClient } from '../salesforce.mjs';

const base = { firstName: 'Taylor', lastName: 'Example', company: 'Example Company', email: 'taylor@example.invalid',
    industry: 'Retail', need: '', demo: false, consent: true, pricing: false, visits: 1, timelineDays: null };
const hot = { ...base, industry: 'Technology', need: 'Salesforce integration', demo: true, pricing: true, timelineDays: 30 };
const warm = { ...base, need: 'Conversion reporting', demo: true, consent: false };
const asAdmin = { Authorization: `Basic ${Buffer.from('admin:fixture-password').toString('base64')}` };

async function start(t, options) {
    const server = createApp(options);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    return (path, body, headers = {}) => fetch(baseUrl + path, body === undefined ? { headers } : {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body)
    });
}

test('form submissions produce all three priorities and protected dashboard outcomes', async (t) => {
    const request = await start(t, { password: 'fixture-password' });
    for (const page of ['/', '/styles.css', '/capture.js', '/dashboard.js']) assert.equal((await request(page)).status, 200);
    assert.equal((await request('/dashboard')).status, 401);
    assert.equal((await request('/dashboard', undefined, asAdmin)).status, 200);
    assert.equal((await request('/api/admin/leads')).status, 401);

    const ids = [randomUUID(), randomUUID(), randomUUID()];
    for (const [index, lead] of [hot, warm, base].entries()) {
        const payload = { id: ids[index], ...lead };
        for (let attempt = 0; attempt < 2; attempt++) {
            const response = await request('/api/leads', payload);
            assert.equal(response.status, 202);
            assert.deepEqual(await response.json(), { reference: ids[index] });
        }
    }
    assert.equal((await request('/api/leads', { id: randomUUID(), ...base, email: 'bad' })).status, 400);
    assert.equal((await request('/api/leads', { id: ids[0], ...hot, company: 'Changed' })).status, 409);
    const dashboard = async () => (await request('/api/admin/leads', undefined, asAdmin)).json();
    const { leads, mode } = await dashboard();
    assert.equal(mode, 'demo');
    assert.equal(leads.length, 3);
    const byId = new Map(leads.map((lead) => [lead.id, lead]));
    assert.deepEqual(ids.map((id) => byId.get(id).priority), ['Hot', 'Warm', 'Cold']);
    assert.deepEqual(ids.map((id) => byId.get(id).status), ['demo', 'demo', 'local']);
    assert.match(byId.get(ids[1]).followUp.action, /Internal review only/);
    assert.equal(byId.get(ids[0]).topic, 'CRM integration');
    assert.equal(byId.get(ids[0]).followUp.due, later(byId.get(ids[0]).capturedAt, 1));
    assert.equal(byId.get(ids[1]).followUp.due, later(byId.get(ids[1]).capturedAt, 3));
    assert.equal(byId.get(ids[2]).followUp.due, later(byId.get(ids[2]).capturedAt, 7));
    assert.equal((await request(`/api/admin/leads/${ids[0]}/convert`, {}, asAdmin)).status, 200);
    assert.equal((await dashboard()).leads.find((lead) => lead.id === ids[0]).converted, true);
});

function later(time, days) {
    return new Date(Date.parse(time) + days * 86400000).toISOString().slice(0, 10);
}

test('qualified intake retries a failed assessment upsert and reads real conversion status from the CRM adapter', async (t) => {
    const requests = [];
    let failFirstAssessment = true;
    const crm = salesforceClient({ SALESFORCE_ORIGIN: 'https://training.test', SALESFORCE_CLIENT_ID: 'fixture',
        SALESFORCE_CLIENT_SECRET: 'fixture' }, async (url, options) => {
        requests.push({ url, options });
        if (url.endsWith('/token')) return Response.json({ access_token: 'stub-token' });
        if (options.method === 'PATCH' && url.includes('/Intake_Assessment__c/') && failFirstAssessment) {
            failFirstAssessment = false;
            return new Response(null, { status: 503 });
        }
        if (options.method === 'PATCH') return new Response(null, { status: 204 });
        return Response.json({ IsConverted: true });
    });
    const request = await start(t, { crm, password: 'fixture-password' });
    const id = randomUUID();
    const coldId = randomUUID();
    assert.equal((await request('/api/leads', { id, ...hot })).status, 202);
    assert.equal((await request('/api/leads', { id: coldId, ...base })).status, 202);
    const dashboard = async () => (await request('/api/admin/leads', undefined, asAdmin)).json();
    assert.equal((await dashboard()).leads.find((lead) => lead.id === id).status, 'retry');
    assert.equal((await request(`/api/admin/leads/${id}/retry`, {}, asAdmin)).status, 200);
    assert.equal((await request(`/api/admin/leads/${id}/refresh`, {}, asAdmin)).status, 200);
    const row = (await dashboard()).leads.find((lead) => lead.id === id);
    assert.equal(row.status, 'synced');
    assert.equal(row.converted, true);
    assert.equal(requests.filter(({ url }) => url.includes(coldId)).length, 0);
    const upserts = requests.filter(({ options }) => options.method === 'PATCH');
    assert.equal(upserts.length, 4);
    assert.ok(upserts.every(({ url }) => url.endsWith(`/Intake_Reference__c/${id}`)));
    assert.equal(JSON.parse(upserts[0].options.body).Intake_AI_Score__c, row.score);
    assert.deepEqual(JSON.parse(upserts[1].options.body).Lead__r, { Intake_Reference__c: id });
    assert.ok(requests.at(-1).url.endsWith('?fields=IsConverted'));
});
