# GitHub synchronization

This workspace synchronizes its tested, published changes to `mizanhoqueuit123-gif/COLLEGE-RESOURCE-HUB` on the `main` branch.

Run `node scripts/configure-github-autopush.mjs` once after cloning the repository into a new development workspace. It creates the `github` remote if needed and activates the tracked `.githooks/post-commit` hook. The hook attempts to push every successful local commit to `github/main` without allowing a temporary network failure to block the completed commit.

For each future feature or bug fix, validate the work, publish the project checkpoint, run `git add -A`, commit with a descriptive message, and let the hook push. If the network is unavailable, retry with `git push github HEAD:main` once connectivity returns. Never commit environment files, API keys, session cookies, or other secrets.
