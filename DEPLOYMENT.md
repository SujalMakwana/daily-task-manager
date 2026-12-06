# Office Employee Daily Task Management System — Deployment Guide

## 1. Architecture Overview
- **Frontend**: Next.js App Router (`daily-task-manager/frontend`) proxying `/api/*` requests to `BACKEND_URL`.
- **Backend**: Node.js + Express + MongoDB (`daily-task-manager/backend`) handling authentication, RBAC (`ADMIN`, `MANAGER`, `EMPLOYEE`), tasks, daily work reports, attendance, departments, notifications, audit logs, file attachments, and database backups.

## 2. Environment Variables
### Backend (`daily-task-manager/backend/.env`)
- `PORT=5000`
- `MONGODB_URI=mongodb://127.0.0.1:27017/daily_task_manager` (or production MongoDB Atlas / internal server URI)
- `AUTH_SECRET=<strong-random-32+-char-secret>`
- `CORS_ORIGIN=https://tasks.yourcompany.internal` (or `http://<office-server-ip>:3000`)
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (used to seed the initial default Admin in the `admins` collection)
- `HTTPS=true` (enable when running behind HTTPS reverse proxy)

### Frontend (`daily-task-manager/frontend/.env`)
- `BACKEND_URL=http://127.0.0.1:5000`

## 3. Production Startup
1. Install dependencies:
   - `cd backend && npm install --production`
   - `cd frontend && npm install && npm run build`
2. Start backend (with PM2 or systemd):
   - `cd backend && npm start`
   - On first startup, `seedDatabase({ reset: false })` automatically creates the single default Admin in the `admins` table and initializes clients/modules if empty.
3. Start frontend:
   - `cd frontend && npm start`

## 4. Internal Office Network & HTTPS Setup
- Host behind **Nginx** or **Caddy** on your office server / private VPN:
  - Proxy `/` -> `http://127.0.0.1:3000`
  - Proxy `/api/` -> `http://127.0.0.1:5000/api/` (or let Next.js `BACKEND_URL` rewrite handle `/api/*`)
- Restrict firewall ports so only internal office IPs / VPN can reach ports `80`/`443`, and keep MongoDB (`27017`) bound to `127.0.0.1`.

## 5. Admin & Employee Onboarding
1. Sign in with the initial Admin account from `backend/.env`.
2. Go to **Departments** to configure company departments and working days.
3. Go to **Employees** -> **Add Employee** to create accounts for Managers (`MANAGER`) and Employees (`EMPLOYEE`), assign departments, and set reporting managers.
4. Employees can sign in from any office computer or mobile browser.

## 6. Backup & Recovery
- **In-App JSON Backup**: Admin -> **Settings** -> **System & Data** -> **Download Database Backup (JSON)** (`GET /api/backup`).
- **MongoDB Snapshot**: Schedule daily `mongodump --uri="$MONGODB_URI" --out=/backups/$(date +%F)` via cron/Task Scheduler.
- **Attachments**: Back up `backend/uploads/` alongside your database backups.
