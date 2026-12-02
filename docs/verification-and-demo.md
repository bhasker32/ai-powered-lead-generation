# Verification and SkillWallet demo

Record observed results after deploying to Salesforce.

## Local test evidence

| Check | Observed result |
| --- | --- |
| Functional browser walkthrough | Hot, Warm, and Cold inquiries displayed their expected scores. The dashboard showed the consent restriction, priority filter, and updated conversion totals after a simulated conversion. |
| Responsive and keyboard checks | Form and dashboard fit a 390-pixel mobile viewport. On desktop, Tab moved through the two navigation links, budget control, and first form field. The empty form failed required-field validation. |
| Local performance and persistence | 60 of 60 synthetic requests were accepted at concurrency 10, with a median response of 20.2 ms and p95 of 51.7 ms. All 60 unique intakes remained after reopening the same SQLite database. The test used localhost and the local demo. |
| Access and data exposure | The dashboard API returned `401` without credentials. Its authenticated response omitted email. The public capture response contained only the intake reference. |
| CRM adapter integration | With a mocked Salesforce API, a failed assessment upsert was retried using the same external ID. Conversion was read from the adapter. Cold leads triggered no CRM write. |
| Salesforce source validation | The Salesforce CLI converted source to Metadata API format. Lightning compilation, Apex syntax checks, and Agent Script parsing passed locally. Live org deployment, Apex execution, and Agentforce activation are pending. |

## Website checks

Run `npm test` from `web`. Use the following entries in the browser. Check that the dashboard shows the band, topic, and due date. In local mode, use **Simulate conversion** on the Hot row and verify the totals and band breakdown. Use different fictional email addresses for each inquiry.

| Inquiry | Form inputs | Expected on a first visit |
| --- | --- | --- |
| Hot | Technology, within 30 days, demo requested, contact consent, open the budget details, and enter “Salesforce integration” | 96/100, CRM integration, follow-up due in one day |
| Warm | Retail, still exploring, demo requested, leave consent blank, and enter “Conversion reporting” | 49/100, Reporting and analytics, internal review due in three days |
| Cold | Retail, still exploring, empty notes, leave checkboxes blank | 2/100, stays in the portal, review due in seven days |

Use a new browser session for each score above. Repeat visits and budget details may raise the score. For connected setup, verify qualified rows sync, the assessment points to the Lead, and retrying after an API failure preserves the same intake identity.

## Salesforce checks

### Migration reconciliation

1. Save the supplied fixture CSV and start in a clean training org. Confirm that the import has eight rows and eight distinct fixture email addresses. Verify the field mapping, especially consent, email opt-out, and blank timelines. Record the existing fixture count before importing.
2. Run the import once. Record successful rows, rejected rows, and Salesforce Lead IDs. Compare each imported row's score and priority with [expected results](../data/expected-results.csv). Check the two expected follow-up tasks for the stated user-ownership conditions and verify the consent and suppression flags on the other Hot leads.
3. Resolve rejects from the import log and resubmit only the corrected rows. Export the fixture results and retain that file with the demo evidence. Use Salesforce record IDs for subsequent updates.
4. Review the test Lead as a representative, manager, and integration user. Verify the representative's scoped access, the manager's intended role visibility, and the integration user's ability to upsert and read the conversion state of the test record. Check that a user without relevant record access receives no lead details from the agent.

### Expected functional results

| Scenario | Expected result |
| --- | --- |
| Import the fictional sample data | Eight leads with the scores and priorities in the [expected results](../data/expected-results.csv). Two follow-up tasks if both eligible Hot leads are user-owned. |
| Edit the title of the eligible 100-point Hot lead | Score remains 100 and the existing qualification task is the only one. |
| Add demo and pricing signals to `SKW-Demo-ColdFit` | The score moves from 30 to 85. Priority becomes Hot. If the lead is still eligible and user-owned, the flow creates a task. |
| Save a negative visit count or purchase timeline | Salesforce displays the corresponding validation error. |
| Record consent with both email and phone blank | Salesforce prompts for a contact channel and rejects the save. |
| Ask Agentforce about the eligible 100-point Hot lead | It states Hot and 100/100, cites stored signals, and recommends one follow-up step. |
| Ask about the Hot lead with no consent or email opt-out | It states the priority and suggests an internal review. |
| Request a Lead ID outside the user's sharing access | The advisor says the lead is unavailable. |
| Open the Lightning page as a sales rep | The card shows the score, priority, and the signals the user can access. |

Example Agentforce prompt

> Review Lead RECORD_ID. Tell me its priority and score, explain the recorded signals behind the score, and suggest one next step.

## Record the demo

1. Submit a fictional inquiry through the portal. Show its model score, enrichment, follow-up due date, and CRM status in the dashboard.
2. Submit Warm and Cold inquiries and compare their outcomes. Show the dashboard's conversion breakdown.
3. Open the synced qualified Lead and its Intake Assessment in Salesforce. Show the qualification card and owner task. Edit the Lead title and verify there is still one task.
4. In Agentforce, run the example prompt against a consenting and a non-consenting Lead ID. Show how the recommendation changes.
5. Convert a qualified Lead in Salesforce, refresh the portal row, and show the updated conversion metric.

Publish the code in a GitHub repository the mentor can access. Upload the Salesforce walkthrough and make it viewable by the mentor. In the SkillWallet overview, enter the repository URL under **Add Github Link** and the recording URL under **Add Demo Link**. Check both links from the reviewer perspective before submitting.
