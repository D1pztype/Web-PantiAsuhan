@echo off
title Server PHP - Portal SIM Panti Asuhan Maranatha
cd /d "%~dp0"
echo ============================================================
echo Menjalankan PHP Server di http://127.0.0.1:8000
echo Buka alamat http://127.0.0.1:8000 pada browser Anda.
echo Tekan Ctrl+C untuk menghentikan server.
echo ============================================================
start "" "http://127.0.0.1:8000"
"C:\xampp\php\php.exe" -S 127.0.0.1:8000
pause
