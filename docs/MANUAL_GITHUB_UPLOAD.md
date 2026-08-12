# Manual GitHub Upload (No ChatGPT Account Connection Required)

You do **not** need to connect GitHub to ChatGPT.

## Option A — GitHub website

1. Sign in to GitHub using your own account.
2. Create a new repository, for example `scic-ejp13-backend`.
3. Extract the ZIP locally.
4. Upload the project files to the repository.
5. Do not upload a real `.env` file containing secrets. The included `.gitignore` ignores `.env`; keep `.env.example` in the repository.
6. Commit the files.

## Option B — Git CLI

From the extracted project folder:

```bash
git init
git add .
git commit -m "Build SCIC EJP-13 backend API"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

Before deploying, configure a real PostgreSQL `DATABASE_URL`, a strong `JWT_SECRET`, and the deployed frontend origin in `CORS_ORIGIN`.
