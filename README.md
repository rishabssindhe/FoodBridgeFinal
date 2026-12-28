# FoodSetu

A platform that bridges food donors and NGOs to reduce food wastage, with live rider tracking.

## Run locally

Requirements: Node.js 18+, PostgreSQL running locally.

### 1. Server (port 5000)
```bash
cd server
npm install
```
Create `server/.env`:
```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/foodsetu"
JWT_SECRET="any-long-random-string"
PORT=5000
```
Then:
```bash
npx prisma generate
npx prisma migrate deploy
node scripts/createAdmin.js   # optional: creates an admin login
npm run dev
```

### 2. Client (port 3000)
```bash
cd client
npm install --legacy-peer-deps
npm start
```
Open http://localhost:3000
