# Deployment workflow

- All new work goes to the dev branch `claude/cool-bardeen-apzpv8`. Vercel builds every push to that branch as a **preview** deployment, so check changes there first.
- Do not push to `main` and do not fast-forward it until the user says "merge" or "merge to main". `main` is the production deployment.
- Do not create pull requests unless the user asks.
- Do not force-push.
