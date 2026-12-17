<div align="center">
  <img src="public/logo-belem.png" alt="Selo da Churrascaria e Pizzaria Belém" width="158">
  <h1>PDV Belém</h1>
  <p><strong>Atendimento, cozinha, caixa e entregas em um aplicativo Android</strong></p>
  <p>
    <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A?logo=react">
    <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ESM-20232A?logo=javascript">
    <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-5535A0?logo=vite&logoColor=white">
    <img alt="Firebase" src="https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-9B2226?logo=firebase">
    <img alt="Capacitor 8" src="https://img.shields.io/badge/Capacitor-8-116DAA?logo=capacitor&logoColor=white">
    <img alt="Android" src="https://img.shields.io/badge/Android-Java-175638?logo=android">
  </p>
  <a href="#operacao">Operação</a> · <a href="#arquitetura">Arquitetura</a> · <a href="#ambiente">Ambiente</a> · <a href="#testes">Testes</a> · <a href="#implantacao">Implantação</a>
</div>

## Contexto e objetivo

Na Churrascaria e Pizzaria Belém, um mesmo pedido pode passar pelo balcão, pela cozinha, pelo caixa e pelo entregador. Quando cada equipe mantém anotações próprias, fica difícil saber quem assumiu a entrega, se a conta foi paga e qual via já saiu na impressora.

O PDV Belém acompanha essas etapas pelo pedido ou pela comanda. A equipe consulta o estado compartilhado nos celulares e tablets, registra o recebimento e confere os movimentos no fechamento do caixa.

> **Todos os comprovantes são documentos sem valor fiscal.** O aplicativo não emite documento fiscal. A distribuição comercial prevista é exclusivamente Android.

<a id="operacao"></a>
## Operação

| Módulo | Recursos |
| --- | --- |
| Cardápio e PDV | Categorias, produtos, grupos de variações, opções, adicionais, observações e carrinho |
| Pedidos | Consumo local, retirada e entrega, acompanhamento do preparo, cancelamentos e estornos conforme o perfil |
| Mesas e comandas | Abertura, lançamentos para a cozinha, conferência, reabertura antes do pagamento e histórico |
| Clientes | Cadastro e busca, endereços, referência, localização, histórico, contato e WhatsApp |
| Entregas | Regiões e taxas, oferta com dados reduzidos, aceite, atribuição manual, saída, recebimento e conclusão |
| Caixa e financeiro | Pix, dinheiro, débito, crédito, pagamento combinado, troco, movimentos, repasses, fechamento e consulta administrativa |
| Administração | Painel por seção, gerenciamento individual de funcionários e alteração de disponibilidade dos cadastros |

### Perfis

| Perfil | Escopo |
| --- | --- |
| Administrador | Atendimento e gestão de catálogo, taxas, equipe, relatórios, estornos e fechamento |
| Atendente | PDV, mesas, pedidos, clientes, operações de caixa autorizadas e acompanhamento de entregas |
| Entregador | Ofertas disponíveis, pedidos atribuídos à própria conta, percurso, recebimento e histórico individual |

Telas responsivas com temas claro e escuro atendem celulares e tablets. O botão e o gesto de voltar do Android priorizam diálogos e formulários. Nas telas iniciais, confirmar a saída envia a tarefa para segundo plano e mantém a sessão. Em um aparelho compartilhado, use **Sair da conta** antes de entregá-lo a outra pessoa.

### Início do preparo pela impressão • 1.0.1

Ao selecionar **Imprimir para cozinha**, o atendente pode usar a impressora local ou a central. Abrir a prévia e colocar uma solicitação na fila mantêm o estado atual do pedido.

| Resultado | Efeito sobre o pedido |
| --- | --- |
| Envio Bluetooth local concluído | O aplicativo solicita a mudança de recebido para em preparação. |
| Central em espera ou processando | Aguarde o resultado. O atendente pode fechar a prévia. |
| Central confirma o envio | A central grava o resultado e o início do preparo na mesma transação. |
| Falha ou envio incerto | O sistema não inicia o preparo automaticamente. Confira a impressora e o pedido antes de repetir. |
| Segunda via ou preparo já iniciado | A impressão não avança a etapa seguinte nem substitui a autoria da transição anterior. |

A confirmação do Bluetooth indica que os dados foram enviados. **Confira o papel na cozinha.** Se os dados saíram e a confirmação do servidor falhou, abra **Pedidos** e use **Iniciar preparação** se ainda estiver recebido. Evite imprimir novamente para corrigir o status. A tela de pedidos ativos acompanha as alterações em tempo real.

