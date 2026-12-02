const element = (selector) => document.querySelector(selector);
const create = (tag, text, className) => {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    if (className) item.className = className;
    return item;
};
const bands = ['Hot', 'Warm', 'Cold'];
const messages = { local: 'Local only', demo: 'Demo queue', pending: 'Syncing', retry: 'Retry needed', synced: 'Synced' };
let state = { leads: [], mode: 'demo' };

const percent = (count, total) => total ? Math.round(100 * count / total) : 0;

function displayDate(date) {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date));
}

function render() {
    const { leads, mode } = state;
    const converted = leads.filter((lead) => lead.converted).length;
    const qualified = leads.filter((lead) => lead.priority !== 'Cold').length;
    element('#mode').textContent = mode === 'demo' ? 'Local demo · Salesforce sync is simulated.' : 'Connected to Salesforce';
    element('#metrics').replaceChildren(...[
        ['Captured leads', leads.length], ['Qualified leads', qualified], ['Converted', converted],
        ['Conversion rate', leads.length ? `${percent(converted, leads.length)}%` : '—']
    ].map(([label, number]) => {
        const card = create('div', undefined, 'panel metric');
        card.append(create('span', label), create('strong', number));
        return card;
    }));

    element('#bands').replaceChildren(...bands.map((band) => {
        const total = leads.filter((lead) => lead.priority === band);
        const wins = total.filter((lead) => lead.converted).length;
        const line = create('div', undefined, 'band');
        const bar = create('progress', undefined, band.toLowerCase());
        bar.max = 100;
        bar.value = percent(wins, total.length);
        bar.setAttribute('aria-label', `${band} conversion rate`);
        line.append(create('span', band, `badge ${band.toLowerCase()}`), bar,
            create('span', total.length ? `${wins} of ${total.length} converted · ${bar.value}%` : 'No leads'));
        return line;
    }));

    const filter = element('#filter').value;
    const shown = leads.filter((lead) => !filter || lead.priority === filter);
    const body = element('#rows');
    body.replaceChildren(...shown.map(renderLead));
    if (!shown.length) {
        const row = body.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 5;
        cell.textContent = filter ? 'No leads with this priority.' : 'No inquiries yet. Submit the inquiry form to add a lead.';
    }
}

function renderLead(lead) {
    const row = create('tr');
    const cells = Array.from({ length: 5 }, () => row.insertCell());
    cells[0].append(create('strong', `${lead.firstName} ${lead.lastName}`), create('small', `${lead.company} · ${lead.industry}`));
    cells[1].append(create('span', `${lead.priority} · ${lead.score}/100`, `badge ${lead.priority.toLowerCase()}`),
        create('small', lead.topic), create('small', lead.reasons.join(', ') || 'No strong intent signals'));
    cells[2].append(create('strong', `Due ${displayDate(lead.followUp.due)}`), create('small', lead.followUp.action));
    cells[3].append(create('span', messages[lead.status]));
    if (lead.syncError) cells[3].append(create('small', lead.syncError));
    cells[4].append(create('span', lead.converted ? 'Converted' : 'Open'));
    if (lead.status === 'retry' || lead.status === 'pending') cells[3].append(actionButton('Retry sync', lead.id, 'retry'));
    if (lead.status === 'synced') cells[4].append(actionButton('Check Salesforce', lead.id, 'refresh'));
    if (state.mode === 'demo' && lead.status === 'demo' && !lead.converted) {
        cells[4].append(actionButton('Simulate conversion', lead.id, 'convert'));
    }
    return row;
}

function actionButton(label, id, action) {
    const button = create('button', label, 'quiet mini');
    button.type = 'button';
    button.addEventListener('click', async () => {
        button.disabled = true;
        element('#dashboard-status').textContent = '';
        try {
            const response = await fetch(`/api/admin/leads/${id}/${action}`, { method: 'POST',
                headers: { 'Content-Type': 'application/json' }, body: '{}' });
            if (!response.ok) throw new Error((await response.json()).error);
            await load();
        } catch (error) { element('#dashboard-status').textContent = error.message; }
        finally { button.disabled = false; }
    });
    return button;
}

async function load() {
    const response = await fetch('/api/admin/leads');
    if (!response.ok) throw new Error('Unable to load the dashboard.');
    state = await response.json();
    element('#dashboard-status').textContent = '';
    render();
}

function refresh() { load().catch((error) => { element('#dashboard-status').textContent = error.message; }); }
element('#filter').addEventListener('change', render);
element('#reload').addEventListener('click', refresh);
refresh();
