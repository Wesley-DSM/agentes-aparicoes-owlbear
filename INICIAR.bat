@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  echo A&A Fichas sera aberto em http://localhost:8000
  start "" http://localhost:8000
  py -m http.server 8000
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  echo A&A Fichas sera aberto em http://localhost:8000
  start "" http://localhost:8000
  python -m http.server 8000
  goto :eof
)
echo Python nao foi encontrado.
echo Instale o Python ou use a extensao Live Server do Visual Studio Code.
pause
