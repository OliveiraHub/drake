# Boteco do Francis — bolão entre amigos

Site estático (HTML + JavaScript) publicado pelo GitHub Pages, com Firebase
(Authentication + Firestore, plano gratuito Spark).

## Organização dos arquivos

```
index.html                 Tela de login (fica na raiz: é o endereço do site e do app instalado)
participante.html          Só redireciona para pages/participante.html (links antigos)
admin.html                 Só redireciona para pages/admin.html (links antigos)
pages/
  participante.html        Palpites, ranking, bônus, regras e perfil
  admin.html               Painel do administrador
js/
  config/firebase.js       Conexão com o Firebase (um lugar só)
  config/constants.js      Constantes e endereços das páginas
  core/dom.js              Proteção de textos digitados (escapeHtml)
  core/date.js             Datas e horas
  core/notifications.js    Mensagem no topo da página e erros de login
  core/loading.js          "Carregando…" nos botões
  core/session.js          Botão Sair e saída automática após 1 hora parado
  core/olho-senha.js       Botão de olho nos campos de senha
  features/scoring.js      REGRA DE PONTUAÇÃO (11 categorias)
  features/teams.js        Times do coração, escudos, iniciais e cores
  features/ranking.js      Classificação e desempate
  pages/participante.js    Página do participante: login, abas e carga inicial
  pages/participante/      Uma parte por aba: palpites, ranking, bonus, perfil, regras,
                           avisos (pendentes e relógio) e comum (dados compartilhados)
  pages/admin.js           Painel do admin: login, abas e carga inicial
  pages/admin/             Uma parte por aba: jogos, importar, participantes, palpites,
                           bonus, conta, ranking (recálculo), backup e comum
  services/                Todo acesso ao banco de dados (Firestore) passa por aqui
    backend.js             Conector trocável (Firebase de verdade ou banco de mentira nos testes)
    firebase-backend.js    Liga o conector ao Firestore (importado pelas páginas)
    usuarios.js            users (ficha) e contatos (e-mails, só o admin lê)
    perfis.js              perfis (apelido, time, foto)
    palpites.js            palpites ("<uid>_<jogo>")
    pagamentos.js          quem pagou (só o admin)
    jogos.js               jogos: listar, cadastrar, importar, lançar resultado, excluir
    bonus.js               bonusPerguntas e bonusRespostas (responder; admin: perguntas e correção)
    resumo.js              resumo/ranking: leitura (participante)
    ranking-pronto.js      resumo/ranking: cálculo e atualização automática (admin)
assets/
  css/base.css             Estilo comum (cores, topo, abas) do participante e do admin
  css/participante.css     Estilo só da página do participante
  css/admin.css            Estilo só do painel do admin
  css/login.css            Estilo da tela de login
  img/                     Logo e ícones do app (logo-256, icon-192, icon-512)
  escudos/                 Escudos dos times: assets/escudos/<nome-sem-acento>.png
manifest.json              Dados do app instalado no celular (nome, cor, ícones)
tests/                     Testes automáticos
firestore.rules            Regras de segurança (colar no Console do Firebase)
```

## Publicar

Enviar para o GitHub **as pastas `js/` e `pages/` inteiras**, além dos arquivos
da raiz que mudaram. Se faltar algum arquivo de `js/`, as páginas não abrem.

As regras do Firestore só valem depois de coladas no Console:
Firestore → Regras → Publicar.

## Testes

Precisa do Node.js instalado. Na pasta do projeto:

```
node --test tests/
```

Confere a pontuação (todas as 11 categorias), o ranking/desempate, os escudos
dos times do perfil e os serviços (com um banco de mentira, sem internet).
Rode sempre que mexer em `js/`.

Situação dos serviços: as duas páginas (participante e admin) usam só os
serviços; nenhuma fala direto com o Firestore. Cada gravação feita pelos
serviços avisa o recálculo automático (ranking-pronto.js), que refaz
resumo/ranking 2 s depois quando a alteração afeta o ranking.

## Ao mudar um arquivo de estilo (assets/css)

As páginas carregam o CSS com um número de versão, por exemplo
`base.css?v=1`. Ao alterar um CSS, aumente esse número nas páginas que o usam
(`?v=2`), para os celulares baixarem a versão nova em vez de usar a guardada.

## Ao criar uma parte nova em js/pages/

O arquivo de entrada de cada página (js/pages/participante.js ou admin.js)
precisa importar TODAS as partes, mesmo as que ninguém chama pelo nome
(ex.: backup.js, que só registra o clique no próprio botão). Parte não
importada não é carregada pelo navegador, e os botões dela param de funcionar.
