# ERP Purchase Module

React + FastAPI + PostgreSQL implementation of the purchase module.

## Run Locally

1. Start PostgreSQL:

```bash
docker compose up -d postgres
```

2. Configure `backend/.env` from `backend/.env.example`.
3. Install and run the backend:

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn server:app --host 0.0.0.0 --port 8000 --reload
```

4. Install and run the React app:

```bash
cd frontend
npm install --legacy-peer-deps
npm start
```

The React app loads ERP data from `/api/erp` and persists all module changes to PostgreSQL.
