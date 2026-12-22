# Feedback and Bug Report Authentication

The feedback and bug-report menu items can send JSON payloads to a webhook endpoint. This guide explains what the three current modes in the Authentication dropdown do, how the extension builds the outgoing headers, and which trade-offs matter when you choose one.

This document applies to the authentication settings for both dialog types:

| Menu item  | Authentication property  | Extra fields shown when selected                                                               |
| ---------- | ------------------------ | ---------------------------------------------------------------------------------------------- |
| Bug report | `bugReport.authStrategy` | `bugReport.authToken` for Authorization header, `bugReport.customHeaders[]` for Custom headers |
| Feedback   | `feedback.authStrategy`  | `feedback.authToken` for Authorization header, `feedback.customHeaders[]` for Custom headers   |

The property-panel labels are the same in both places:

- None
- Authorization header
- Custom headers

Older layouts that still contain the removed `sense-session` value are normalized to `none`, and the extension logs a warning so the obsolete configuration is visible.

## Shared Request Flow

```mermaid
flowchart TD
    A[User opens feedback or bug-report dialog] --> B[Dialog collects user input and enabled context fields]
    B --> C[Resolve webhook URL and template fields]
    C --> D{Authentication mode}
    D -- None --> E[Add no auth-specific headers]
    D -- Authorization header --> F[Add Authorization: Bearer token]
    D -- Custom headers --> G[Add configured header pairs]
    E --> H[Send JSON POST request]
    F --> H
    G --> H
```

Both dialogs behave the same way at request time:

- The dialog collects the user's input together with the enabled context fields.
- The webhook URL is resolved at send time, including any `{{template}}` placeholders.
- The request body is sent as JSON.
- `Content-Type: application/json` is always added. It replaces a custom header with that name, in any mix of upper and lower case.
- The selected auth mode only changes the outgoing headers. It does not change the payload structure.
- The request is sent from the browser with `fetch()`, so normal browser networking rules still apply.

## Auth Modes at a Glance

| Property-panel label | Internal value | What the extension adds                                         | Typical fit                                       |
| -------------------- | -------------- | --------------------------------------------------------------- | ------------------------------------------------- |
| None                 | `none`         | No auth-specific headers beyond the normal JSON request headers | Endpoints that do not require header-based auth   |
| Authorization header | `header`       | `Authorization: Bearer <token>`                                 | APIs that expect a bearer token                   |
| Custom headers       | `custom`       | Each configured header pair from the property panel             | Gateways or APIs that require fixed named headers |

## None

`None` does not add any auth-specific header. The request still carries `Content-Type: application/json`, and the browser may still attach its own standard networking metadata.

How it works:

- The header builder returns an empty auth-header object.
- No bearer-token field or custom-header editor is shown in the property panel.
- The payload shape is identical to the other modes; only the auth headers are absent.

Use this mode when the webhook endpoint is intentionally open to the caller path, when authentication is enforced somewhere else, or when you are testing basic payload delivery first.

## Authorization Header

This mode adds a bearer token using the standard `Authorization` header:

```http
Authorization: Bearer <token>
```

How it works:

- The property panel shows a `Bearer token` field.
- The token field supports expressions, so the final value can be resolved dynamically.
- When the dialog sends the request, the extension builds `Authorization: Bearer <token>` from the resolved token value.
- If the token resolves to an empty string, no `Authorization` header is added.

Use this mode when your webhook expects bearer-token auth. It is the simplest choice for API gateways, webhook receivers, and backends that already use `Authorization` headers.

## Custom Headers

This mode lets you define the exact header names and values that should be sent.

How it works:

- The property panel shows a `Custom headers` array.
- Each row becomes one outgoing header when both `name` and `value` are non-empty.
- Both header names and values support expressions.
- The configured pairs are forwarded as entered, except `Content-Type`, which is always `application/json`.
- If the same header name is configured more than once, the later value overwrites the earlier one in the constructed headers object.

Use this mode when the endpoint expects headers such as `X-API-Key`, `X-Environment`, `X-Tenant`, or similar values that do not fit the bearer-token pattern.

## Who Can See the Token

**Everyone who can open the app can get the bearer token and the custom header values.** The browser sends the webhook request, so Qlik Sense has to give the browser the values it sends. Anyone with some technical knowledge can read them there, for example in the browser's developer tools.

- Nothing in the app hides them. The payload preview shows them as redacted, but the browser still has them.
- An expression doesn't hide them either: Qlik Sense works out the value and sends the result to the browser.
- App developers who can edit the sheet also see them in the property panel.

So treat them as something every user of the app has:

- **Use a token that can only submit reports.** It should not be able to read, change or delete anything.
- **Don't reuse a token from another system,** such as a personal access token, an admin key or a database's service key.
- **Expect that others may use the address and the token.** Check and limit what the receiver accepts, and make sure that you can replace the token.
- **If the receiving system only has powerful tokens,** put a small service of your own in between. The extension sends to that service, which keeps the powerful token on the server.

## Allowing the Webhook on Qlik Cloud

Qlik Cloud has a Content Security Policy (CSP), a list of the addresses that a page may connect to. **A webhook on any address outside Qlik Cloud is blocked until a tenant administrator adds it to that list.** The user then sees "Failed to submit bug report. Please try again.", or the same for feedback, and nothing reaches the webhook.

To allow the webhook:

1. In Qlik Cloud, open **Administration > Content Security Policy** and select **Add**.
2. Enter a **Name**, such as `HelpButton.qs webhook`.
3. In **Origin**, enter only the host name of the webhook, such as `helpdesk.example.com`, without `https://` and without the path.
4. Under **Directive**, select **connect-src**.
5. Select **Add**, and ask users to refresh their browser.

This takes the Tenant Admin role, or a custom role with the Admin CSP permission. The webhook must use `https://`. For more about the list, see [Qlik's help on the Content Security Policy](https://help.qlik.com/en-US/cloud-services/Subsystems/Hub/Content/Sense_Hub/Admin/mc-administer-content-security-policy.htm).

To check whether the CSP is what stops a report, open the browser's developer console and send one. A blocked request gives an error that names `connect-src`.

A client-managed Qlik Sense site has a CSP only if someone has added one, for example in the virtual proxy's additional response headers or in a reverse proxy. If yours has one, its `connect-src` must allow the webhook too.

The CSP and CORS are two separate checks, and a report has to pass both. The CSP is set in Qlik Sense and says where the page may send. CORS is set at the webhook and says which pages it accepts requests from.

## Payload Preview and Operational Caveats

When `Show payload` is enabled for a feedback or bug-report item, the payload preview dialog applies the same auth-mode rules that the real request uses.

- Bearer-token values and other sensitive-looking header values are redacted in the preview.
- The dialog can open even if the webhook URL is empty. If the endpoint is missing or invalid, the request still fails later when the user tries to send it.
- There is no built-in retry logic.
- Cross-origin endpoints must allow the request under normal browser CORS rules.
- On Qlik Cloud, the tenant's Content Security Policy must allow the endpoint. See [Allowing the Webhook on Qlik Cloud](#allowing-the-webhook-on-qlik-cloud).

## Choosing the Right Mode

| If your endpoint expects         | Recommended mode     |
| -------------------------------- | -------------------- |
| No auth header                   | None                 |
| `Authorization: Bearer ...`      | Authorization header |
| One or more named custom headers | Custom headers       |

## Related Documentation

- [Menu Items - App Developer Guide](./menu-items-app-developer.md)
- [Property Panel Reference](./property-panel-reference.md)
- [Template Fields](./template-fields.md)
