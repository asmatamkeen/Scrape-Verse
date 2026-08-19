# Registers a daily Windows Task Scheduler job that runs the pipeline at 9am.
# Run this once, manually, from an elevated or regular PowerShell prompt.
# To remove it later: Unregister-ScheduledTask -TaskName "ChangelogRadarPipeline"
$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$scriptPath = Join-Path $projectRoot "scheduler\run-pipeline.ps1"

$action = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`""
$trigger = New-ScheduledTaskTrigger -Daily -At 9am

Register-ScheduledTask -TaskName "ChangelogRadarPipeline" `
  -Action $action -Trigger $trigger -Description "Daily changelog scrape + diff + dashboard rebuild" `
  -Force

Write-Host "Registered. It will run daily at 9am. Test it now with:"
Write-Host "  Start-ScheduledTask -TaskName ChangelogRadarPipeline"
