# Runs the full scrape -> diff -> dashboard pipeline. Intended to be invoked
# by a scheduled task (see register-task.ps1) or run manually.
$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

$logDir = Join-Path $projectRoot "data\tmp"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
$logFile = Join-Path $logDir "pipeline-run.log"

$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
"[$timestamp] Starting pipeline run" | Out-File -FilePath $logFile -Append -Encoding utf8

node scripts\run-pipeline.mjs *>> $logFile

$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
"[$timestamp] Pipeline run finished with exit code $LASTEXITCODE" | Out-File -FilePath $logFile -Append -Encoding utf8
