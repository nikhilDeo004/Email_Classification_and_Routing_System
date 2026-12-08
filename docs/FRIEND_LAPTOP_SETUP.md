# Share HopMail with a friend

Your friend already has VS Code. This guide explains two ways to use HopMail on their Windows laptop:

1. **Recommended — share one live app and database over your private Wi-Fi.** Your laptop runs HopMail; your friend opens it in a browser. You both see the same current data.
2. **Make an offline copy.** Copy the database and project to their laptop. This is a one-time snapshot, and the two copies do not sync.

Use the first method if you want both of you to access the same live database.

## Recommended: share one live HopMail instance

Your laptop is the host. It runs MySQL, Redis, the API, the Gmail worker, and the frontend. Your friend only needs a browser on the same trusted private Wi-Fi network; they do not need to install the project or run another worker.

The worker must run on only one laptop. This avoids two workers polling and routing the same inbox. The database and Redis ports are bound to the host computer only; your friend connects through HopMail’s frontend and API.

### 1. Keep the host laptop running

Connect both laptops to the same trusted private Wi-Fi network. The host laptop must stay on, connected to Wi-Fi, and awake while your friend uses HopMail. Do not use this development setup on public Wi-Fi or expose its ports to the Internet.

### 2. Find the host laptop’s private IP address

On your laptop, open PowerShell and run:

```powershell
ipconfig
```

Find the **IPv4 Address** for the Wi-Fi adapter, for example `192.168.1.25`. In the commands below, replace `192.168.1.25` with your laptop’s actual address.

### 3. Update the host’s local settings

In `backend\.env`, set these values to your host IP:

```dotenv
FRONTEND_URL=http://192.168.1.25:5173
BACKEND_URL=http://192.168.1.25:8000
```

In `frontend\.env.local`, set:

```dotenv
VITE_API_URL=http://192.168.1.25:8000/api/v1
```

Keep your existing Google OAuth credentials and `FERNET_KEY` on the host. Do not copy `.env` to the friend’s laptop for this method. The currently connected Gmail token stays in the host database and is used by the one host worker.

### 4. Restart Docker with local-only database ports

The project’s Compose file binds MySQL and Redis to the host laptop only. From the project folder, run:

```powershell
docker compose up -d
docker compose ps
```

MySQL should become healthy. Do not open or forward ports `3307` or `6379` to the Wi-Fi network.

### 5. Start the host API, one worker, and frontend

Start these three processes in separate PowerShell terminals on your laptop. If they were already running when you edited the settings, stop them with **Ctrl+C** first.

**Terminal 1 — API**

```powershell
cd .\backend
.\venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Terminal 2 — Gmail worker (run only once, on the host)**

```powershell
cd .\backend
.\venv\Scripts\Activate.ps1
python -m app.worker.main
```

**Terminal 3 — frontend**

```powershell
cd .\frontend
npm run dev -- --host 0.0.0.0
```

If Windows Firewall asks, allow Node.js and Python on **Private networks only**. Do not allow them on Public networks. If they remain unreachable, ask your network administrator to allow TCP ports `5173` and `8000` between devices on the private network. Do not configure router port forwarding.

### 6. Open HopMail from your friend’s laptop

On your friend’s laptop, open a browser and visit:

```text
http://192.168.1.25:5173
```

Use the host’s IP address instead of the example. Sign in with an existing HopMail account. Both of you now use the same API and database, so changes appear for both users after refreshing.

The current Gmail connection remains on your host. If you need to connect or reconnect Gmail from your friend’s browser, Google OAuth must also be configured for the host IP: add `http://192.168.1.25:5173` as an authorized JavaScript origin, set `GOOGLE_REDIRECT_URI` to `http://192.168.1.25:8000/api/v1/oauth/google/callback`, and add that exact redirect URI in the Google Cloud OAuth client. Add the Google account as a test user if the consent screen is still in testing mode. Restart the API after changing `.env`.

If the host IP changes, update `FRONTEND_URL`, `BACKEND_URL`, `VITE_API_URL`, and (when used) `GOOGLE_REDIRECT_URI`, then restart the API and frontend. A DHCP reservation on your home router can keep the host IP stable.

If your friend is on a different network, this local setup will not connect directly. Do not expose the development server to the Internet; use a properly secured hosted setup or VPN instead.

## Offline copy: install a separate project snapshot

