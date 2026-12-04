# Convenience local startup script for Windows (no Docker required)
# Uses PostgreSQL 18 binaries if present and starts FastAPI (:8000) + Next.js (:3000)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$PgBin = "C:\Program Files\PostgreSQL\18\bin"
$PgData = Join-Path $Root ".pgdata"
$PgPort = 5432

if (-not (Test-Path $PgBin)) {
    Write-Host "PostgreSQL 18 binaries not found at $PgBin. Ensure DATABASE_URL in backend\.env points to your PostgreSQL server." -ForegroundColor Yellow
} else {
    if (-not (Test-Path $PgData)) {
        Write-Host "Initializing local PostgreSQL data directory at $PgData..."
        & "$PgBin\initdb.exe" -D $PgData -U postgres --auth=trust --encoding=UTF8
        & "$PgBin\pg_ctl.exe" -D $PgData -l (Join-Path $PgData "pg.log") -o "-p $PgPort" start
        Start-Sleep -Seconds 2
        & "$PgBin\createdb.exe" -h 127.0.0.1 -p $PgPort -U postgres powercut_invoice
    } else {
        & "$PgBin\pg_ctl.exe" -D $PgData -l (Join-Path $PgData "pg.log") -o "-p $PgPort" start
    }
}

$env:DATABASE_URL = "postgresql+psycopg://postgres@127.0.0.1:$PgPort/powercut_invoice"
if (-not $env:JWT_SECRET_KEY) {
    $env:JWT_SECRET_KEY = "local-dev-powercut-invoice-change-before-deploy"
}

Push-Location (Join-Path $Root "backend")
& ".\.venv\Scripts\alembic.exe" upgrade head
& ".\.venv\Scripts\python.exe" -m app.db.seed
$BackendProc = Start-Process -FilePath ".\.venv\Scripts\uvicorn.exe" -ArgumentList "app.main:app --host 127.0.0.1 --port 8000" -PassThru
Pop-Location

Push-Location (Join-Path $Root "frontend")
$env:NEXT_PUBLIC_API_URL = "http://localhost:8000/api/v1"
$FrontendProc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c .\node_modules\.bin\next.cmd dev -p 3000" -PassThru
Pop-Location

Write-Host ""
Write-Host "PowerCut Invoice is running:" -ForegroundColor Green
Write-Host "  Frontend: http://localhost:3000"
Write-Host "  Backend:  http://localhost:8000/docs"
Write-Host "Press Enter to stop all servers..."
Read-Host | Out-Null

Stop-Process -Id $FrontendProc.Id -ErrorAction SilentlyContinue
Stop-Process -Id $BackendProc.Id -ErrorAction SilentlyContinue
if (Test-Path $PgData) {
    & "$PgBin\pg_ctl.exe" -D $PgData stop
}
