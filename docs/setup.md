# Development notes

config/settings.py reads the root .env through django-environ. Existing process
variables take precedence. Compose uses the same file to fill in the database
settings. Only .env.example belongs in Git. PostgreSQL initializes its credentials
on the first start with an empty volume. Changing .env later does not rotate them.

Windows connects to PostgreSQL and Redis through 127.0.0.1 on ports 5432 and 6379.
The Compose overlay uses db:5432 and redis:6379 inside the network.
The accounts initial migration includes the custom user. See the README for the
migration, test and run commands and [backend guide](backend.md) for the demo.