A automação vale para pedidos locais, retiradas e entregas. Recibos do consumidor, lançamentos de comanda e fechamentos de caixa seguem seus fluxos próprios. A fila tem reserva compartilhada. No envio direto, confira a via antes de usar outro aparelho. Duas impressoras locais acionadas simultaneamente não compartilham uma reserva física. Atualize também o aparelho da central para que ele execute a nova transição.

### Impressão Bluetooth

O aplicativo Android usa uma ponte Java para a impressora Bluetooth. O cabeçalho acompanha a conexão. O envio direto funciona independentemente da central compartilhada.

Para compartilhar a impressora, conecte-a a um aparelho de atendimento ou administração e ative a central. Mantenha o aplicativo aberto em primeiro plano. A presença é renovada a cada 40 segundos e expira em 90 segundos. Para imprimir um fechamento remotamente, solicitante e central precisam ser administradores.

A fila do Firestore contém referências e metadados. A central reserva um trabalho por transação, regenera o conteúdo e confere seu identificador antes do envio. Pendências expiram após cinco minutos. Reservas abandonadas por dois minutos passam a resultado incerto quando revistas. Confira o papel antes de solicitar nova via. O sistema não repete automaticamente um envio incerto.

Desative a central antes de trocar de conta, trocar de aparelho ou limpar os dados. Os recibos do consumidor omitem o telefone inclusive na prévia e reimpressão. Os documentos da cozinha mantêm identificação e observações operacionais próprias.

<a id="arquitetura"></a>
## Arquitetura

A interface React usa JavaScript, CSS, Lucide e React Router com `HashRouter`. O Vite gera `dist/`. O Capacitor incorpora esses arquivos no Android e conecta a interface aos recursos nativos de navegação e impressão.

```text
src/
  components/   Componentes, pagamentos, diálogos e impressão
  hooks/        Sessão, tema, central e retorno Android
  pages/        Telas de atendimento, administração e entrega
  routes/       Rotas e acesso por perfil
  services/     Regras de negócio, Firebase e integração nativa
  utils/        Utilitários de apresentação
android/        Projeto Gradle e plugins Java
public/         Logo oficial e favicon
scripts/        Geração de recursos visuais
tests/          Simulações Node e suítes do emulador
firestore.rules Permissões e validações das operações
```

O Firebase Authentication identifica a conta. O Cloud Firestore mantém os dados compartilhados. As telas usam assinaturas em tempo real para acompanhar mudanças operacionais e consultas específicas para pesquisas e históricos. O aceite lê a oferta e o perfil autenticado. Os dados privados ficam no pedido, acessível ao entregador após a atribuição.

### Segurança e integridade

- Use contas individuais com e-mail e senha. O proprietário cadastra os demais funcionários na administração. Não há cadastro público na interface nem login Google.
- O PDV exige perfil ativo em `usuarios/{uid}`. Excluir o perfil inativo preserva a conta no Authentication. O responsável deve desativá-la ou removê-la manualmente quando o desligamento for definitivo.
- A interface solicita a senha da própria conta a cada exclusão, mudança de status, alteração de funcionário ou estorno. Edições comuns do cardápio podem compartilhar autorização por até 295 segundos. Taxas e fechamentos usam grupos separados.
- As regras verificam administrador ativo, provedor de senha e idade de `auth_time` entre zero inclusive e 300 segundos exclusive, pelo relógio do servidor. Um login recente também atende ao requisito. **As regras não comprovam uma senha por operação.** Ocultar o app bloqueia a autorização local e não revoga tokens nem desfaz gravações enviadas.
- Atribuição, troca de responsável, cancelamento e conclusão ajustam `entregasPendentes` no perfil na mesma transação do pedido. `pedidoControle` identifica a última movimentação. A saída mantém a contagem. Entregas pendentes impedem a desativação, a exclusão e a troca de função.
- O catálogo e os cadastros de clientes e endereços usam desativação reversível. Pedidos anteriores preservam os dados registrados na venda. O endereço selecionado é validado pelo ID e pelos campos salvos. Um endereço digitado manualmente pode ter os mesmos dados de um endereço desativado.
- Os serviços verificam todos os produtos e categorias ao registrar pedidos e lançamentos. Para respeitar o orçamento de leituras por gravação, as regras verificam os dois primeiros itens, ou o único item. **Itens posteriores não têm validação integral do catálogo contra gravações diretas.** Uma garantia completa para listas de até 30 itens requer outra estratégia, como validação por um serviço confiável.

