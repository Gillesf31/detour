# Privacy assessment for the two-person itinerary trial

Prepared 17 December 2026 for [#14](https://github.com/Gillesf31/detour/issues/14). This assessment covers the product owner and one invited guest. Reassess before a wider release, a provider change, or adding accounts or retention.

## Purpose and necessity

The trial tests whether Claude can plan a day using only published Détour places. A person can use the map without sending anything to Claude. Testing with invented preferences is enough. Ask both testers to use fictional examples and a private browser profile on their own device. No names, addresses, medical details, details about children or identifying travel dates are needed.

## What travels and what remains

- The browser saves one personal access code for return visits until the site data is cleared or access is refused. Anyone with the code can use it. It goes over HTTPS to the Québec server in the request body, never in a link. Two separate secrets are held in AWS Parameter Store and loaded by Directus at startup.
- The browser keeps the conversation in memory. Each message sends the conversation to Directus, which forwards it with the language, date, instructions and published places to Anthropic. The code is excluded. Reloading the page clears the conversation locally. The application stores only aggregate monthly spending. Hosting and network logs may contain IP addresses and request metadata.
- Processing can occur outside Canada. Review Anthropic’s [data residency](https://platform.claude.com/docs/en/manage-claude/data-residency) and [API retention](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data). Standard API deletion is within 30 days, with exceptions including abuse investigations and legal obligations. Clearing the browser does not delete provider copies.

## Risks and controls

| Risk                                                 | Control                                                                                                                                                               | Residual risk                                                                                    |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Someone types sensitive information                  | The bilingual notice names Claude and Anthropic, warns of transfer outside Canada and asks people to omit personal details. Use fictional examples.                   | Free text can still identify someone. Each follow-up resends the conversation.                   |
| Someone copies a code or uses a shared device        | Issue independent random codes privately. Verify before entry and on every message. Revoke the affected code and restart Directus.                                    | A copied code works until revocation takes effect. Scripts on the site can read browser storage. |
| A provider or foreign authority accesses a message   | Minimize the information sent, avoid identifying examples and verify the applicable contractual protections.                                                          | Foreign access laws and provider exceptions can allow disclosure or longer retention.            |
| A support request or incident exposes a conversation | Never request codes or transcripts in a ticket. Record the approximate time and symptom. Disable affected access, investigate logs and follow the incident procedure. | Without stored conversations Détour cannot retrieve a specific exchange for the tester.          |

## Visitor access in development

The private trial remains limited to two people. The visitor path in [#56](https://github.com/Gillesf31/detour/issues/56) adds an access check before the message field opens and on each send. The visitor signs in by email with Cognito. The browser holds the session in memory and sends an access token to Directus in the request body. Directus verifies the token and uses the account ID for the payment decision. The actual payment check always declines. There is no payment provider or purchase record yet.

The account ID, email, token, payment decision and tester code stay out of the AI request. A visitor could still type personal details into a question. Keep the warning visible, keep credentials and messages out of logs, and keep conversations separate across accounts and trial access. Automated tests use fictional data and simulated paid access.

Before any visitor rollout, reassess identity and payment processing, data locations, retention, logging and the provider terms with the payment service selected for [#16](https://github.com/Gillesf31/detour/issues/16).

## Trial scope

Keep the trial to two people using fictional examples. Leave the public flag off and revoke both codes when testing ends. This note records the precautions for the trial and does not establish legal compliance. Before expanding access, review the actual processing jurisdictions, provider terms, logging and applicable obligations under the [Québec private-sector privacy act, sections 3.3 and 17](https://www.legisquebec.gouv.qc.ca/fr/pdf/lc/P-39.1.pdf).
