export function salesforceClient(env, request = fetch) {
    const { SALESFORCE_ORIGIN: url, SALESFORCE_CLIENT_ID: clientId, SALESFORCE_CLIENT_SECRET: secret } = env;
    if (![url, clientId, secret].some(Boolean)) return null;
    if (![url, clientId, secret].every(Boolean)) throw new Error('Set all three Salesforce environment variables.');
    const origin = new URL(url);
    if (origin.protocol !== 'https:' || origin.username || origin.password || origin.href !== `${origin.origin}/`) {
        throw new Error('Use your Salesforce My Domain HTTPS origin.');
    }

    let token;
    async function send(path, options = {}, retry = true) {
        if (!token) {
            const response = await request(`${origin.origin}/services/oauth2/token`, {
                method: 'POST', signal: AbortSignal.timeout(8000), redirect: 'error',
                body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: secret })
            });
            if (!response.ok) throw new Error(`Salesforce authentication returned HTTP ${response.status}.`);
            token = (await response.json()).access_token;
            if (!token) throw new Error('Salesforce did not issue an access token.');
        }
        const response = await request(`${origin.origin}/services/data/v65.0/${path}`, {
            ...options, signal: AbortSignal.timeout(8000), redirect: 'error',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...options.headers }
        });
        if (response.status === 401 && retry) {
            token = undefined;
            return send(path, options, false);
        }
        if (!response.ok) throw new Error(`Salesforce returned HTTP ${response.status}.`);
        return response;
    }

    const recordPath = (id) => `sobjects/Lead/Intake_Reference__c/${encodeURIComponent(id)}`;
    return {
        async upsert(lead, qualification) {
            await send(recordPath(lead.id), { method: 'PATCH', headers: { 'Sforce-Auto-Assign': 'TRUE' }, body: JSON.stringify({
                FirstName: lead.firstName, LastName: lead.lastName, Company: lead.company, Email: lead.email,
                LeadSource: 'Web',
                Follow_Up_Consent__c: lead.consent, Web_Visits__c: lead.visits, Pricing_Page_Visit__c: lead.pricing,
                Demo_Requested__c: lead.demo, Target_Segment__c: qualification.segmentMatch,
                Purchase_Timeline_Days__c: lead.timelineDays, Intake_AI_Score__c: qualification.score,
                Intake_AI_Topic__c: qualification.topic
            }) });
            await send(`sobjects/Intake_Assessment__c/Intake_Reference__c/${encodeURIComponent(lead.id)}`, {
                method: 'PATCH', body: JSON.stringify({
                    Lead__r: { Intake_Reference__c: lead.id }, Intake_AI_Score__c: qualification.score,
                    Intake_AI_Topic__c: qualification.topic, Priority__c: qualification.priority
                })
            });
        },
        async converted(id) {
            const response = await send(`${recordPath(id)}?fields=IsConverted`);
            return (await response.json()).IsConverted === true;
        }
    };
}
