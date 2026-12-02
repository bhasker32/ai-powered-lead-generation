const form = document.querySelector('#lead-form');
const pricing = document.querySelector('#pricing');
const message = document.querySelector('#form-status');
const button = form.querySelector('button');

function visitCount() {
    try {
        const count = Math.min((Number(sessionStorage.getItem('lead-studio-visits')) || 0) + 1, 999);
        sessionStorage.setItem('lead-studio-visits', count);
        return count;
    } catch { return 1; }
}

const visits = visitCount();
let viewedPricing = false;
let previousContents;
let requestId;
pricing.addEventListener('toggle', () => { viewedPricing ||= pricing.open; });

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fields = new FormData(form);
    const timeline = fields.get('timeline');
    const data = {
        firstName: fields.get('firstName'), lastName: fields.get('lastName'), company: fields.get('company'),
        email: fields.get('email'), industry: fields.get('industry'), need: fields.get('need'),
        timelineDays: timeline === '' ? null : Number(timeline), demo: fields.has('demo'),
        consent: fields.has('consent'), visits, pricing: viewedPricing || pricing.open
    };
    const contents = JSON.stringify(data);
    if (contents !== previousContents) {
        requestId = crypto.randomUUID();
        previousContents = contents;
    }
    button.disabled = true;
    message.textContent = 'Submitting…';
    try {
        const response = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: requestId, ...data }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        form.reset();
        previousContents = undefined;
        message.textContent = 'Your inquiry was received. Thank you.';
    } catch (error) {
        message.textContent = error.message || 'Submission failed. Please try again.';
    } finally { button.disabled = false; }
});