Use this method only if your friend needs their own independent copy. It does **not** share a live database with your laptop. Your friend already has VS Code, so the guide starts with the other tools they need.

## Important: what “same database” means

The database backup is a **copy made at one point in time**. It gives your friend the users, settings, client records, and email records that exist when you export it. After that, the two laptops have separate databases. Changes on one laptop do not appear on the other.

The database contains real email information and encrypted Gmail credentials. The backend `.env` file contains the key needed to decrypt those credentials, as well as OAuth and SMTP secrets. A full copy lets the other laptop use the connected Gmail and SMTP accounts. Only do this if your friend is authorized to access them. Transfer the SQL backup and `.env` through a private, encrypted method. Never put them in a public Git repository, public file share, or chat.

## Part 1 — Prepare the source laptop

Do these steps on the laptop where HopMail is already working.

### 1. Stop the running app processes

In the API and worker terminals, press **Ctrl+C**. This pauses polling while you make the database copy. Leave Docker Desktop running.

### 2. Export the current database

Open PowerShell in the HopMail project folder. Export the database to a temporary SQL file:

```powershell
cmd /c "docker compose exec -T mysql mysqldump -u router -prouterpass --single-transaction --routines --triggers emailrouter > hopmail-transfer.sql"
```

The `router`, `routerpass`, and `emailrouter` values are the local development defaults from this project’s `docker-compose.yml`. If you changed them, use the matching values from your Docker configuration.

Check that `hopmail-transfer.sql` exists and is not empty:

```powershell
Get-Item .\hopmail-transfer.sql | Select-Object Name, Length
```

Do not open or edit the SQL file. It contains the database contents.

### 3. Collect the project files and private files

Copy the project folder to a password-protected archive or an encrypted USB drive. Include `backend`, `frontend`, `docs`, `docker-compose.yml`, and `README.md`. Add the `Videos` folder (about 250 MB) if your friend should see the tutorial and tour videos; without it the video pages show an error but everything else works. Do not copy `backend\venv`, `frontend\node_modules`, `frontend\dist`, `.git`, `__pycache__`, `.pytest_cache` or `.ruff_cache`; the setup below recreates what is needed.

Leave `backend\.env` and `hopmail-transfer.sql` out of a normal project archive. Transfer these two files **privately and securely**:

- `hopmail-transfer.sql`
- `backend\.env`

The exact original `.env` is needed to use the copied encrypted Gmail tokens. Do not replace its `FERNET_KEY` with a newly generated one. Do not paste the file contents into a message.

Send any login passwords your friend needs through a separate secure method. The database stores password hashes, so passwords cannot be recovered from the SQL backup.

### 4. Finish the transfer

Move the project archive, SQL backup, and `.env` to your friend using the encrypted method. After your friend verifies that setup works, securely remove temporary copies of the SQL backup and `.env` from shared or removable locations.

## Part 2 — Prepare the friend’s laptop

### 1. Install the required tools

VS Code is already installed. Install these tools from their official pages:

