@echo off
setlocal
set "PYTHONPATH=%~dp0;%PYTHONPATH%"
python -m src.cli %*
exit /b %errorlevel%
