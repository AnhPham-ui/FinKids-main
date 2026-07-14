@echo off
title Khoi dong Smart Kid VN
chcp 65001 > nul
echo ==================================================
echo       KHỞI ĐỘNG HỆ THỐNG SMART KID VN
echo ==================================================
echo.
echo [1] Đang kiểm tra môi trường Node.js...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [LỖI] Node.js chưa được cài đặt trên máy tính của bạn!
    echo Vui lòng tải và cài đặt Node.js từ: https://nodejs.org/
    echo Sau khi cài đặt xong, hãy mở lại file này.
    pause
    exit /b
)

echo [2] Kiểm tra và tự động cài đặt thư viện (npm install)...
if not exist node_modules (
    echo Thư mục node_modules chưa tồn tại. Đang tự động tải các gói thư viện...
    call npm install
) else (
    echo Các thư viện đã được cài đặt đầy đủ.
)

echo.
echo [3] Đang khởi động Server và tự động tạo Cơ sở dữ liệu MySQL...
echo --------------------------------------------------
echo Ứng dụng sẽ tự động mở tại địa chỉ: http://localhost:3000
echo.
echo LƯU Ý: Vui lòng KHÔNG TẮT cửa sổ lệnh này trong khi sử dụng ứng dụng.
echo --------------------------------------------------
echo.

:: Open default web browser after 2 seconds delay
timeout /t 2 /nobreak > nul
start http://localhost:3000

:: Run the Express Node app
node server.js
pause
