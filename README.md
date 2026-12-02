# AI-Powered Lead Generation System

Salesforce Administrator with AI Agentforce | SkillWallet individual project

Lead Studio captures inquiries through a website form, enriches them with a business-need category, and uses a Bernoulli Naive Bayes classifier to rank them. Hot and Warm leads go to Salesforce when connected. The portal schedules a follow-up for every lead and tracks qualification, CRM sync, and conversion in a dashboard. Salesforce Flow creates owner tasks for eligible qualified leads and Agentforce explains the saved results.

## Run the portal locally

```powershell
cd web
npm.cmd start
```

Use Node.js 22.13 or later. Open `http://127.0.0.1:4173` for the form or `http://127.0.0.1:4173/dashboard` for the dashboard. `npm test` runs the capture, scoring, CRM adapter, retry, and dashboard tests. The local demo requires no keys and persists inquiries in `web/runtime/leads.sqlite`. Demo conversions are simulated. Use fictional leads while demonstrating. See the [project brief and story checklist](docs/skillwallet-project.md) and the [connected setup](docs/setup.md#connect-the-portal-to-salesforce).

## Qualification logic

The website model learns from 24 synthetic examples. It uses demo intent, pricing interest, repeat activity in the same browser session, industry fit, purchase timeline, and a recognized business need. The score is an educational ranking, with Hot at 70 and Warm at 40. Hot, Warm, and Cold generate follow-ups due after one, three, and seven days respectively. The portal creates internal follow-up records. In Salesforce, consenting Hot and Warm leads with a user owner and no contact suppression flags also generate Salesforce tasks.

Salesforce preserves a website lead's model score. For leads entered directly in Salesforce or imported without a website score, Flow uses these points.

| Signal | Qualification points |
| --- | ---: |
| Explicit demo request | 35 |
| Pricing page visit | 20 |
| Website visits | 3 each, capped at 15 |
| Confirmed target segment match | 15 |
| Known purchase timeline of 0 to 30 days | 15 |

## Project files

- `web` contains the form, model, Salesforce adapter, dashboard, and automated tests.
- `force-app/main/default/objects/Lead` defines fields and validation rules.
- `force-app/main/default/flows` scores leads and creates owner tasks.
- `force-app/main/default/classes` contains a read-only Agentforce action and Salesforce tests.
- `force-app/main/default/aiAuthoringBundles` defines the Lead Qualification Advisor employee agent.
- `force-app/main/default/lwc/leadQualification` provides a Lightning Lead record card.
- [Salesforce setup](docs/setup.md) covers deployment, page configuration, reporting, and migration.
- [Operations runbook](docs/operations.md) covers API routes, release checks, and recovery.
- [Verification and demo](docs/verification-and-demo.md) covers test scenarios and SkillWallet submission.

## Deploy to a training org

Use the Salesforce CLI and an Agentforce-enabled Salesforce training or Developer Edition org. Run from the directory containing this README.

```powershell
sf org login web --alias skillwallet-leads
sf project deploy start --metadata CustomObject CustomField ValidationRule Flow ApexClass LightningComponentBundle PermissionSet CustomApplication CustomTab Role --target-org skillwallet-leads --wait 30
sf org assign permset --name Lead_Qualification_Sales --target-org skillwallet-leads
sf apex run test --class-names LeadQualificationTest --target-org skillwallet-leads --wait 20 --result-format human
sf agent publish authoring-bundle --api-name Lead_Qualification_Advisor --target-org skillwallet-leads --skip-retrieve
```

Open the published agent in Agentforce Builder and test it with the demo records before activation. [Salesforce deployment commands](https://developer.salesforce.com/docs/platform/salesforce-cli-reference/guide/cli_reference_project_deploy_start.html) | [Agentforce publishing](https://developer.salesforce.com/docs/ai/agentforce/guide/agent-dx-nga-publish.html)
