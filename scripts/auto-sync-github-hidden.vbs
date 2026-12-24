' Hidden launcher for auto-sync-github.ps1
' wscript.exe is a GUI-subsystem host, so no console window is ever created.
' The PowerShell process is started with window style 0 (hidden).
Dim sh, shell, ps1, cmd, rc
Set shell = CreateObject("WScript.Shell")
ps1 = "C:\Users\10268\WorkBuddy\2026-11-20-18-42-32\cpp-quest\scripts\auto-sync-github.ps1"
cmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & ps1 & """"
rc = shell.Run(cmd, 0, True)
WScript.Quit rc