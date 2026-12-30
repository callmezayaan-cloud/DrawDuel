# Hosting Draw Duel on Render

This option uses a free Render web service. The service has a stable URL while it is hosted. Free services can sleep after 15 minutes of inactivity and take about a minute to wake. Rooms are held in memory and disappear when the service restarts. Free usage limits apply.

## Publish

1. Create a GitHub repository and upload the **contents** of this DrawDuel folder. Keep `render.yaml`, `package.json`, `public`, `src`, and `tools` at the repository root. Do not upload `node_modules` or `.wrangler`.
2. Sign in at https://render.com/ and open the dashboard.
3. Choose **New** then **Blueprint**, connect the repository, and review the service. The included `render.yaml` selects the Free plan. Check that the plan still says Free before deploying. No paid plan or billing access is needed for this setup.
4. Deploy. When the service is live, copy its `https://…onrender.com` URL from the dashboard and share it with players.

If the service is asleep, open the link and wait for it to wake before creating a room. Create a new room if the server has restarted.

The local Windows instructions remain in `README.md`. Cloudflare deployment instructions in that file are a separate option.
