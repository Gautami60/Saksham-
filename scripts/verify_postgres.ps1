# SAKSHAM — Repeatable Live PostgreSQL Verification Gate
# Usage:
#   1. Ensure Docker Desktop is running and `pip install -r backend/requirements.txt` is installed.
#   2. Copy .env.example to .env and populate DEMO_PASSWORD_* values.
#   3. Run from repo root:  pwsh -File scripts/verify_postgres.ps1
#      (or PowerShell 5.1: powershell -ExecutionPolicy Bypass -File scripts/verify_postgres.ps1)

$ErrorActionPreference = "Stop"

$DbUser = if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "saksham_app" }
$DbName = if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "saksham" }
$DbPass = if ($env:POSTGRES_PASSWORD) { $env:POSTGRES_PASSWORD } else { "change_me_local_only" }
$PgUrl  = if ($env:TEST_DATABASE_URL) { $env:TEST_DATABASE_URL } else { "postgresql+psycopg://${DbUser}:${DbPass}@127.0.0.1:5432/${DbName}" }

$env:DATABASE_URL = $PgUrl
$env:MIGRATION_DATABASE_URL = if ($env:MIGRATION_DATABASE_URL) { $env:MIGRATION_DATABASE_URL } else { $PgUrl }
$env:TEST_DATABASE_URL = $PgUrl

Write-Host "[1/7] Checking psycopg driver..."
python -c "import psycopg; print('psycopg', psycopg.__version__)"
if ($LASTEXITCODE -ne 0) { throw "psycopg missing. Run: pip install -r backend/requirements.txt" }

Write-Host "[2/7] Starting PostgreSQL via docker compose..."
docker compose up -d postgres
if ($LASTEXITCODE -ne 0) { throw "docker compose failed. Ensure Docker Desktop is running." }

$ready = $false
for ($i = 0; $i -lt 20; $i++) {
    docker exec saksham-postgres pg_isready -U $DbUser -d $DbName | Out-Null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 2
}
if (-not $ready) { throw "PostgreSQL did not become ready within 40 seconds." }

Write-Host "[3/7] Running Alembic migrations (0001 -> 0003)..."
Push-Location backend
try {
    alembic upgrade head
    if ($LASTEXITCODE -ne 0) { throw "alembic upgrade head failed." }
    alembic current
} finally {
    Pop-Location
}

Write-Host "[4/7] Verifying production seed refusal guardrail & running idempotent seed twice..."
$prevEnv = $env:ENV; $prevSeed = $env:ALLOW_DEMO_SEED
$env:ENV = "production"; $env:ALLOW_DEMO_SEED = "false"
$prevEap = $ErrorActionPreference; $ErrorActionPreference = "Continue"; $seedOut = & python backend/db/seed.py 2>&1 | Out-String; $ErrorActionPreference = $prevEap; if ($seedOut -match "DATABASE_URL is not configured") { throw "FAIL: missing DATABASE_URL`n$seedOut" }
if ($LASTEXITCODE -eq 0) { throw "FAIL: seed.py must refuse to run when ENV=production and ALLOW_DEMO_SEED=false." }
Write-Host "  PASS: seed.py refused in production mode."
$env:ENV = if ($prevEnv) { $prevEnv } else { "development" }
$env:ALLOW_DEMO_SEED = "true"
python backend/db/seed.py
if ($LASTEXITCODE -ne 0) { throw "First seed.py run failed." }
python backend/db/seed.py
if ($LASTEXITCODE -ne 0) { throw "Second idempotent seed.py run failed." }
if ($prevSeed) { $env:ALLOW_DEMO_SEED = $prevSeed }

