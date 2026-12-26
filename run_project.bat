@echo off
TITLE Federated Vision Transformer Skin Lesion Project Launcher
CLS

echo ===========================================================================
echo  Federated Vision Transformer for Skin Lesion Classification
echo ===========================================================================
echo.

IF EXIST ".\venv\Scripts\python.exe" (
    SET PYTHON_CMD=.\venv\Scripts\python.exe
    SET STREAMLIT_CMD=.\venv\Scripts\streamlit.exe
) ELSE (
    SET PYTHON_CMD=python
    SET STREAMLIT_CMD=streamlit
)

echo  Using Python Environment: %PYTHON_CMD%
echo.
echo  [1] Launch Streamlit Web Application (Default)
echo  [2] Validate Dataset (--mode test)
echo  [3] Split Dataset into 4 Virtual Hospitals (Non-IID Moderate)
echo  [4] Run Single-Client Local Training
echo  [5] Run Federated Simulation (MobileViT + FedProx + DP)
echo  [6] Run Full Research Experiments Benchmark (Exps 1-4)
echo  [7] Run Master Verification Test Suite (test_phase12.py)
echo  [8] Exit
echo.
set /p opt="Select an option (1-8): "

if "%opt%"=="1" goto launch_app
if "%opt%"=="2" goto validate
if "%opt%"=="3" goto split
if "%opt%"=="4" goto local_train
if "%opt%"=="5" goto run_fl
if "%opt%"=="6" goto run_exps
if "%opt%"=="7" goto run_tests
if "%opt%"=="8" exit

:launch_app
echo.
echo [*] Launching Streamlit Dashboard...
%STREAMLIT_CMD% run app/streamlit_app.py
goto end

:validate
echo.
echo [*] Running Dataset Validation...
%PYTHON_CMD% -u validate_dataset.py --mode test
pause
goto end

:split
echo.
echo [*] Splitting Dataset into 4 Virtual Hospitals...
%PYTHON_CMD% -u split_dataset.py --distribution moderate --mode test
pause
goto end

:local_train
echo.
echo [*] Running Local Single-Client Training...
%PYTHON_CMD% -u utils/trainer.py --mode test
pause
goto end

:run_fl
echo.
echo [*] Running Federated Simulation (FedProx + DP)...
%PYTHON_CMD% -u run_federated.py --mode test --strategy fedprox --proximal-mu 0.1
pause
goto end

:run_exps
echo.
echo [*] Executing Full Research Benchmark (4 Experiments)...
%PYTHON_CMD% -u experiments/run_all_experiments.py --mode test
pause
goto end

:run_tests
echo.
echo [*] Executing Master Verification Test Suite...
%PYTHON_CMD% -u test_phase12.py
pause
goto end

:end
