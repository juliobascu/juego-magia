# JuegoMagia — Isekai: Grimorio Combinatorio

Prototipo web de juego de texto/gestión con descubrimiento de magia combinatoria.

## Estructura

```
JuegoMagia/
├── backend/          # API REST (Flask)
│   ├── app.py
│   ├── game_logic.py
│   └── requirements.txt
└── frontend/         # SPA (Angular)
    └── (pendiente de scaffold)
```

## Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate   # Windows
pip install -r requirements.txt
python app.py
```

API en `http://localhost:5000`

## Frontend

```bash
cd frontend
npm install
npm start
```

Abre **http://localhost:4200** (no uses :5000 para la UI).

Componentes: `BiomeSelector`, `MeditationAction`, `Grimoire`.

## Arrancar todo

1. Terminal 1 — backend: `cd backend && python app.py`
2. Terminal 2 — frontend: `cd frontend && npm start`
3. Navegador: **http://localhost:4200**
