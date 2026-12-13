# IMG Desk

IIT Roorkee IMG issue tracker. Step 8 prepares the development environment.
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

Defer makemigrations and migrate until accounts.User, AUTH_USER_MODEL and the
Iteration 1 schema agree. See [development notes](docs/setup.md).
