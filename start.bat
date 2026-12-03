@echo off
cd /d "%~dp0"
title TikTok AI Video
echo ==================================================
echo        TIKTOK AI VIDEO - DANG KHOI DONG...
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 goto install_node
goto have_node

:install_node
echo [!] May tinh chua co Node.js - dang tu dong cai dat...
where winget >nul 2>nul
if errorlevel 1 goto manual_node
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
echo.
echo ==================================================
echo  Da cai xong Node.js.
echo  Hay DONG cua so nay, roi BAM DUP lai file start.bat
echo ==================================================
pause
exit /b

:manual_node
start "" "https://nodejs.org/en/download"
echo.
echo Trinh duyet vua mo trang tai Node.js.
echo Hay tai ban LTS, mo file vua tai, bam Next lien tuc den khi xong.
echo Cai xong thi BAM DUP lai file start.bat
pause
exit /b

:have_node
if exist "node_modules\next\package.json" goto run
echo Lan dau chay: dang tai cac thanh phan can thiet.
echo Mat khoang 1-3 phut, vui long cho...
echo.
call npm install --no-audit --no-fund
if errorlevel 1 goto install_fail

:run
echo.
echo ==================================================
echo  Dang mo trang web... Trinh duyet se tu mo sau vai giay.
echo  Neu khong tu mo, hay vao: http://localhost:3000
echo.
echo  KHONG DONG cua so den nay trong luc dang dung web.
echo  Dung xong thi chi can dong cua so nay lai.
echo ==================================================
echo.
start "" cmd /c "timeout /t 10 /nobreak >nul & start http://localhost:3000"
call npm run dev
pause
exit /b

:install_fail
echo.
echo [!] Cai dat bi loi. Hay kiem tra mang Internet roi bam dup lai start.bat
pause
exit /b