Write-Host "[5/7] Running all 5 backend suites against isolated live PostgreSQL DB..."
$TestDb = "saksham_test"
$TestPgUrl = "postgresql+psycopg://${DbUser}:${DbPass}@127.0.0.1:5432/${TestDb}"
$suites = @(
    "backend/tests/test_gateway.py",
    "backend/tests/test_intelligence_pipeline.py",
    "backend/tests/test_closed_loop.py",
    "backend/tests/test_offline_idempotency.py",
    "backend/tests/test_security_hardening.py"
)
$prevTestUrl = $env:TEST_DATABASE_URL
try {
    foreach ($suite in $suites) {
        docker exec saksham-postgres psql -U $DbUser -d postgres -c "DROP DATABASE IF EXISTS $TestDb;" | Out-Null
        docker exec saksham-postgres psql -U $DbUser -d postgres -c "CREATE DATABASE $TestDb;" | Out-Null
        docker exec saksham-postgres psql -U $DbUser -d $TestDb -c "CREATE SCHEMA IF NOT EXISTS identity;" | Out-Null
        $env:TEST_DATABASE_URL = $TestPgUrl
        Write-Host "  -> $suite"
        python $suite
        if ($LASTEXITCODE -ne 0) { throw "Test suite failed: $suite" }
    }
} finally {
    $env:TEST_DATABASE_URL = $prevTestUrl
    docker exec saksham-postgres psql -U $DbUser -d postgres -c "DROP DATABASE IF EXISTS $TestDb;" | Out-Null
}

Write-Host "[6/7] Verifying pg_dump -> temp DB -> pg_restore + row counts..."
$DumpFile = "/tmp/saksham_verify.dump"
$TempDb = "saksham_restore_check"
docker exec saksham-postgres pg_dump -Fc -U $DbUser -d $DbName -f $DumpFile
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed." }
docker exec saksham-postgres psql -U $DbUser -d postgres -c "DROP DATABASE IF EXISTS $TempDb;"
docker exec saksham-postgres psql -U $DbUser -d postgres -c "CREATE DATABASE $TempDb;"
docker exec saksham-postgres pg_restore -U $DbUser -d $TempDb $DumpFile
if ($LASTEXITCODE -ne 0) { throw "pg_restore failed." }
docker exec saksham-postgres psql -U $DbUser -d $TempDb -c "SELECT 1;"
docker exec saksham-postgres psql -U $DbUser -d $TempDb -c "SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema IN ('identity', 'public') ORDER BY 1, 2;"
docker exec saksham-postgres psql -U $DbUser -d $TempDb -c "SELECT 'users' AS tbl, COUNT(*) FROM identity.users UNION ALL SELECT 'personnel', COUNT(*) FROM public.personnel UNION ALL SELECT 'review_cases', COUNT(*) FROM public.review_cases UNION ALL SELECT 'audit_events', COUNT(*) FROM public.audit_events;"
docker exec saksham-postgres psql -U $DbUser -d postgres -c "DROP DATABASE IF EXISTS $TempDb;"
docker exec saksham-postgres rm -f $DumpFile

Write-Host "[7/7] Probing /api/v1/health and /api/v1/health/ready..."
$job = Start-Process -FilePath "python" -ArgumentList "-m","uvicorn","backend.main:app","--host","127.0.0.1","--port","8001" -PassThru -WindowStyle Hidden
try {
    Start-Sleep -Seconds 3
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:8001/api/v1/health" -Method GET
    if ($health.PSObject.Properties.Name -contains "env") { throw "FAIL: /api/v1/health leaked env field." }
    if ($health.status -ne "healthy") { throw "FAIL: /api/v1/health status != healthy." }
    $readyResp = Invoke-RestMethod -Uri "http://127.0.0.1:8001/api/v1/health/ready" -Method GET
    if ($readyResp.status -ne "ready") { throw "FAIL: /api/v1/health/ready status != ready." }
    Write-Host "  PASS: health & readiness probes OK."
} finally {
    if ($job -and -not $job.HasExited) { Stop-Process -Id $job.Id -Force }
}

Write-Host "POSTGRESQL_VERIFICATION_GATE_PASSED"
