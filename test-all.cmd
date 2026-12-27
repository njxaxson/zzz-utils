@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

rem Regenerates calibration, runs all four suites, then certifies.
rem Stops at the first non-zero exit code. Suites run only if calibration regenerates.
rem A zero exit from the KNOWN_RED suites means "no NEW failures", not "nothing red" - see CLAUDE.md.

for %%F in ("" "--preview") do (
    node generate-calibration.mjs --check %%~F
    if errorlevel 1 (
        echo.
        echo FAILED: generate-calibration.mjs %%~F
        exit /b 1
    )
)

for %%S in (test-mechanics test-rankings test-recommendations test-bucketing) do (
    echo.
    echo ==== node %%S.mjs ====
    node %%S.mjs
    if errorlevel 1 (
        echo.
        echo FAILED: %%S.mjs exited with code !errorlevel!.
        exit /b 1
    )
)
echo.
echo ==== node calibration-check.mjs ====
node calibration-check.mjs
if errorlevel 1 (
    echo.
    echo FAILED: calibration-check.mjs exited with code %errorlevel%.
    exit /b 1
)

echo.
echo No suite exited non-zero and calibration was regenerated and certified.
echo Check KNOWN_RED in the suites before calling this clean.
exit /b 0