<a id="ambiente"></a>
## Ambiente de desenvolvimento

O ambiente de referência usa Node.js 26, npm, Capacitor 8.4, Android Studio com SDK Android e o Gradle Wrapper do projeto. Para as regras, foram usados Firebase CLI 16.0.0, emulador Firestore 1.23.0 e Java 25 do Android Studio. O Java 21 padrão desta estação não atende à CLI usada nos testes.

Em uma cópia nova e com autorização para instalar dependências, execute `npm ci` na raiz. O comando usa `package-lock.json` e recria `node_modules`. As ferramentas Android e Firebase CLI são pré-requisitos separados.

### Configuração inicial do Firebase

1. Use um projeto isolado de desenvolvimento. Registre um aplicativo Web para obter a configuração do SDK usado pelo React. Habilite e-mail e senha no Authentication e configure o Cloud Firestore com acesso restrito.
2. Crie `.env.local` na raiz a partir do modelo abaixo. Substitua os exemplos pelos valores do ambiente autorizado. O Vite incorpora variáveis `VITE_` no aplicativo. Nunca coloque senhas, chaves privadas ou credenciais de serviço nelas.
3. Configure a conta inicial e as regras conforme a [implantação](#implantacao). Mantenha dados de teste separados dos dados comerciais.

```dotenv
VITE_FIREBASE_API_KEY=valor_de_exemplo
VITE_FIREBASE_AUTH_DOMAIN=projeto-exemplo.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=projeto-exemplo
VITE_FIREBASE_STORAGE_BUCKET=bucket-de-exemplo
VITE_FIREBASE_MESSAGING_SENDER_ID=identificador_de_exemplo
VITE_FIREBASE_APP_ID=app_de_exemplo
```

```powershell
npm run dev
```

O servidor Vite serve para desenvolvimento local. A interface normal usa o projeto configurado em `.env.local`. Iniciar emuladores não redireciona o aplicativo automaticamente. A suíte de regras usa conexões próprias e dados fictícios.

<a id="testes"></a>
## Testes e compilação

Na raiz do projeto, execute as verificações abaixo.

```powershell
npm run lint
npm run build
node tests/voltarAndroid.mjs
node tests/entregas.mjs
node tests/filaImpressao.mjs
```

### Firestore e Authentication locais

Em um PowerShell isolado, use a sequência abaixo. Ajuste o caminho do JDK e o diretório dos emuladores se os binários já instalados estiverem em outro local. Não use um identificador comercial. A primeira execução valida o hub, o transporte e as portas antes das gravações. A segunda repete essa validação e testa permissões, concorrência, histórico e fluxos de venda. Recusas esperadas aparecem nos logs.

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$env:XDG_CONFIG_HOME = Join-Path $env:TEMP 'belem-demo-firebase-config'
$env:CLOUDSDK_CONFIG = $env:XDG_CONFIG_HOME
$env:FIREBASE_EMULATORS_PATH = Join-Path $env:TEMP 'belem-demo-emulators'
$env:GOOGLE_APPLICATION_CREDENTIALS = $null
$env:FIREBASE_TOKEN = $null
$env:FIREBASE_CONFIG = $null
$env:GCLOUD_PROJECT = 'demo-belem'
$env:GOOGLE_CLOUD_PROJECT = 'demo-belem'

foreach ($modo in '1', '0') {
  $env:SOMENTE_LEITURA = $modo
  firebase.cmd emulators:exec --only firestore,auth --project demo-belem --config firebase.emulador.json "node tests/regrasFirestore.mjs"
  if ($LASTEXITCODE) { throw 'Falha na validação dos emuladores' }
}
```

O Firestore deve estar em `127.0.0.1:8787` e o Authentication em `127.0.0.1:9099`. As simulações Node não validam as regras publicadas, a ponte nativa ou a saída física da impressora.

### Android de depuração

Com as dependências do Gradle em cache e o SDK configurado, execute na raiz em PowerShell.

```powershell
$env:JAVA_HOME = Split-Path (Split-Path (Get-Command java.exe).Source)
npm.cmd run build
if ($LASTEXITCODE) { throw 'Falha no build web' }
.\node_modules\.bin\cap.cmd copy android
if ($LASTEXITCODE) { throw 'Falha ao copiar o aplicativo' }
Set-Location android
.\gradlew.bat --offline :app:assembleDebug
```

O APK de teste fica em `android/app/build/outputs/apk/debug/app-debug.apk`. O identificador é `com.belem.pdv`. A homologação exige celulares e tablets, impressora pareada, permissões Bluetooth e dois aparelhos para testar a central. O APK de depuração não é o pacote comercial assinado.

<a id="implantacao"></a>
## Implantação controlada

A configuração privilegiada é responsabilidade do titular do projeto. Ensaiar em ambiente isolado antes da implantação. Não distribuir versões antigas e novas simultaneamente.

### Conta principal

1. Criar ou localizar a conta individual do proprietário no Authentication e conferir o UID. Usar o e-mail profissional quando estiver definido. Não registrar senha no Firestore.
2. Conferir `usuarios/{uid}` com `nome`, `email`, `perfil` igual a `administrador` e `ativo` igual a `true`. Em perfil novo, iniciar o inteiro `entregasPendentes` em zero. Confirmar que a conta acessa a administração.
3. No console administrativo, definir `configuracoes/proprietario` com um único campo de texto `uid` contendo o UID confirmado. Os clientes do aplicativo não podem editar esse documento. Com a referência ausente ou inválida, as regras bloqueiam operações que reduziriam a administração.
4. Verificar que outro administrador não pode desativar nem rebaixar o proprietário. Para trocar a titularidade, primeiro confirmar a nova conta administrativa ativa e seu acesso, depois atualizar a referência privilegiada e validar novamente. A proteção do Firestore não impede alterações privilegiadas no console ou no Authentication.

### Inicialização de bases existentes

1. Validar um backup recuperável e interromper gravações de todos os dispositivos. Concluir sincronizações pendentes e desativar a central. Manter os aparelhos antigos fora de operação até o fim da conferência.
2. Listar pedidos de `tipo = entrega` com `status = pronto` ou `em_entrega`. Agrupar por `entregadorId` e contar uma vez cada pedido atribuído. Excluir da contagem os prontos sem responsável. Conferir as ofertas abertas desses pedidos.
3. Resolver vínculos inválidos antes da troca de versão. Um pedido pronto pode ser reatribuído. Em rota, confirmar o responsável, restaurar o acesso legítimo se cabível ou registrar o recebimento e a conclusão após a entrega real. Não avançar o status para corrigir um contador. Se faltar um perfil ou houver divergência sem explicação, interromper a atualização.
4. No console, definir apenas o campo inteiro `entregasPendentes` de cada entregador, inclusive inativos, conforme a contagem auditada. Usar zero somente se não houver pendências. O campo `pedidoControle` é preenchido pela próxima movimentação. Não alterar pedidos antigos nem valores financeiros. Repetir a consulta e conferir a contagem por UID e o total geral.
5. Com a operação ainda suspensa, o responsável deve revisar e aplicar `firestore.rules` e atualizar todos os aplicativos. Validar acesso do proprietário, aceite exclusivo, troca de responsável, cancelamento, pagamento e impressão em ambiente de homologação. Reabrir a operação somente após a conferência. Em caso de inconsistência, manter a pausa e reconciliar a base antes de retomar.

Para uma base nova sem pedidos, os funcionários cadastrados pelo aplicativo já recebem o contador inicial. Uma conexão funcional é necessária para transações e validações no servidor. O relatório financeiro é calculado no cliente.

## Distribuição direta para Android

A versão **1.0.1** usa o código **3** e atualiza a versão 1.0.0 de código 2. O pacote continua sendo `com.belem.pdv`. A avaliação de sete dias é organizada pelo restaurante. O aplicativo não expira nem bloqueia a operação ao fim do período.

### Preparar o release

Use PowerShell na raiz, Node 26, JDK 21 para o Gradle, SDK Android 36 e Build Tools 36.0.0. O exemplo usa o JDK 21 disponível no PATH e o SDK em `ANDROID_HOME` ou `%LOCALAPPDATA%\Android\Sdk`. Para os emuladores mantenha o Java 25 em outro processo. Confira o projeto de produção autorizado em `.env.local` antes de compilar e não imprima seus valores. Confira com o responsável os perfis, o proprietário, os contadores, as regras e o provedor de senha no ambiente de destino.

```powershell
$env:JAVA_HOME = Split-Path (Split-Path (Get-Command java.exe).Source)
& "$env:JAVA_HOME\bin\java.exe" -version
npm.cmd run lint
if ($LASTEXITCODE) { throw 'Falha no lint' }
npm.cmd run build
if ($LASTEXITCODE) { throw 'Falha no build' }
.\node_modules\.bin\cap.cmd copy android
if ($LASTEXITCODE) { throw 'Falha na copia' }
Push-Location android
try {
  .\gradlew.bat --offline :app:assembleRelease
  if ($LASTEXITCODE) { throw 'Falha no release' }
} finally { Pop-Location }
```

O Gradle usa a verificação vital do release. O lint Android completo é separado e pode exigir dependências de testes adicionais no cache. O arquivo `android/app/build/outputs/apk/release/app-release-unsigned.apk` é intermediário. Não o instale nem o distribua.

### Gerar a chave uma única vez

**A chave comercial já existe.** Para atualizar o PDV Belém, pule a criação e siga para a assinatura com a chave original.

Em uma janela privada do PowerShell, sem compartilhamento de tela, transcrição ou gravação, execute o comando abaixo. Revise o script antes de executá-lo. A opção `RemoteSigned` vale somente para o processo iniciado.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\AssinarAndroid.ps1 -Acao CriarChave
```

Digite uma senha forte e exclusiva somente nos prompts ocultos do `keytool`. Confirme-a quando solicitado e informe-a novamente para exportar o certificado público. O formato PKCS12 usa a mesma senha para o arquivo e a chave. O script usa o alias `pdv-belem`, RSA de 3072 bits e validade de 12.000 dias. A chave privada fica em `%USERPROFILE%\PDV-Belem-Assinatura\pdv-belem.p12`. O arquivo `pdv-belem.cer` contém apenas o certificado público.

- Restrinja o acesso à pasta. Mantenha duas cópias de segurança criptografadas em locais distintos, uma delas desconectada. Guarde a senha em gerenciador separado. Verifique a restauração antes da primeira entrega.
- Registre o SHA-256 do certificado em local independente. Preserve o original em todas as atualizações. Se perder a chave ou a senha, interrompa a distribuição e recupere o backup.
- Não use uma chave de debug, não anexe a chave privada ao APK e nunca envie senhas ou o arquivo de assinatura pelo Git, conversa ou e-mail.

### Assinar e conferir

Execute localmente após cada compilação aprovada. Informe a senha apenas quando o `apksigner` solicitar. Não use senha em parâmetro, variável, arquivo do projeto ou histórico de comandos.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\AssinarAndroid.ps1 -Acao Assinar
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\AssinarAndroid.ps1 -Acao Verificar
```

O script confere pacote, versão, ausência do modo de depuração, alinhamento, assinatura v2 e correspondência do certificado. Ele só move o APK para o nome final após a verificação e não sobrescreve um APK existente. Compare o SHA-256 do certificado com o registro independente. O SHA-256 do arquivo APK identifica aquela compilação específica.

Distribua somente `distribuicao/PDV-Belem-1.0.1-3.apk` após a aprovação. Confira o hash no destino. No Android, autorize a instalação pela fonte de confiança usada para abrir o arquivo e remova a autorização após a instalação. Se houver uma versão de debug assinada com outra chave, o Android pode impedir a atualização. Antes de considerar uma desinstalação, confirme a sincronização, confira a fila de impressão, desative a central e preserve dados locais necessários. Desinstalar apaga dados do aplicativo.

### Atualizar e avaliar

1. Para a próxima versão, mantenha o identificador e a mesma chave. Incremente `versionCode` em `android/app/build.gradle` e ajuste `versionName`, `package.json` e a versão raiz no `package-lock.json`. Por exemplo, use `1.0.2` e código `4` se o maior código já distribuído for `3`.
2. Repita os testes, a compilação, a assinatura e a verificação. Instale sobre a versão comercial anterior em um aparelho de homologação. Confirme a preservação dos dados e permissões antes de atualizar os demais aparelhos. Guarde APK, hashes e registro de cada versão.
3. Durante os sete dias, registre ocorrências por versão, modelo do aparelho e etapa da operação, sem dados pessoais. Avalie pedidos, mesas, pagamentos, entregas, impressão direta e central, fechamento e retorno do Android. Para corrigir uma regressão, prepare um novo APK com código superior e a mesma chave.

Referências do Android Developers sobre [assinatura de aplicativos](https://developer.android.com/studio/publish/app-signing), [apksigner](https://developer.android.com/tools/apksigner) e [versionamento](https://developer.android.com/studio/publish/versioning).

---

**Autoria** · Wesley Campêlo
