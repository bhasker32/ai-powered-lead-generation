# Deployment and operations

## Release sequence

1. Run `npm test` in `web`. Convert the Salesforce project to Metadata API format or validate deployment against the course org. Record the source revision and save the current Salesforce configuration before changing an existing org.
2. Follow the [Salesforce setup guide](setup.md) and deploy the metadata before connecting the portal. Set the assignment rule and test the integration permission set. Run the Apex tests and preview the agent with fictional leads.
3. For a hosted portal, deploy `web` to a Node.js host with a writable persistent volume. Keep the service on a single instance for the SQLite configuration. Set the database path and credentials outside source control. Serve public traffic through HTTPS and restrict access to the dashboard. Put the portal in connected mode only after the Salesforce smoke test is ready.
4. Submit fictional Hot, Warm, and Cold leads. Check the portal, Salesforce Lead and Intake Assessment, owner task, and Agentforce response. Convert one test Lead in Salesforce and confirm that **Check Salesforce** updates the dashboard. Run the rep and manager access checks before receiving real data.

## API reference

All write requests use JSON. Portal requests use the same origin as the form. In connected mode, the dashboard API requires HTTP Basic authentication over HTTPS when hosted.

| Method and route | Request and result |
| --- | --- |
| `POST /api/leads` | Accepts a new UUID, name, company, email, industry, optional need and timeline, and the form's activity and consent flags. Returns `202` with a reference after saving. A repeat with the same UUID and data reuses the saved intake. Invalid data returns `400`. Reusing the UUID with different data returns `409`. CRM sync starts after saving. |
| `GET /api/admin/leads` | Returns the current mode and the dashboard rows, including score, band, topic, follow-up, CRM state, and conversion status. |
| `POST /api/admin/leads/{id}/retry` | Accepts `{}`. Retries a pending or failed CRM write with the same unique intake reference. Check the refreshed row for the final sync status. |
| `POST /api/admin/leads/{id}/refresh` | Accepts `{}`. Fetches the Salesforce conversion state for a synced Lead. |
| `POST /api/admin/leads/{id}/convert` | Accepts `{}`. Marks a qualified local demo record as converted. Use Salesforce to convert a Lead in connected mode. |

## Monitor, back up, and recover

- Check the portal for `Syncing` or `Retry needed` rows and compare qualified intakes with Salesforce Leads and Intake Assessments. A failed assessment write can leave an existing Lead. Use the same intake reference when correcting permissions or retrying.
- Review Salesforce Flow errors and Agentforce test results after changing permissions, assignment rules, or scoring. Review qualification volume and conversion by band with the sales manager. Check the website model and Salesforce Flow separately when changing scoring.
- Back up the SQLite data using a consistent SQLite backup or a snapshot with the service stopped. Keep the backup private, encrypted by the storage host, and separate from the GitHub repository. Test restoring to a separate directory before replacing a live database.
- To roll back a faulty release, stop portal intake, deploy the last verified application release, and restore the last verified Flow and agent versions if affected. Preserve the current data and reconcile any requests captured since the earlier backup. Reopen intake after a fictional record passes the smoke checks.

The training deployment needs an org-specific review of HTTPS, encrypted storage, credential handling, retention, sharing, and access logs. The local test results describe the demo environment.
