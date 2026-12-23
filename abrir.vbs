' Abre o ProjectBrazil sem janela preta. O servidor fica escondido e se encerra 2 minutos depois de fechar o jogo.
Option Explicit
Dim sh, fso, pasta, codigo, aviso
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = pasta

Dim node
node = AcharNode()
If node = "" Then
  Avisar "Falta o Node.js neste computador." & vbCrLf & "Instale a vers" & ChrW(227) & "o LTS em nodejs.org e abra o jogo de novo."
  WScript.Quit 1
End If

' Espera o servidor terminar: se ele nao conseguir abrir, o motivo aparece na tela em vez de nada acontecer.
On Error Resume Next
codigo = sh.Run("""" & node & """ servidor.js --abrir", 0, True)
If Err.Number <> 0 Then
  aviso = Err.Description
  On Error GoTo 0
  Avisar "O jogo n" & ChrW(227) & "o abriu: " & aviso
  WScript.Quit 1
End If
On Error GoTo 0
If codigo = 3 Then
  Avisar "O Node.js deste computador " & ChrW(233) & " antigo demais para o jogo." & vbCrLf & "Instale a vers" & ChrW(227) & "o LTS em nodejs.org e abra de novo."
ElseIf codigo = 2 Then
  Avisar "As portas que o jogo usa est" & ChrW(227) & "o ocupadas por outro programa." & vbCrLf & "Reinicie o computador e tente de novo."
ElseIf codigo <> 0 Then
  Avisar "O jogo fechou com um erro." & vbCrLf & "Os detalhes est" & ChrW(227) & "o em registros\servidor.log, na pasta do jogo." & vbCrLf & "Os seus mundos continuam guardados na pasta salvos."
End If
WScript.Quit codigo

Sub Avisar(texto)
  ' JOGO_JANELA=nao: escreve em vez de abrir janela (testes).
  If sh.ExpandEnvironmentStrings("%JOGO_JANELA%") = "nao" Then
    On Error Resume Next
    WScript.StdOut.WriteLine texto
    On Error GoTo 0
  Else
    MsgBox texto, 48, "ProjectBrazil"
  End If
End Sub

Function AcharNode()
  Dim lugar, partes, p
  AcharNode = ""
  ' A versao pronta traz o Node na propria pasta: nao precisa instalar nada.
  lugar = fso.BuildPath(pasta, "node\node.exe")
  If fso.FileExists(lugar) Then
    AcharNode = lugar
    Exit Function
  End If
  partes = Split(sh.ExpandEnvironmentStrings("%PATH%") & ";" & sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs;" & sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\nodejs", ";")
  For Each p In partes
    p = Replace(Trim(p), """", "")
    If p <> "" Then
      lugar = fso.BuildPath(p, "node.exe")
      If fso.FileExists(lugar) Then
        AcharNode = lugar
        Exit Function
      End If
    End If
  Next
End Function
