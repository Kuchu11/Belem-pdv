[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Inspecionar','CriarChave','Assinar','Verificar')]
    [string]$Acao,
    [string]$BuildTools = '36.0.0'
)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot
$pasta = Join-Path $env:USERPROFILE 'PDV-Belem-Assinatura'
$chave = Join-Path $pasta 'pdv-belem.p12'
$certificado = Join-Path $pasta 'pdv-belem.cer'
$nomeChave = 'pdv-belem'
$java = Join-Path $env:JAVA_HOME 'bin\java.exe'
$keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$ferramentas = Join-Path $sdk "build-tools\$BuildTools"
$assinador = Join-Path $ferramentas 'lib\apksigner.jar'
$align = Join-Path $ferramentas 'zipalign.exe'
$aapt = Join-Path $ferramentas 'aapt.exe'
$versao = (Get-Content -Raw (Join-Path $raiz 'package.json') | ConvertFrom-Json).version
if ($versao -notmatch '^\d+\.\d+\.\d+$') { throw 'Versao invalida.' }
$gradle = Get-Content -Raw (Join-Path $raiz 'android\app\build.gradle')
if ($gradle -notmatch '(?m)^\s*versionCode\s+(\d+)\s*$') { throw 'versionCode ausente.' }
$codigo = $Matches[1]
$entrada = Join-Path $raiz 'android\app\build\outputs\apk\release\app-release-unsigned.apk'
$saida = Join-Path $raiz 'distribuicao'
$nome = "PDV-Belem-$versao-$codigo.apk"
$final = Join-Path $saida $nome

function Confirmar-Comando([string]$etapa) {
    if ($LASTEXITCODE -ne 0) { throw "Falha em $etapa (codigo $LASTEXITCODE)." }
}

function Confirmar-Pacote([string]$arquivo) {
    $info = @(& $aapt dump badging $arquivo)
    Confirmar-Comando 'aapt'
    if (!$info[0].Contains("package: name='com.belem.pdv' versionCode='$codigo' versionName='$versao'") -or
        ($info -match '^application-debuggable')) {
        throw 'Pacote, versao ou modo de depuracao divergente.'
    }
    & $align -c -P 16 4 $arquivo
    Confirmar-Comando 'zipalign'
}

function Confirmar-Assinatura([string]$arquivo) {
    Confirmar-Pacote $arquivo
    $resultado = & $java -jar $assinador verify --verbose --print-certs $arquivo
    Confirmar-Comando 'apksigner verify'
    $esperado = (Get-FileHash -Algorithm SHA256 -LiteralPath $certificado).Hash
    $assinaturas = @($resultado -match '^Signer #\d+ certificate SHA-256 digest:')
    if ($assinaturas.Count -ne 1 -or $assinaturas[0] -notmatch "digest: $esperado$" -or
        !($resultado -match '^Verified using v2 scheme .*: true$')) {
        throw 'Certificado divergente ou assinatura v2 ausente.'
    }
    Write-Host "Assinatura verificada. Certificado SHA-256 $esperado"
    $resultado | Where-Object { $_ -match '^Verified using|^Number of signers' }
}

if ($Acao -eq 'Inspecionar') {
    Confirmar-Pacote $entrada
    Write-Host "Release intermediario com.belem.pdv $versao ($codigo) alinhado e sem depuracao."
    return
}

if ($Acao -ne 'Verificar' -and ([Console]::IsInputRedirected -or [Console]::IsOutputRedirected)) {
    throw 'Use um console local privado e interativo, sem redirecionamento.'
}
if ($Acao -eq 'CriarChave') {
    if (Test-Path -LiteralPath $certificado) { throw 'Certificado existente. Preserve a chave original.' }
    if (!(Test-Path -LiteralPath $pasta)) {
        New-Item -ItemType Directory -Path $pasta | Out-Null
    }
    if ((Get-Item -LiteralPath $pasta).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw 'Nao use uma pasta redirecionada para a chave.'
    }
    if (!(Test-Path -LiteralPath $chave)) {
        Write-Host 'Crie uma senha exclusiva no prompt oculto do keytool. Guarde-a no gerenciador de senhas.'
        & $keytool -genkeypair -keystore $chave -storetype PKCS12 -alias $nomeChave -keyalg RSA -keysize 3072 -sigalg SHA256withRSA -validity 12000 -dname 'CN=PDV Belem, O=PDV Belem, C=BR'
        Confirmar-Comando 'criacao da chave'
    }
    Write-Host 'Confirme a senha para exportar somente o certificado publico da chave existente.'
    & $keytool -exportcert -keystore $chave -storetype PKCS12 -alias $nomeChave -file $certificado
    Confirmar-Comando 'exportacao do certificado'
    Write-Host 'Guarde esta impressao digital separadamente:'
    (Get-FileHash -LiteralPath $certificado -Algorithm SHA256).Hash
    return
}

if (!(Test-Path -LiteralPath $certificado)) { throw 'Certificado publico ausente. Confira o backup.' }
if ($Acao -eq 'Assinar') {
    if (!(Test-Path -LiteralPath $chave)) { throw 'Restaure a chave original. Nao crie outra.' }
    if (Test-Path -LiteralPath $final) { throw 'APK existente. Confira a versao antes de assinar.' }
    Confirmar-Pacote $entrada
    if (!(Test-Path -LiteralPath $saida)) {
        New-Item -ItemType Directory -Path $saida | Out-Null
    }
    $temporario = Join-Path $saida ("validar-" + [guid]::NewGuid() + ".tmp")
    & $java -jar $assinador sign --ks $chave --ks-type PKCS12 --ks-key-alias $nomeChave --v4-signing-enabled false --out $temporario $entrada
    Confirmar-Comando 'assinatura'
    Confirmar-Assinatura $temporario
    [IO.File]::Move($temporario, $final)
} else {
    Confirmar-Assinatura $final
}
Write-Host "APK validado $final"
(Get-FileHash -Algorithm SHA256 -LiteralPath $final).Hash
