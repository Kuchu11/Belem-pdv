# PDV Belém

Sistema comercial da Churrascaria e Pizzaria Belém. Entrega prevista para 18/12/2026.
Usa React, JavaScript, Vite, React Router (HashRouter), CSS, Lucide React,
Firebase Authentication, Cloud Firestore e Capacitor Android com impressão Bluetooth em Java.

## Desenvolvimento

- Confira o Git em modo de leitura antes de editar. Trabalhe por etapas e aguarde revisão antes de iniciar melhorias sem autorização.
- Preserve a arquitetura, os nomes em português e os padrões locais. Evite reescritas e comentários desnecessários.
- Preserve rotas, perfis de administrador, atendente e entregador, catálogo, mesas, comandas, pedidos, pagamentos, caixa, clientes, entregas, WhatsApp e impressão.
- Mantenha a identidade vermelha, ambos os temas e a responsividade. Evite consultas desnecessárias e indicadores fictícios.
- Não exponha credenciais ou dados pessoais. Use dados fictícios nos testes. Proteja também prévias e reimpressões. Mantenha telefones completos apenas em telas autorizadas e preserve cadastro, pesquisa, ligação e WhatsApp.
- Não enfraqueça regras, exclua dados, altere o Firebase remoto ou configurações externas, publique regras ou faça deploy. Forneça instruções detalhadas para o responsável quando necessário.
- Não execute git add, commit ou push. Não instale dependências sem autorização.
- Execute npm run lint e npm run build após alterações. Relate arquivos, resultados, limitações e comandos Git com caminhos explícitos para revisão.

## Melhorias do projeto

1. Painel administrativo responsivo com cartões Lucide por seção, destaque para o PDV e acesso restrito a administradores.
2. Indicador no cabeçalho sincronizado com a conexão Bluetooth real.
3. Central de impressão Firestore com aplicativo aberto, fila, reserva transacional, prevenção de duplicidade, estados, falhas e reimpressão.
4. Aceite transacional de entregas prontas sem responsável. Preservar atribuição manual e proteger dados privados nas regras até a atribuição.
5. Marca oficial no Android, na abertura, no favicon e nas telas de login, administração, PDV e entregas.
6. Nos comprovantes ao consumidor, inclusive prévias e reimpressões, omitir o telefone do cliente e preservar o endereço necessário à entrega. Centralizar nome, rua, bairro e cidade do estabelecimento em 48 colunas e indicar SEM VALOR FISCAL.

Decisão de 16/12/2026 para a cozinha. Preservar conteúdo e formatação originais de pedidos e lançamentos de comanda, incluindo identificação e observações operacionais originais. Não aplicar a esses documentos o cabeçalho do consumidor nem o filtro de observações dos recibos.

## Situação em 16/12/2026

- Melhorias 6 e 1 aprovadas. O painel administrativo e os geradores originais da cozinha devem ser preservados.
- As melhorias 1, 2, 3, 4 e 6 foram concluídas, testadas e registradas no GitHub pelo responsável. Preservar esses fluxos. A homologação física continua separada dos testes do emulador.
- O cabeçalho acompanha o Bluetooth por eventos e ao retornar ao aplicativo. Mantenha o envio direto disponível mesmo sem central.
- A central requer Android em primeiro plano, Bluetooth conectado e funcionário ativo de atendimento ou administração. Para fechamento de caixa, solicitante e central precisam de perfil administrador.
- A central usa um identificador e uma chave aleatória por instalação, sem copiar o MAC para a fila. Nunca exponha a chave. Desative a central antes de limpar dados, trocar de conta ou de aparelho.
- A presença é renovada a cada 40 segundos com expiração em 90 segundos. Não implementar serviço em segundo plano sem autorização.
- A fila guarda referências e metadados. O ID usa SHA-256 da origem e da prévia. Regerar pelo mesmo serviço e conferir o ID antes de imprimir. Não salvar texto, telefone, endereço ou bytes na fila.
- Processamento sequencial com reserva transacional. Pendências com cinco minutos expiram em erro. Reservas abandonadas por dois minutos passam a incerto ao serem revistas pela central. Nunca reenviar automaticamente. Apenas o solicitante pode pedir nova via remota após conferir o papel.
- Execute node tests/filaImpressao.mjs para a simulação local com Node 26. Ela não valida as regras reais nem a impressora. Teste as regras em emulador e o fluxo físico em dois aparelhos antes do uso comercial. A publicação é exclusiva do responsável pelo projeto.

## Identidade visual Android

