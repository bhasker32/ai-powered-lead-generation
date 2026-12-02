# SkillWallet project report

## Scope and objectives

Lead Studio helps a sales team collect inquiries, identify promising prospects, and monitor conversion. The system includes a website smart form, qualification model, sales dashboard, Salesforce metadata, and Agentforce advisor. The implementation uses fictional data for demonstration. Calibration with verified historical outcomes and deployment to the course Salesforce org are rollout steps.

## Business requirements and acceptance checks

| Requirement | Acceptance check |
| --- | --- |
| Capture via a smart website form | An inquiry persists after submission and combines its answers with browser-session activity. |
| Score, enrich, and qualify | The classifier yields a score and band and categorizes a recognizable business need. |
| Send qualified leads to CRM automatically | A Hot or Warm inquiry starts a Salesforce Lead upsert and linked Intake Assessment upsert. A Cold inquiry stays in the portal. |
| Trigger follow-up according to score | Hot gets a one-day review, Warm three days, and Cold seven days. Contact permission controls the recommendation. Eligible Hot and Warm leads also generate a Salesforce owner task. |
| Analyze conversion and performance | The dashboard shows captured, qualified, and converted counts, overall conversion, and conversion by priority. A synced record can read its actual Salesforce conversion state. |

## Plan and constraints

The website visitor needs a short inquiry form and clear contact choices. The sales rep needs the lead's priority, supporting signals, and a dated follow-up. The sales manager needs conversion by priority. The Salesforce administrator owns deployment, permissions, and CRM reconciliation.

| SkillWallet epic | Estimated duration | Completion evidence |
| --- | --- | --- |
| Requirement Analysis & Planning | 2 hours | Scope, acceptance checks, and risks documented. |
| Backend Development & Configurations | 2 hours | Capture-to-CRM workflow tested locally. Salesforce source prepared for deployment. |
| UI/UX Development and Customization | 2 hours | Form, dashboard, responsive layout, and org access setup documented. |
| Data Migration, Testing & Security | 1 hour | Synthetic import files and local checks prepared. Confirm migration and access in the org. |
| Deployment, Documentation & Maintenance | 2 hours | Runbook and local walkthrough prepared. Deploy to the course org and verify reviewer access. |

The portal should retain valid inquiries after a restart, prevent repeated writes for the same intake ID, keep the dashboard private in connected mode, and present a usable form at desktop and mobile widths. The local workflow needs Node.js 22.13 or later and a writable database directory. Live verification also needs an Agentforce-enabled Salesforce training org, an integration identity, and a test sales user.

| Risk | Response |
| --- | --- |
| Salesforce accepts the Lead but rejects the Intake Assessment | Show a retry status in the dashboard. Retry with the same external ID and verify one linked assessment. |
| A sales rep interprets the model score as a conversion probability | Explain the six signals and validate ranking quality against observed outcomes before changing assignment or follow-up policy. |
| CSV mapping changes consent or creates duplicates | Reconcile imported values and rejected rows before any outreach or second import. |
| A user has more Salesforce access than intended | Compare manager, rep, and integration access with the expected sharing setup before rollout. |

## Architecture and data model

```mermaid
flowchart LR
    Form[Smart website form] --> Model[Scoring and topic enrichment]
    Model --> Store[(SQLite intake and follow-up)]
    Store --> Dashboard[Sales dashboard]
    Store -->|Hot and Warm| CRM[Salesforce Lead]
    CRM --> Assessment[Intake Assessment]
    CRM --> Flow[Salesforce owner task]
    CRM --> Agent[Agentforce advisor]
    CRM -->|Conversion state| Dashboard
```

An intake UUID identifies one inquiry, the Salesforce Lead upsert, and its corresponding Intake Assessment. The relationship from Intake Assessment to Lead keeps scoring records linked to their CRM records. Portal activity signals are browser-session indicators. Treat them as an estimate and validate the model using authoritative data before using scores to make business decisions.

## Interface wireframes

```text
INQUIRY FORM                     SALES DASHBOARD
Lead Studio   Sales dashboard    Lead Studio              Inquiry form
+------------+---------------+   +------------------------------------+
| Summary    | Contact fields|   | Captured / Qualified / Converted   |
| Budget     | Buying context|   | Conversion by priority             |
| details    | Consent       |   | Pipeline               Priority    |
|            | Submit/status |   | Lead / Score / Task / CRM / Outcome|
+------------+---------------+   +------------------------------------+
```

On narrow screens the form moves below the introduction, dashboard totals wrap, and the pipeline table scrolls inside its panel. The form uses persistent labels and a submission status message. Priority is shown in text alongside color. The recorded desktop walkthrough and mobile layout check verify the implemented flow.

## SkillWallet story coverage

| Story | Deliverable or org evidence |
| --- | --- |
| Defining Project Scope and Objectives | Scope and acceptance checks in this report. |
| Understanding Business Requirements | Requirements and architecture in this report. |
| Salesforce Account | Authenticate to an Agentforce-enabled training org and capture the course org evidence. |
| Objects Creation | Standard Lead and Task plus the deployable `Intake_Assessment__c` object. |
| Tabs | Intake Assessments custom tab and Lead Studio navigation. |
| Fields and Relationships | Lead signals and intake external IDs, plus a Lead lookup from Intake Assessment. |
| Application Creation | Lead Studio Lightning app and the website portal. |
| Validation Rules | Website validation and deployable Lead rules for nonnegative inputs, consent, and intake score. |
| Flows | Before-save qualification and an after-save follow-up task flow. |
| Agentforce | Lead Qualification Advisor authoring bundle with a user-mode Apex action. |
| Profiles | Clone a license-appropriate minimum-access profile and assign the provided permission set in the target org. |
| Users | Provision or select a training manager, sales rep, and integration user in the target org. |
| Roles | Deployable Lead Studio Manager and Representative roles. Assign and verify them in the target org. |
| Data Migration, Testing & Security | Fictional CSVs, portal tests, Salesforce Apex tests, scoped permission sets, and sharing checks. |
| User Adoption and Change Management | Pilot and training checklist below. |
| Project Documentation | README, configuration guide, this report, and the demo checklist. |
| Guidelines for Project Documentation and Submission | Stage the GitHub and demo links using the submission checklist. |

## Pilot and adoption

1. Walk the sales manager and rep through one Hot and one Warm lead. Confirm they can interpret the score, check consent, and find the follow-up task.
2. Use a small fictional pilot dataset. Compare displayed priorities to the recorded signals. Measure qualified intake volume, time to review, CRM sync failures, and conversion by priority.
3. Review false positives, false negatives, and skipped follow-ups with the pilot users. Record changes in GitHub and repeat the acceptance tests before expanding access.

See the [configuration guide](setup.md), [operations runbook](operations.md), and [verification and submission checklist](verification-and-demo.md).
