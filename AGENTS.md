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
- Usar somente Firestore em 127.0.0.1:8787 e Authentication em 127.0.0.1:9099. Preservar a conferência do perfil ativo da central mesmo quando o último sinal ainda é recente.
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

## Revisão de 17/12/2026 — Android e registros administrativos

- Capacitor Android, Core e CLI 8.4.0. MainActivity encaminha o retorno pela ponte local belemVoltar. useVoltarAndroid prioriza diálogos, menu, carrinho e formulários, respeita aria-busy e usa o histórico do HashRouter. Marcar novas operações assíncronas e ações de fechamento. Nas raízes /administracao, /pdv e /entregas, confirmar antes de enviar a tarefa ao fundo. A sessão continua aberta e as autorizações temporárias são bloqueadas ao ocultar o aplicativo.
- A entrega terá uma conta administrativa principal do proprietário. Criar os demais funcionários no gerenciamento existente, sempre com contas individuais. Não compartilhar credenciais, criar cadastro público ou login Google. A limpeza de testes e a troca para o e-mail profissional ficam para execução manual posterior.
- Na interface, ConfirmarIdentidade pede a senha da própria conta a cada exclusão e mudança de status, sem grupo reutilizável. No Firestore, administradorRecente verifica perfil ativo, provedor password e 0 ≤ idade de auth_time < 300 segundos. Um login recente também serve. As regras não comprovam uma senha por operação nem impedem várias requisições individuais durante a janela. Cancelar ou bloquear o diálogo não revoga o token.
- Categorias, produtos, grupos, opções, adicionais, taxas, clientes e endereços usam status reversível. Preservar documentos e subcoleções. Clientes e endereços antigos sem ativo continuam disponíveis. O PDV filtra cadastros inativos em novas buscas. Reativar o cliente antes de alterar seus endereços. Conferir mínimos dos grupos após mudanças de opções. statusPor e statusEm guardam a última mudança, sem histórico cumulativo.
- Não alterar o próprio perfil ou desativar ou excluir a própria conta administrativa. Preferir desativação para manter a identificação histórica. A exclusão existente remove somente o perfil inativo do PDV, preserva o Authentication e exige a gravação conjunta de exclusoesFuncionarios/{uid} e configuracoes/ultimaExclusao para limitar a um perfil por transação.
- Executar node tests/voltarAndroid.mjs, node tests/entregas.mjs e node tests/filaImpressao.mjs. Repetir a pré-verificação e suíte isolada acima. Resultado local atualizado de 176 recusas esperadas (59 em entregas e concorrência, 35 em impressão, 25 em regressões e 57 administrativas).
- Após npm run lint e npm run build, usar .\node_modules\.bin\cap.cmd copy android e, em android, .\gradlew.bat --offline :app:assembleDebug. Validar em celular e tablet com os dois temas, os três perfis, botão e gesto, teclado, formulários, carrinho, comanda, pagamento, prévia, impressão e entrega. Testar cancelar e confirmar saída e retomar sem logout. O teste Node simula eventos e não valida a ponte nativa.
- Aguardar revisão e homologação antes da distribuição. Coordenar atualização das regras pelo responsável e de todos os dispositivos em janela sem operações. Versões anteriores não registram os novos campos e podem oferecer cadastros inativos. Não executar migração, limpeza, publicação ou geração de APK definitivo nesta etapa.

## Integridade de entregas, proprietário e cadastros

- Preservar o contador inteiro entregasPendentes e o campo pedidoControle em usuarios/{uid}. Usar movimentarPendencia na transação do pedido. O aceite continua lendo apenas oferta e perfil. Somar uma unidade na atribuição, transferir na troca, manter na saída e baixar no cancelamento ou na conclusão por qualquer perfil autorizado. Cada perfil movimentado aponta para um único pedido na transação. As regras conferem os dois sentidos do vínculo. Não alterar o contador isoladamente.
- Edição de função, desativação e exclusão dependem de zero pendências. Sem contador inicializado, bloquear essas operações para entregadores. A reatribuição só é permitida enquanto pronto. Em rota, preservar a responsabilidade e permitir recebimento e conclusão pelo atendimento após confirmação da entrega.
- Para uma base existente seguir a seção Implantação controlada do README.md. Com backup validado e gravações suspensas, reconciliar por UID os pedidos de entrega prontos atribuídos e em_entrega. Resolver vínculos inválidos e inicializar cada entregador com o total verificado. Não presumir zero, reescrever históricos ou executar migrações remotas automaticamente.
- O responsável configura configuracoes/proprietario.uid pelo console privilegiado após verificar a conta administrativa ativa. O app não pode modificar esse documento. Restringir outro administrador exige a preservação do proprietário ativo. Sem configuração válida as regras bloqueiam reduções de acesso administrativo. Manter senha individual, cadastro interno e baixa definitiva manual no Authentication.
- Pedidos identificados exigem cliente ativo. Para endereço salvo, enviar enderecoId, conferir os campos e o status dentro da transação e nas regras. Preservar avulsos e endereço digitado manualmente. Os serviços validam todos os produtos e categorias. Nas regras, os dois primeiros itens de pedidos e lançamentos recebem verificação adicional, limitada pelo orçamento de leituras. Não prometer validação completa contra escritas diretas de listas maiores.
- README.md é a referência de configuração, testes e implantação. Aguardar revisão, sem publicação de regras, migração remota, pacote comercial ou manual de operação.

## PDV Belém 1.0.1 — preparo pela cozinha

- Manter com.belem.pdv, versionName 1.0.1 e versionCode 3. Assinar o release apenas com a chave comercial externa existente, senha em janela privada. Conferir certificado, versão, alinhamento e hash do APK. Preservar a versão 1.0.0.
- Somente a fonte cozinha de pedidos pode iniciar o preparo após o envio Bluetooth bem-sucedido. Usar iniciarPreparoNaTransacao para passar de recebido a em_preparacao, com UID da conta que executou o envio e horário do servidor. Preservar o início manual e o observador existente. Não avançar pedidos em outra situação nem alterar os geradores.
- Na central, confirmar enviado e preparo na mesma transação com a reserva atual. Não usar a abertura ou o fechamento da prévia, o pedido de impressão ou o observador da fila como gatilhos. Atualizar os aparelhos da central junto com os demais. Sem mudança nas regras.
- Envio Bluetooth não comprova saída do papel. Se houver falha de confirmação, conferir papel e status e usar início manual quando necessário. Nunca reenviar automaticamente. A proteção contra duplicidade direta é local e não oferece exclusão mútua entre duas impressoras independentes.
- Repetir as simulações, a suíte isolada com Firestore e Authentication e as tarefas lintRelease e assembleRelease com JDK 21. Em aparelho físico testar falta de papel, falha de conexão, central compartilhada, reimpressão, cancelamento e início manual concorrente.
