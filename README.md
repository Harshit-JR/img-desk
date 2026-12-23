# IMG Desk

Django runs on Windows. Docker Compose runs PostgreSQL 16 and Redis 7.

## First setup

Open PowerShell in the repository root with Python 3.12 and Docker Desktop running.
Run once on a fresh checkout. Skip the environment generation line if .env already exists.

```powershell
python -m venv backend\.venv
$python = ".\backend\.venv\Scripts\python.exe"
& $python -m pip install -r backend\requirements.txt
& $python -c "import secrets,pathlib; open('.env','x').write(pathlib.Path('.env.example').read_text().replace('replace-key',secrets.token_hex(48)).replace('replace-password',secrets.token_hex(24)))"
```

Select backend\.venv\Scripts\python.exe as the VS Code Python interpreter.

## Start and verify

```powershell
docker compose config --quiet
docker compose up -d --wait
docker compose exec -T redis redis-cli ping
.\backend\.venv\Scripts\python.exe -m pip check
.\backend\.venv\Scripts\python.exe backend\manage.py check
.\backend\.venv\Scripts\python.exe backend\manage.py shell -c "from django.db import connection; connection.ensure_connection(); print(connection.vendor)"
```

Expect PONG, clean checks and postgresql. Use docker compose stop to pause services.
The named volume keeps database files across container recreation.

## Run the backend

From the root after first setup, run the full local stack with Docker Desktop.
Stop any previous server on port 8000 first. Compose runs migrations before the API starts.

```powershell
docker compose -f docker-compose.yml -f compose.backend.yml up --build
```

For local Python development keep PostgreSQL and Redis running and use the following commands.
The ASGI server supports REST, WebSockets and MCP together. Run the worker and scheduler
in separate terminals from backend for background work, or use the Compose stack.

```powershell
.\backend\.venv\Scripts\Activate.ps1
Set-Location backend
python manage.py migrate
python manage.py test --settings=config.test_settings
python -m uvicorn config.asgi:application --reload
# separate terminals, same environment
python -m celery -A config.celery:app worker --pool=solo
python -m celery -A config.celery:app beat --schedule "$env:TEMP\img-desk-beat"
```

See the [backend walkthrough](docs/backend.md) for endpoints, demo accounts and verification.
