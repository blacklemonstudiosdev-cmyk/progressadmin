# BLS Progress: Admin site

Private editor for the customer progress site. Password-protected; every API call is checked server-side.

Pressing **Publish** makes one commit to the customer repo (`data.json` plus any new or removed images in `images/`). Vercel redeploys the customer site on that push, so no GitHub Actions workflow is needed.

## Setup
1. Push this folder to its own git repo and import it into Vercel. Name the project `blsprogress` (Vercel project names are lowercase; `BLSProgress.vercel.app` works too since URLs are not case sensitive).
2. Create a GitHub **fine-grained personal access token**:
   GitHub → Settings → Developer settings → Fine-grained tokens → Generate.
   Repository access: **Only select repositories** → the customer repo. Permissions: **Contents: Read and write**.
3. In Vercel → Project → Settings → Environment Variables, add:
   - `ADMIN_PASSWORD`: a long password for the admin site
   - `GITHUB_TOKEN`: the token from step 2
   - `GITHUB_REPO`: `your-username/your-customer-repo`
   - `GITHUB_BRANCH`: optional, defaults to `main`
4. Redeploy, sign in, add products, press Publish.

## Notes
- Images are resized in your browser to max 1800px JPEG before upload (Vercel functions cap request bodies at about 4.5MB).
- New images are staged in the repo's git storage as soon as you upload them, but only appear on the site when you Publish.
- Removed images and deleted products are only removed from the repo when you Publish.
- If branch protection is on for the customer repo, it must allow this token to push.
- The admin URL is `noindex` and is never linked from the customer site.