- Distribuição comercial nesta fase exclusivamente por aplicativo Android. Manter React, Vite e Capacitor, o nome PDV Belém e o identificador com.belem.pdv. Não publicar um site.
- Preservar public/logo-belem.png como original (462 × 460). O componente LogoBelem e a máscara circular em src/index.css exibem a área do selo com as cores e proporções originais.
- Para regenerar o favicon e os recursos Android, executar java '-Djava.awt.headless=true' scripts/GerarIcones.java na raiz com o JDK disponível. Se a arte mudar, conferir o enquadramento no script e no CSS.
- Usar cinco densidades de mdpi a xxxhdpi, com selo de 64 dp na camada de 108 dp dos ícones adaptativos. A abertura usa um único PNG transparente em drawable-nodpi e cores de fundo conforme o modo do Android. Não reintroduzir bitmaps de abertura por orientação.
- A identidade aguarda revisão. Não gerar o APK definitivo nem iniciar o manual sem autorização.

## Aceite de entregas

- Use entregasDisponiveis/{pedidoId} para os resumos em tempo real. Somente entregadores ativos consultam a lista disponível. Não copie nome, telefone, endereço detalhado ou localização. Inclua bairro somente se cadastrado entre os bairros da região.
- A transação de aceite lê apenas a oferta e o perfil autenticado. As regras conferem os dois documentos de entrega antes e depois da operação. Atribuição e encerramento da oferta devem ser atômicos. Manter o status pronto até a saída.
- Fechar ofertas gravando apenas disponivel igual a false. Preservar atribuição manual, reatribuição, cancelamento, recebimento e conclusão.
- Na implantação, atualizar os clientes de atendimento junto com as regras. A primeira sincronização da tela de pedidos ativos verifica os pedidos prontos anteriores e cria ofertas ausentes.
- Rode node tests/entregas.mjs para a simulação em memória. A suíte tests/regrasFirestore.mjs requer Firebase CLI e emuladores locais do Firestore e Authentication. Use apenas o projeto fictício demo-belem e firebase.emulador.json. Não instalar ferramentas sem autorização.

## Validação local das regras

- Firebase CLI 16.0.0 e emulador Firestore 1.23.0 instalados com autorização. Usar Node 26 e o Java 25 do Android Studio no processo do teste. O Java 21 padrão desta máquina não atende à CLI 16.
- A suíte exige o hub local e verifica projeto, host, porta e transporte de cada cliente antes da primeira escrita. Não carregar o Firebase da aplicação. Os serviços de regressão recebem conexões do emulador. A identidade especial owner serve apenas para preparar cenários fictícios.
- Usar somente Firestore em 127.0.0.1:8787 e Authentication em 127.0.0.1:9099. Em 17/12/2026 houve 129 recusas esperadas, sendo 41 em entregas, 35 em impressão, 16 em regressões e 37 em confirmação administrativa. Preservar a conferência do perfil ativo da central mesmo quando o último sinal ainda é recente.
- Para repetir em um PowerShell isolado sem credenciais, use os comandos abaixo. A variável SOMENTE_LEITURA com valor 1 encerra após a pré-verificação. A segunda execução repete a pré-verificação e roda os testes.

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
$env:SOMENTE_LEITURA = '1'
firebase.cmd emulators:exec --only firestore,auth --project demo-belem --config firebase.emulador.json "node tests/regrasFirestore.mjs"
if ($LASTEXITCODE) { throw 'Falha na pré-verificação' }
$env:SOMENTE_LEITURA = '0'
firebase.cmd emulators:exec --only firestore,auth --project demo-belem --config firebase.emulador.json "node tests/regrasFirestore.mjs"
```

## Encerramento das funcionalidades da versão

- Manter o gerenciamento atual de funcionários, sem cadastro público com aprovação ou login pelo Google. A limpeza de dados fictícios foi apenas planejada. Qualquer execução exige autorização separada e backup validado.
- Confirmar a senha da própria conta com Firebase Authentication. Nunca persistir a senha ou a autorização administrativa. Revalidar o perfil ativo. O cardápio compartilha até 295 segundos sem renovação automática. Taxas e fechamentos têm grupos separados. Estornos e alterações de funcionários exigem nova confirmação a cada operação.
- Bloquear localmente ao ocultar o aplicativo, sair, trocar de usuário ou perder o perfil administrativo. O bloqueio não revoga tokens no servidor nem desfaz operações já enviadas.
- As regras exigem administrador ativo, provedor de senha e auth_time do token com idade de zero a menos de 300 segundos pelo relógio do servidor. Login recente também atende ao requisito. O servidor não distingue grupos do diálogo. Preservar as leituras operacionais necessárias ao atendimento. O relatório financeiro é calculado no cliente e as APIs de contas do Authentication são independentes das regras do Firestore.
- Aguardar revisão antes de publicar regras ou preparar o APK. Não iniciar novas funcionalidades ou manual nesta versão sem nova solicitação.
