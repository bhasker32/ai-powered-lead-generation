// Synthetic examples encode website engagement, purchase intent, and fit.
// Columns are demo, pricing, repeat visit, target industry, near-term, explicit need, converted.
const trainingData = [
    [1, 1, 1, 1, 1, 1, 1], [1, 1, 0, 1, 1, 1, 1], [1, 0, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1], [1, 1, 1, 0, 1, 1, 1], [1, 1, 0, 1, 0, 1, 1],
    [1, 0, 0, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1, 1], [1, 1, 0, 0, 1, 0, 1],
    [1, 0, 1, 0, 1, 1, 1], [0, 1, 1, 1, 1, 0, 1], [1, 0, 0, 0, 0, 1, 1],
    [0, 0, 0, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 1, 0, 0, 0], [0, 0, 1, 1, 0, 0, 0], [0, 1, 0, 1, 1, 0, 0],
    [1, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 1, 1, 0], [1, 0, 0, 1, 0, 1, 0],
    [0, 1, 1, 0, 0, 0, 0], [0, 0, 1, 1, 1, 1, 0], [0, 1, 0, 0, 1, 1, 0]
];

const classes = [0, 1].map((outcome) => {
    const examples = trainingData.filter((row) => row[6] === outcome);
    return {
        prior: examples.length / trainingData.length,
        probabilities: Array.from({ length: 6 }, (_, index) =>
            (1 + examples.filter((row) => row[index] === 1).length) / (examples.length + 2))
    };
});

const topics = [
    ['Workflow automation', /\b(automat\w*|workflow\w*|routing|follow[ -]?up)\b/i],
    ['CRM integration', /\b(crm|salesforce|integrat\w*|migration)\b/i],
    ['Reporting and analytics', /\b(report\w*|dashboard\w*|analytics|conversion\w*)\b/i],
    ['Lead capture', /\b(capture|form\w*|lead generation|prospect\w*)\b/i]
];

export function qualify(lead) {
    const topic = topics.find(([, pattern]) => pattern.test(lead.need))?.[0] ?? 'General inquiry';
    const segmentMatch = ['Technology', 'Financial services'].includes(lead.industry);
    const features = [lead.demo, lead.pricing, lead.visits >= 3, segmentMatch,
        lead.timelineDays !== null && lead.timelineDays <= 30, topic !== 'General inquiry'];
    const [negative, positive] = classes.map(({ prior, probabilities }) => probabilities.reduce(
        (log, probability, index) => log + Math.log(features[index] ? probability : 1 - probability), Math.log(prior)));
    const score = Math.round(100 / (1 + Math.exp(negative - positive)));
    const priority = score >= 70 ? 'Hot' : score >= 40 ? 'Warm' : 'Cold';
    const reasons = ['Demo requested', 'Pricing viewed', 'Repeat website activity', 'Target industry',
        'Buying within 30 days', 'Identifiable business need'].filter((_, index) => features[index]);
    return { score, priority, topic, segmentMatch, reasons };
}

export function followUp(priority, consent, date) {
    const [days, action] = {
        Hot: [1, 'Review the inquiry and offer a demo'],
        Warm: [3, 'Review the inquiry and share a relevant resource'],
        Cold: [7, 'Review for future nurture']
    }[priority];
    const due = new Date(date);
    due.setUTCDate(due.getUTCDate() + days);
    return {
        due: due.toISOString().slice(0, 10),
        action: consent ? action : 'Internal review only. Contact permission was not granted.'
    };
}
