# Salesforce setup

## Access and permissions

Use an Agentforce-enabled Salesforce training org. Enable Einstein and Agentforce if the org offers those settings. Use an employee agent so its action runs as the signed-in user. Assign sales reps **Lead Qualification Sales**. Assign **Lead Qualification Agent Read** to users who only need the advisor and read access to its fields. Keep Lead sharing and licenses in place. Review existing grants in each user's profile and permission sets before treating a field as read-only. The Apex action uses a user-mode query and returns qualification signals for one accessible Lead ID.

For the SkillWallet profile, user, and role stories, clone a suitable minimum-access profile for the available Salesforce license, such as **Lead Studio Sales**, and assign the Sales permission set. Create or select one test manager and one test representative with valid org-specific email addresses. Assign the supplied **Lead Studio Manager** role to the manager and **Lead Studio Representative** to the rep. Run the record-sharing checks under both accounts. Set up a separate API user for the portal. Existing org profiles, licenses, and user addresses determine these settings.

## Lead page and sales workspace

1. Open **Lead Studio** in the App Launcher. In **Object Manager**, edit the sales team's **Lead** page layout. Add the six qualification inputs and the calculated fields in a **Lead Qualification** section. Make the calculated fields read-only on the layout. Add the **Intake Assessments** related list. In the **Intake Assessment** layout, add Lead, Intake Reference, Intake AI Score, Intake AI Topic, and Priority.
2. In **Lightning App Builder**, add the **Lead Qualification** card to the Lead record page. Save and activate the page for the intended Sales app and profile.
3. In **Leads**, create a **Hot Leads** view and filter **Qualification Priority** to Hot. Display Lead Name, Company, Owner, Qualification Score, Qualification Priority, and Status. Sort by Qualification Score descending.
4. In **Reports**, save a **Leads** report as **Lead Priority by Owner**. Filter to unconverted leads and set the date range to All Time. Group rows by Qualification Priority and Lead Owner. Add a record-count chart to a **Lead Qualification Overview** dashboard. Share the folders with the sales team.

## Capture and migration

For manual capture, create a Lead in Sales and fill in the qualification signals. For website capture in the training org, use **Setup > Web-to-Lead**. Generate a form with First Name, Last Name, Company, Email, Phone, Demo Requested, and Follow-up Consent. Use the generated identifiers and an approved return URL. Keep consent optional. Load website visit counts, pricing signals, and target fit from trusted Salesforce or integration inputs. Link website activity to a Lead only when the source data identifies that Lead.

For a trial, use [sample-leads.csv](../data/sample-leads.csv) in a clean org. In Salesforce Data Import Wizard, select **Leads** and **Add new records**. Map the CSV headers to the Lead fields in Object Manager. Check field permissions, Lead owner assignment, and the active Lead duplicate rule. To enrich existing records later, export the Salesforce Lead IDs and use Data Loader Update or an approved integration with those IDs. Review success and error output after each import.

## Follow-up and Agentforce

A task is created when a consenting Hot or Warm Lead with no contact suppression flags is first assigned to a user and saved. The due date is one day for Hot and three days for Warm. The Hot Leads view also surfaces queue-owned Leads. Assign one to a user to trigger follow-up. Cold portal leads stay in the portal with a seven-day review. The task is an internal reminder. Recheck the lead's current contact preferences before outreach.

Publish the authoring bundle after deploying the Salesforce metadata. Preview **Lead Qualification Advisor** in Agentforce Builder. If setting it up from the builder, create an **Employee Agent**, add a **Lead Review** subagent, and attach the **Get Lead Qualification Signals** Apex action. Require the Lead Record ID input. Use the scope and instructions from the [Agent Script](../force-app/main/default/aiAuthoringBundles/Lead_Qualification_Advisor/Lead_Qualification_Advisor.agent). Activate the tested version and grant access to the intended sales staff.

## Connect the portal to Salesforce

1. Deploy the CRM metadata. In the training org, configure an OAuth external client app with the `api` scope and client credentials enabled. Set a dedicated run-as user with API access and **Lead Intake Integration**. Grant the user any required baseline permissions for standard Lead fields and verify Read/Create/Edit on the relevant Salesforce records.
2. Configure an active Lead assignment rule for website inquiries that routes to a Salesforce sales user. The adapter sends Lead Source `Web` and requests assignment-rule processing. Confirm that source value exists and verify the created task owner. When assignment changes ownership away from the integration user, configure scoped Lead sharing so the integration can retry writes and read conversion state. Share portal-created assessment records read-only to the appropriate sales role or group.
3. Copy `web/.env.example` to `web/.env`. Enter the Salesforce My Domain HTTPS origin, client ID, client secret, and a strong `DASHBOARD_PASSWORD` locally. Keep the file outside all uploads. Start the portal from `web` and authenticate on the dashboard using `admin` and that password. The default bind address is localhost. If using a server, serve through HTTPS with access restricted for the admin dashboard and keep the SQLite database on a durable volume.
4. Submit a fictional Hot lead through the portal. Check the dashboard for **Synced**, then verify the Lead and related Intake Assessment in Salesforce. If a partial write fails, **Retry sync** uses the same unique intake key for both records. After converting the Lead in Salesforce, select **Check Salesforce** on its dashboard row.

[Salesforce OAuth client credentials](https://developer.salesforce.com/blogs/2024/02/invoke-rest-apis-with-the-salesforce-integration-user-and-oauth-client-credentials) | [Salesforce external-ID upsert](https://developer.salesforce.com/docs/platform/api-rest/guide/resources-sobject-upsert-patch.html)

## Maintenance

Review score-band counts and conversion outcomes after collecting enough historical data. To change the weights, edit the before-save Flow in the training org and rerun the tests. Resave eligible existing leads when recalculation is required. Preserve the deduplication subject when editing the task Flow. Review import errors, Flow errors, Agentforce preview results, and sales feedback after changes.

[Salesforce duplicate management](https://trailhead.salesforce.com/content/learn/modules/sales_admin_duplicate_management/sales_admin_duplicate_management_unit_2) | [Salesforce Apex action security](https://developer.salesforce.com/blogs/2025/05/best-practices-for-building-agentforce-apex-actions)
