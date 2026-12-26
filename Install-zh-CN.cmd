@echo off
setlocal
chcp 65001 >nul
where node >nul 2>&1
if errorlevel 1 (
 echo Node.js is required. It was detected on the original computer.
 pause
 exit /b 1
)
node "%~dp0patch.cjs" install
set "rc=%errorlevel%"
pause
exit /b %rc%
