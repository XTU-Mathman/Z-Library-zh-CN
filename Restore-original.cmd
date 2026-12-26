@echo off
setlocal
chcp 65001 >nul
node "%~dp0patch.cjs" restore
set "rc=%errorlevel%"
pause
exit /b %rc%
