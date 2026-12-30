# Optional sponsor ads

Draw Duel supports a direct sponsor message on the home page and results screen. It does not automatically enroll in an ad network or pay for clicks. Sponsor links are clearly marked and no third-party scripts or trackers are loaded.

An adult game owner can configure the existing Render service under **Environment** using these variables:

| Variable | Example value |
| --- | --- |
| `ADS_ENABLED` | `true` |
| `SPONSOR_TEXT` | `Visit our art shop` |
| `SPONSOR_URL` | `https://example.com/` |

Use the sponsor's actual approved HTTPS link and message. Set `ADS_ENABLED` to `false` to disable the placement. Apply the environment changes and redeploy the service if Render does not do so automatically. Players can hide sponsor messages in Ad settings.

For a third-party advertising network, the guardian should check the provider's age, eligibility, child privacy and consent requirements before setting up an account. Network ads require a separate integration and are not enabled by these settings. Never put passwords, billing information, or API secrets in public code or sponsor text.
