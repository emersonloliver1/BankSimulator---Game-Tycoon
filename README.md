# BankSim - Bank Simulator Tycoon

A complete and immersive bank simulator tycoon game where you manage a bank, serve clients, approve loans, and build your financial empire.

## Tech Stack

- **Frontend**: Next.js 16, React 19, Tailwind CSS 4, Framer Motion, Zustand, shadcn/ui
- **Backend**: Python, FastAPI, SQLAlchemy, Alembic, PostgreSQL
- **Auth**: JWT (python-jose, passlib/bcrypt)
- **Infra**: Docker Compose (PostgreSQL + FastAPI + Next.js)

## Getting Started

```bash
# Clone and start all services
docker compose up -d --build

# Frontend: http://localhost:3000
# Backend:  http://localhost:8000
```

## Features

- Career & Sandbox game modes
- Multiple player roles (Teller, Credit Analyst, Manager, Director, Owner)
- Client queue simulation with patience system
- Credit analysis and loan approval engine
- Dynamic economy (Selic rate, inflation, economic scenarios)
- Weekly goals and performance scoring
- Procedural ambient music (Web Audio API)
- JWT authentication with user-session linking
- GPU-accelerated 2D interface with heavy animations

## License

MIT
