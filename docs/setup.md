# Development notes

config/settings.py reads the root .env through django-environ. Existing process
variables take precedence. Compose uses the same file to fill in the database
settings. Only .env.example belongs in Git. PostgreSQL initializes its credentials
on the first start with an empty volume. Changing .env later does not rotate them.

Windows connects through 127.0.0.1 on ports 5432 and 6379. A future Django container
on the Compose network should use db:5432 and redis:6379 instead. Inside a container,
127.0.0.1 refers to that container. Redis is reserved for later background jobs
and live updates.

Django checks validate project configuration. Opening a connection separately
checks PostgreSQL credentials without creating tables. The first migration must
include the custom user so other apps can reference it from the start.
