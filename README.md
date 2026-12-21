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
  services/                Todo acesso ao banco de dados (Firestore) passa por aqui
    backend.js             Conector trocável (Firebase de verdade ou banco de mentira nos testes)
    firebase-backend.js    Liga o conector ao Firestore (importado pelas páginas)
    usuarios.js            users (ficha) e contatos (e-mails, só o admin lê)
    perfis.js              perfis (apelido, time, foto)
    palpites.js            palpites ("<uid>_<jogo>")
    jogos.js               jogos: listar, cadastrar, importar, lançar resultado, excluir
    bonus.js               bonusPerguntas e bonusRespostas (responder; admin: perguntas e correção)
    resumo.js              resumo/ranking: leitura (participante)
    ranking-pronto.js      resumo/ranking: cálculo e atualização automática (admin)
escudos/                   Escudos dos times: escudos/<nome-sem-acento>.png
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

Situação dos serviços: a página do participante já usa só os serviços.
No painel do admin, as áreas de Jogos, Participantes, Bônus e Palpites já usam os
serviços; as demais (pagamentos, backup) ainda acessam o Firestore
direto, mas cada gravação avisa o serviço do ranking (avisarGravacao), que
recalcula resumo/ranking 2 s depois.
