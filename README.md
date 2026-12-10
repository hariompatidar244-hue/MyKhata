# MyKhata — Personal Finance & Expense Management Web Application

MyKhata is a full-stack personal finance and expense management web application built with **React, Vite, Tailwind CSS, Recharts, Node.js, Express.js, and MongoDB (Mongoose)**. It is designed for Indian Rupees (`₹`), `DD-MM-YYYY` date formatting, `Asia/Kolkata` (IST) timezone accuracy, and location-wise financial tracking across **Indore**, **Village**, and **Other**.

---

## Key Features

- **Single-User Private Authentication**:
  - First-time account registration automatically seeds default Income Sources (5) and Expense Categories (17).
  - Public registration automatically locks after the first account is created.
  - JWT authentication, bcrypt password hashing (`bcryptjs`), protected routes, persistent login, profile editing, and password change.
- **Dashboard & Insights**:
  - KPI cards: Total Income, Total Expenses, Total Savings, Savings Percentage, Transaction Count, and Monthly Average Expenses.
  - Current month vs. previous month comparison with percentage deltas.
  - Highest expense category and highest spending day highlights.
  - Interactive charts: Income vs. Expense, Monthly Spending & Savings Trend, Category-wise Donut Chart, and Location-wise Monthly Comparison.
  - Date filters: Today, This Week, This Month, Last Month, This Year, and Custom Date Range.
- **Location-Wise Tracking (`Indore`, `Village`, `Other`)**:
  - Every income and expense entry carries a location tag.
  - Dedicated income, expense, savings, and category breakdowns per location.
- **Income, Expense & Unified Transaction Management**:
  - Full CRUD with search, filtering (type, category, location, payment method, date range), sorting (date & amount), pagination, details modal, and CSV export.
  - Integer-paise (`amountPaise`) storage prevents floating-point rounding drift.
- **Monthly Budgets**:
  - Overall monthly budget and category-wise budgets with visual progress bars, warning threshold alerts, overspending alerts, and Copy Last Month utility.
- **Savings Goals**:
  - Track financial targets (e.g., Emergency Fund, Bike Purchase, Business Capital) with contribution history and automatic completion detection without counting internal transfers as expenses.
- **Categories Management**:
  - Custom icons and colors for income & expense categories with safe deletion (reassignment required if linked to existing transactions or budgets).
- **Reports & Analytics**:
  - Monthly, Yearly, Category, Location-wise, Payment Method, and Savings reports.
  - Export to **CSV**, **PDF**, or **Print Report**.
- **Light & Dark Mode + In-App Notifications**:
  - Persistent theme switching and real-time notification center for transactions, budget alerts, and completed savings goals.

---

## Project Structure

```text
MyKhata/
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── server/                  # Node.js + Express + Mongoose backend
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── utils/
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested on Node v24)
- **MongoDB** 6.0+ / 8.0+ running locally or a MongoDB Atlas connection string

---

## Installation & Setup

### 1. Configure Environment Variables

**Backend (`server/.env`)**:
Copy `server/.env.example` to `server/.env` and update values:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/mykhata
JWT_SECRET=replace_with_a_long_random_secret_key_at_least_32_chars
JWT_EXPIRES_IN=30d
CLIENT_URL=http://localhost:5173
TZ=Asia/Kolkata
```

**Frontend (`client/.env`)**:
Copy `client/.env.example` to `client/.env`:
```env
VITE_API_URL=/api
```
*(In development, Vite proxies `/api` to `http://localhost:5000`. If deploying frontend and backend on separate domains, set `VITE_API_URL=https://your-api-domain.com/api`.)*

### 2. Install Dependencies

```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### 3. Run in Development

Start MongoDB, then open two terminals:

**Terminal 1 — Backend API (`http://localhost:5000`)**:
```bash
cd server
npm run dev
```

**Terminal 2 — Frontend App (`http://localhost:5173`)**:
```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser and create your first account!

---

## Production Build & Deployment

1. Build the React frontend:
   ```bash
   cd client
   npm run build
   ```
   This generates optimized static files in `client/dist/`.

2. Configure production environment variables in `server/.env`:
   - Set `NODE_ENV=production`
   - Use a strong 64+ character `JWT_SECRET`
   - Point `MONGODB_URI` to your production MongoDB instance
   - Set `CLIENT_URL` to your production domain

3. Start the Express server (which also automatically serves `client/dist` in production):
   ```bash
   cd server
   npm start
   ```
   *(Consider using PM2 or systemd in production for process management.)*

---

## Deploying Frontend on Vercel & Installing Mobile PWA

1. **Deploy Backend (`server/`)** on Render / Railway / VPS with MongoDB Atlas (`MONGODB_URI`), `JWT_SECRET`, and `CLIENT_URL=https://your-app.vercel.app`.
2. **Deploy Frontend (`client/`) on Vercel**:
   - Set **Root Directory** to `client`.
   - Framework Preset: **Vite** (`npm run build`, output directory `dist`).
   - Add Environment Variable: `VITE_API_URL=https://your-backend-url.com/api`.
   - `client/vercel.json` is already configured for SPA routing and PWA manifest/service worker headers.
3. **Install PWA on Mobile**:
   - **Android (Chrome)**: Open your Vercel URL, tap **Install MyKhata App** (or Chrome menu → *Install app* / *Add to Home screen*).
   - **iOS (Safari)**: Tap Share → *Add to Home Screen*.
