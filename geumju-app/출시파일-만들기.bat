@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo.
echo  [오늘도 맑음] Play 스토어에 올릴 파일을 만듭니다.
echo.
if not defined JAVA_HOME set "JAVA_HOME=%ProgramFiles%\Android\Android Studio\jbr"
if not exist "%JAVA_HOME%\bin\keytool.exe" (
  echo  Android Studio를 먼저 설치해 주세요. https://developer.android.com/studio
  goto end
)
if not exist local.properties if not defined ANDROID_HOME (
  if not exist "%LOCALAPPDATA%\Android\Sdk" (
    echo  Android Studio를 한 번 열어 처음 설정을 마친 뒤 다시 실행해 주세요.
    goto end
  )
  set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
)
set "MALGEUM_KEY_FILE=%USERPROFILE%\malgeum-upload.jks"
echo  서명 키: %MALGEUM_KEY_FILE%
echo  비밀번호는 영문과 숫자로 여섯 글자 이상 쓰세요. 잊지 않게 따로 적어 두세요.
set /p "MALGEUM_KEY_PASSWORD=  비밀번호: "
if not exist "%MALGEUM_KEY_FILE%" (
  echo  키가 없어서 새로 만듭니다.
  "%JAVA_HOME%\bin\keytool.exe" -genkeypair -keystore "%MALGEUM_KEY_FILE%" -storetype PKCS12 -alias upload -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=ziego" -storepass:env MALGEUM_KEY_PASSWORD
  if errorlevel 1 goto failed
)
call gradlew.bat :app:bundleRelease --console=plain
if errorlevel 1 goto failed
copy /y "app\build\outputs\bundle\release\app-release.aab" "oneuldo-malgeum.aab" >nul
echo.
echo  다 됐습니다. 이 파일을 Play Console에 올리세요.
echo  %cd%\oneuldo-malgeum.aab
echo  서명 키 파일과 비밀번호는 잃어버리지 않게 다른 곳에도 보관하세요.
explorer /select,"%cd%\oneuldo-malgeum.aab"
goto end
:failed
echo.
echo  만들지 못했습니다. 위에 나온 글을 그대로 복사해 물어봐 주세요.
:end
echo.
pause
