# Public storefront review

Local production builds of [PR #317](https://github.com/skylentglobalofficial-design/newlms/pull/317) at `dab93af` and the proposed changes, using the same anonymous session and public content fixtures. Select a capture to view it at its original size.

The mobile signup capture is scrolled slightly to include the help link. SQL and college captures focus on the editor and rollout steps.

## Create Account · `/signup`

Consent starts unchecked. The email OTP button stays disabled until consent is given. The only help link goes to support.

| Viewport | Before | After |
| --- | --- | --- |
| 1440 × 900 | [![before Create Account 1440](before/signup-1440.png)](before/signup-1440.png) | [![after Create Account 1440](after/signup-1440.png)](after/signup-1440.png) |
| 390 × 844 | [![before Create Account 390](before/signup-390.png)](before/signup-390.png) | [![after Create Account 390](after/signup-390.png)](after/signup-390.png) |

## Sign In · `/login`

The selected tab has a white background and lavender outline. Password reset remains available.

| Viewport | Before | After |
| --- | --- | --- |
| 1440 × 900 | [![before Sign In 1440](before/login-1440.png)](before/login-1440.png) | [![after Sign In 1440](after/login-1440.png)](after/login-1440.png) |
| 390 × 844 | [![before Sign In 390](before/login-390.png)](before/login-390.png) | [![after Sign In 390](after/login-390.png)](after/login-390.png) |

## SQL practice · `/labs/sql-practice`

The starter query fits through ORDER BY net_revenue DESC in both the input and the syntax highlighting layer.

| Viewport | Before | After |
| --- | --- | --- |
| 1440 × 900 | [![before SQL practice 1440](before/sql-practice-1440.png)](before/sql-practice-1440.png) | [![after SQL practice 1440](after/sql-practice-1440.png)](after/sql-practice-1440.png) |
| 390 × 844 | [![before SQL practice 390](before/sql-practice-390.png)](before/sql-practice-390.png) | [![after SQL practice 390](after/sql-practice-390.png)](after/sql-practice-390.png) |

## 72-Hour Rollout · `/colleges`

The rollout action sits 20 px below the cards, centered on desktop and spanning the cards on mobile.

| Viewport | Before | After |
| --- | --- | --- |
| 1440 × 900 | [![before 72-Hour Rollout 1440](before/colleges-1440.png)](before/colleges-1440.png) | [![after 72-Hour Rollout 1440](after/colleges-1440.png)](after/colleges-1440.png) |
| 390 × 844 | [![before 72-Hour Rollout 390](before/colleges-390.png)](before/colleges-390.png) | [![after 72-Hour Rollout 390](after/colleges-390.png)](after/colleges-390.png) |

## Verification

All eight route and viewport combinations passed on the local production build. Playwright detected zero console errors, page errors, broken images or horizontal overflow. Browser requests were limited to local reads. No forms were submitted.
