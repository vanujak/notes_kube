# Notes App (Vue + Node.js + MongoDB)

A simple, authentication-free Notes CRUD web application designed for practicing **Docker** and **Kubernetes** deployments.

## Folder Structure

```text
notes/
├── backend/                  # Node.js + Express + Mongoose REST API
│   ├── src/
│   │   ├── models/Note.js    # Note schema (title, description, timestamps)
│   │   ├── routes/notes.js   # CRUD endpoints (/api/notes)
│   │   └── server.js         # Express server, /health, /ready, graceful shutdown
│   ├── .env.example
│   ├── .dockerignore
│   ├── Dockerfile
│   └── package.json
├── frontend/                 # Vue 3 + Vite SPA served by Nginx
│   ├── src/
│   │   ├── api/notes.js      # Fetch client for /api/notes and /api/info
│   │   ├── App.vue           # Create, view, edit, delete notes + Pod status badge
│   │   ├── main.js
│   │   └── style.css
│   ├── index.html
│   ├── nginx.conf.template   # Serves SPA & proxies /api/ -> ${BACKEND_URL}
│   ├── vite.config.js
│   ├── .dockerignore
│   ├── Dockerfile
│   └── package.json
└── README.md
```

## Architecture

```text
Browser ──► Frontend Pod (Nginx :80)
               ├── Static Vue SPA (/)
               └── Reverse proxy (/api/*) ──► Backend Service (:3000)
                                                 └── Backend Pod (Node.js :3000)
                                                        └── MongoDB Service (:27017)
```

Because Nginx reverse-proxies `/api/` to the backend Kubernetes Service, you only need to expose the **frontend** Service (via `NodePort`, `LoadBalancer`, `Ingress`, or `kubectl port-forward`). The backend and MongoDB can stay internal (`ClusterIP`).

## Configuration Reference (for your Kubernetes Manifests)

### Backend (`backend/Dockerfile`)
- **Container Port:** `3000`
- **Environment Variables:**
  - `PORT` — HTTP port (default: `3000`)
  - `MONGO_URI` — Full MongoDB connection string (e.g. `mongodb://mongodb:27017/notesdb`). Takes precedence if set.
  - Or split variables (useful with `ConfigMap` + `Secret`):
    - `MONGO_HOST` (default: `localhost`)
    - `MONGO_PORT` (default: `27017`)
    - `MONGO_DB` (default: `notesdb`)
    - `MONGO_USER` (optional)
    - `MONGO_PASSWORD` (optional)
    - `MONGO_AUTH_SOURCE` (default: `admin`)
  - `POD_NAME` — Optional (defaults to container hostname, which in Kubernetes is the Pod name). Shown in the UI header so you can observe load balancing across replicas.
- **Health Probes:**
  - **Liveness Probe:** `GET /health` → `200 OK`
  - **Readiness Probe:** `GET /ready` → `200 OK` when connected to MongoDB, `503 Service Unavailable` otherwise
- **API Endpoints:**
  - `GET /api/info` — Backend pod name and DB connection status
  - `GET /api/notes` — List all notes
  - `GET /api/notes/:id` — Get a single note
  - `POST /api/notes` — Create a note (`{ "title": "...", "description": "..." }`)
  - `PUT /api/notes/:id` — Update a note (`{ "title": "...", "description": "..." }`)
  - `DELETE /api/notes/:id` — Delete a note

### Frontend (`frontend/Dockerfile`)
- **Container Port:** `80`
- **Environment Variables:**
  - `BACKEND_URL` — URL of the backend Kubernetes Service, **without a trailing slash** (default: `http://backend:3000`). Substituted into Nginx config automatically at container startup.
- **Health Probe:**
  - **Liveness / Readiness Probe:** `GET /healthz` → `200 OK`

## Building the Docker Images

```bash
# Build backend image
docker build -t notes-backend:1.0 ./backend

# Build frontend image
docker build -t notes-frontend:1.0 ./frontend
```

## Running Locally (Without Docker)

1. Start a local MongoDB instance on `localhost:27017`.
2. Start the backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
3. In a second terminal, start the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open http://localhost:5173 in your browser.
