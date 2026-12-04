# Daily Task Manager

Full-stack daily task management application with a Next.js frontend and a Node.js + Express + MongoDB backend.

## Project Structure

```text
daily-task-manager/
├── frontend/          # Next.js (App Router, TypeScript, Tailwind CSS)
│   ├── src/
│   ├── next.config.ts # Proxies /api/* to BACKEND_URL
│   └── package.json
├── backend/           # Node.js + Express + MongoDB (Mongoose) API
│   ├── src/
│   ├── .env.example
│   └── package.json
├── render.yaml        # Render Blueprint for both services
└── .gitignore
```

## Local Development

### 1. Start the Backend (`backend/`)
```bash
cd backend
cp .env.example .env   # Configure MONGODB_URI, CORS_ORIGIN, and admin credentials
npm install
npm run dev            # Runs on http://localhost:5000
```

### 2. Start the Frontend (`frontend/`)
```bash
cd frontend
npm install
BACKEND_URL=http://localhost:5000 npm run dev   # Runs on http://localhost:3000
```

## Deployment (Render)

1. Set up a MongoDB Atlas cluster and copy the connection string.
2. Push this repository to GitHub.
3. In the [Render Dashboard](https://dashboard.render.com/), go to **New + → Blueprint** and select this repository.
4. Render will read `render.yaml` and create:
   - `daily-task-manager-api` (`rootDir: backend`)
   - `daily-task-manager-web` (`rootDir: frontend`)
5. Provide `MONGODB_URI` and `ADMIN_PASSWORD` when prompted, then deploy.