- [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/)
- [Python for Windows](https://www.python.org/downloads/windows/) — use Python 3.12 to match the current development setup
- [Node.js](https://nodejs.org/en/download/) — choose the current LTS release
- [Ollama for Windows](https://ollama.com/download/windows) — HopMail’s current default LLM provider is Ollama

Restart Windows if an installer asks. Start Docker Desktop and wait until its engine says it is running. If Docker asks to enable or install WSL, follow its setup prompt and restart as requested.

### 2. Put the project in a folder

Extract the project archive somewhere easy to find, for example:

```text
D:\HopMail
```

Copy the transferred `backend\.env` into the extracted project’s `backend` folder. Copy `hopmail-transfer.sql` into the project root, beside `docker-compose.yml`.

Open the extracted project folder in VS Code using **File → Open Folder**. Open a PowerShell terminal in VS Code; it should start at the project root.

### 3. Start the local database services

From the project root:

```powershell
docker compose up -d
docker compose ps
```

Wait until MySQL is healthy before continuing.

### 4. Restore the database copy

From the project root, import the SQL backup into the new MySQL container:

```powershell
cmd /c "docker compose exec -T mysql mysql -u router -prouterpass emailrouter < hopmail-transfer.sql"
```

If you changed the local database name or credentials in `docker-compose.yml`, use those same values in this command.

After the import succeeds, delete the temporary SQL file from the project root:

```powershell
Remove-Item -LiteralPath .\hopmail-transfer.sql
```

This removes the transfer copy only; the restored database remains in Docker’s MySQL volume.

### 5. Install the backend

From the project root, run:

```powershell
cd .\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m alembic upgrade head
```

The database is now restored and brought up to the project’s current schema.

### 6. Configure the frontend

In `frontend\.env.local`, add this line:

```dotenv
VITE_API_URL=http://localhost:8000/api/v1
```

Install frontend packages:

```powershell
cd ..\frontend
npm ci
```

### 7. Prepare Ollama

Start Ollama, then download the model used by the copied project settings:

```powershell
ollama pull llama3.1:8b
```

The first download can take time and needs free disk space. If the copied Admin settings use a different model, download that model instead.

## Part 3 — Start HopMail

Run each command group in a separate VS Code terminal. Open each terminal at the project root.

### Terminal 1 — API

```powershell
cd .\backend
.\venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --port 8000
```

### Terminal 2 — Gmail worker

```powershell
cd .\backend
.\venv\Scripts\Activate.ps1
python -m app.worker.main
```

### Terminal 3 — Frontend

```powershell
cd .\frontend
npm run dev
```

Open these pages in a browser:

- HopMail: [http://localhost:5173](http://localhost:5173)
- API documentation: [http://localhost:8000/docs](http://localhost:8000/docs)
- API health: [http://localhost:8000/health](http://localhost:8000/health)

Sign in with an existing HopMail account and its password. The copied database includes the account records, but not the original plain-text passwords.

## Part 4 — Check the real Gmail workflow

1. In the web app, sign in as the Client Head for the client whose inbox is connected.
2. Open **Settings** and confirm Gmail shows as connected.
3. Confirm the connected Google account is the client’s configured **General mail** inbox.
4. Send a new, ordinary test message to that inbox. For the first check, make it easy to classify and send it to the Inbox rather than Spam.
5. Watch the worker terminal for a completed Gmail polling cycle. If it reports a client failure, read the error and fix the connection before retrying.
6. Refresh the client dashboard or mail page. Confirm the message appears and its department, sentiment, and importance are reasonable.
7. If it is assigned to a department, confirm it was forwarded to that department’s configured address. Sign in as that Department Head to confirm the department view is scoped correctly.
8. Let the worker complete another polling cycle. Confirm the same email is not added or forwarded a second time.

The local database is independent after the initial copy. Emails received on the friend’s laptop will update only that laptop’s database.

## If your friend must reconnect a Google account

The copied Gmail connection can be used only with the transferred `.env` secrets and the copied encrypted database token. If the connection was revoked, or your friend needs to connect a different Google account:

1. Add that Google account as a test user on the Google Cloud OAuth consent screen while the app is in testing mode.
2. Confirm the Google Cloud OAuth client has this JavaScript origin:

   ```text
   http://localhost:5173
   ```

3. Confirm it has this redirect URI:

   ```text
   http://localhost:8000/api/v1/oauth/google/callback
   ```

4. In HopMail, set the client’s General mail to the same Google account, then use **Settings → Connect Gmail**.

Google may show an unverified-app notice while the OAuth app is in testing mode. Only continue if the account is an approved test user and the user trusts the app.

## Troubleshooting

- **Docker commands fail:** start Docker Desktop and wait for the engine to be ready. If Docker reports a WSL setup issue, complete Docker’s WSL setup and restart the computer.
- **MySQL is not healthy:** run `docker compose ps`, wait a little, and check Docker Desktop’s container logs.
- **API says database connection failed:** confirm MySQL is healthy and `backend\.env` still points to `127.0.0.1:3307/emailrouter`.
- **API says FERNET key is invalid or credentials cannot decrypt:** restore the exact original `backend\.env`; the copied OAuth tokens require the matching `FERNET_KEY`.
- **Gmail OAuth says `access_denied`:** confirm the Google account is listed as a test user and the OAuth origin and redirect URI match exactly.
- **Worker reports no clients checked:** confirm the client is Active, Gmail is connected, and the account matches General mail.
- **HopMail email alerts are only in the backend log:** SMTP is not configured or is failing. Gmail OAuth forwarding and SMTP alert delivery are separate settings.
- **The friend sees stale or different data later:** the SQL file was a snapshot. The two local databases do not sync with each other.
