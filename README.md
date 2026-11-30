# Amigo Secreto

Aplicação Next.js (App Router), TypeScript, Tailwind e Supabase. Interface em português, mobile first, sem resultados simulados. Requer Node.js 22 ou superior e npm. Não há API externa separada.

## Instalar e executar

```sh
npm ci
npm run dev
```

Acesse a porta 3000. Sem configuração, a página informa que o Supabase precisa ser conectado; ela não simula autenticação nem sorteios.

## Criar e configurar o Supabase

1. Acesse https://supabase.com/dashboard e crie um projeto. Guarde a senha do banco em um gerenciador de senhas. Escolha uma região próxima da família.
2. Em Settings → API, obtenha a URL e as chaves `anon` e `service_role` (Legacy API Keys). Não compartilhe a chave service role. Todas as chaves são usadas apenas no servidor deste projeto.
3. Configure as variáveis abaixo no ambiente seguro de execução. Localmente, use `.env.local`, ignorado pelo Git. Nunca coloque valores secretos no código ou no chat.

| Variável                    | Finalidade                                                  |
| --------------------------- | ----------------------------------------------------------- |
| `SUPABASE_URL`              | URL HTTPS do projeto                                        |
| `SUPABASE_ANON_KEY`         | Chave anon para clientes com sessão e RLS                   |
| `SUPABASE_SERVICE_ROLE_KEY` | Segredo administrativo, usado somente no servidor e no seed |
| `ADMIN_INITIAL_PASSWORD`    | Senha inicial de Luiz, fornecida pelo organizador           |

O `.env.example` contém somente o campo vazio da senha administrativa conforme solicitado. Os demais nomes estão documentados aqui. Não use prefixo `NEXT_PUBLIC_` para a chave administrativa.

4. No SQL Editor, execute os arquivos de `supabase/migrations` em ordem: `001_initial.sql`, `002_service_access.sql`, `003_product_metadata.sql` e `004_draw_controls.sql`, uma única vez cada em um projeto novo. Eles criam as tabelas, políticas, funções, os 11 participantes, permissões do backend, metadados dos presentes e cancelamento do sorteio. Em banco existente, execute apenas os arquivos ainda não aplicados. Alternativa com Supabase CLI: `supabase link --project-ref SEU_PROJETO` e `supabase db push`.
5. Em Authentication → Sign In / Providers, mantenha **Enable Email provider** ligado e desative somente **Allow new users to sign up**, em User Signups. Desligar o provedor Email impede o login com senha, mesmo usando identificadores técnicos. O cadastro é feito pela API administrativa no servidor, que confirma o identificador técnico internamente. Não é necessário SMTP, convite ou e-mail pessoal. Não há login por link ou recuperação por e-mail; Luiz redefine cadastros pela administração.
6. Provisione Luiz com as variáveis seguras disponíveis no processo:

```sh
npm run seed
```

Se você usa `.env.local`, execute `node --env-file=.env.local --import tsx scripts/seed-admin.ts`. O seed usa a API administrativa, não imprime senhas, não altera uma senha já provisionada e pode ser repetido. Participantes também são semeados de forma idempotente por `seed_participants()`.

7. Inicie ou reinicie o Next.js para carregar as variáveis. Selecione Luiz e entre com a senha provisionada. Os outros participantes escolhem seu próprio nome e criam a senha (mínimo de 6 caracteres). O grupo confia na escolha do nome, conforme combinado.

## Fluxos e segurança

- A identidade usa o UUID imutável do participante; editar o nome não altera login nem resultados. Cada presente é uma linha separada.
- Cookie de sessão persistente e renovação por `proxy.ts`. Logout remove a sessão. Cada ação privada valida o usuário no Supabase e o vínculo ativo no servidor.
- Administrador é determinado por `is_admin` no banco, nunca pelo nome ou por um campo recebido do navegador. O administrador não pode desativar ou redefinir a si próprio. RLS protege as quatro tabelas de aplicação.
- A tabela de atribuições não possui permissão de leitura direta para usuários. `my_result` só retorna o destinatário do usuário autenticado, na versão ativa e após revelação. O resumo administrativo retorna apenas indicadores.
- Sorteio, revelação e alterações na composição compartilham um bloqueio transacional. A função SQL embaralha com bytes aleatórios do pgcrypto, monta um círculo e grava todas as atribuições em uma transação. Constraints garantem unicidade e ausência de autorrelações.
- Cadastro usa identificador único no Auth e vínculo condicional atômico no banco. Redefinição remove o usuário do Auth; tokens antigos perdem acesso às linhas pois não existe mais vínculo ativo. Presentes são preservados.
- Alterações de participação invalidam o sorteio; edição de nome preserva a identidade. Realizar, refazer e cancelar usam uma única confirmação, sem frase digitada. Somente o administrador pode executar as operações, com validação no servidor e no banco. Refazer muda somente as atribuições; nomes e cadastros dos participantes, descrições, links, fotos e preços dos presentes permanecem intactos. Cancelar invalida a versão ativa e registra a data, sem apagar presentes nem permitir consultar resultados antigos. O botão de cancelar aparece abaixo do botão de refazer. A migration `004_draw_controls.sql` deve ser aplicada antes do uso.
- Os links aceitam apenas HTTP/HTTPS; nenhum conteúdo externo é carregado automaticamente.
- A chave service role tem privilégios elevados: mantenha-a exclusivamente em variáveis seguras. Os proprietários do projeto Supabase têm acesso administrativo à infraestrutura; o sigilo descrito protege os usuários da aplicação, incluindo Luiz.

## Validação

```sh
npm test
npm run typecheck
npm run build
npm run start
```

Os testes do algoritmo cobrem 2, 3, 11 e 100 participantes em 500 execuções por tamanho. Os testes de banco usam PostgreSQL embarcado (PGlite) com identidades de sessão controladas. O pgcrypto é substituído apenas no banco de teste por um gerador aleatório de teste; em produção é usado pgcrypto. Testes de navegador: `npx playwright install chromium` e `npx playwright test`. Testes reais do Supabase dependem da configuração acima; passar testes locais não comprova provisionamento remoto.

Validação integrada manual: abra Luiz e Sabrina em perfis distintos; crie a senha de Sabrina; realize o sorteio como Luiz; revele como Sabrina; confira o aviso de refazer, invalide ao mudar a participação e verifique que o nome antigo desaparece. Teste reset e novo cadastro mantendo os presentes. Não entregue chaves administrativas ao navegador.

## Deploy na Vercel

1. Envie este repositório ao GitHub e importe na Vercel, com preset Next.js.
2. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` nas variáveis seguras da Vercel nos ambientes desejados. A senha inicial é necessária somente no processo do seed, não no runtime da Vercel.
3. Aplique a migration e execute o seed antes do uso. Configure em Authentication → URL Configuration a URL HTTPS final como Site URL.
4. Publique e valide login, presentes e revelação em dois perfis. Use HTTPS; não ative cache compartilhado nas rotas autenticadas.

Publicação, criação do projeto Supabase e fornecimento dos segredos dependem do organizador. O código não contém credenciais e não provisiona serviços externos automaticamente.

## Preenchimento automático de presentes por link

Execute também `supabase/migrations/003_product_metadata.sql` uma vez no SQL Editor antes de publicar esta funcionalidade. Ela adiciona foto, preço, moeda e data de consulta como campos opcionais; preserva presentes existentes e RLS.

Cole um link no campo do presente: após uma pequena pausa, o formulário pede ao servidor uma prévia baseada em JSON-LD (`Product`/`Offer`), Open Graph e seletores do produto. Ao confirmar o cadastro ou a edição, o servidor aguarda a extração necessária e grava os dados encontrados em `gift_items`, junto do nome e link. Mesmo se o formulário ainda não tiver recebido a prévia, a gravação faz a busca. Confira e ajuste o nome; é possível remover foto/preço explicitamente e cadastrar manualmente. O preço é uma referência da consulta, sem garantia de estoque, frete, descontos, parcelamento ou atualização posterior.

**Não existe dependência de Codex, ChatGPT ou qualquer IA em execução.** A extração é código TypeScript com Cheerio dentro do próprio Next.js. Não requer chave de IA, extensão no navegador ou API paga.

Lojas aceitas: Amazon Brasil/EUA, Mercado Livre Brasil, Magalu, KaBuM!, Americanas, Shopee Brasil, AliExpress, Renner, Havaianas e Track&Field (`tf.com.br`). As últimas usam os metadados padrão fornecidos pela página; microdados de produto e seletores de nome, preço e imagem do VTEX também são reconhecidos. Links curtos só funcionam se seus redirecionamentos permanecerem nos domínios permitidos. Para outras lojas, o link e o nome continuam podendo ser salvos manualmente; ampliar a leitura de páginas exige revisar `shopHosts` em `lib/product.ts`.

Algumas lojas bloqueiam consultas de servidores ou entregam dados apenas por JavaScript. Nesses casos a aplicação informa a indisponibilidade, sem inventar nome, foto ou preço. Não executamos JavaScript da loja nem contornamos captchas. Para uma integração comercial com maior garantia, a alternativa é avaliar as APIs oficiais de afiliados da Amazon e do Mercado Livre, que podem exigir credenciamento e credenciais próprias; não são necessárias para este modo de metadados.

As consultas exigem sessão e participante ativo; têm limite de frequência por usuário/instância, timeout de 10 segundos, corpo de no máximo 2 MB e até quatro redirecionamentos. Não enviam cookies nem chaves Supabase às lojas. Para buscar HTML, apenas HTTPS e domínios aprovados são aceitos, inclusive após redirecionamento. As fotos podem vir de outros CDNs HTTPS públicos, sem uma lista fixa; URLs com credenciais, IPs literais, nomes locais e portas alternativas são rejeitadas. Imagens são carregadas diretamente pelo navegador, sem referrer, sem otimização/proxy de imagem no servidor, e têm fallback se indisponíveis. Nenhum HTML externo é renderizado na aplicação.

Quando nome ou preço não estão disponíveis, a extração tenta manter pelo menos a foto. A leitura inclui todas as imagens de Open Graph, Twitter Cards, `image_src`, `itemprop`, arrays/objetos de JSON-LD e imagens principais do produto. Metadados antigos com HTTP são normalizados para HTTPS. Até uma resposta HTTP de erro pode fornecer uma foto de prévia; nesse caso apenas a foto é usada, sem importar textos de erro ou preços. Uma página sem conteúdo de imagem continua podendo falhar, mesmo que WhatsApp possua uma prévia em cache.

Uma resposta parcial preserva o nome e o preço já informados; só salva ao confirmar a edição. Abrir o formulário de edição não consulta a loja automaticamente: a busca ocorre ao mudar o link, usar o botão de preenchimento ou salvar um item sem foto. A remoção explícita de foto/preço é respeitada na gravação. Se a loja não fornecer dados, o cadastro manual é preservado e a resposta informa a falha. Não há atualização automática dos registros de outros participantes.

As listas e o destaque da pessoa sorteada exibem exclusivamente os campos persistidos no banco. Não há `IntersectionObserver`, fila de consultas no navegador, botão de busca na lista nem endpoint `gift-preview`. Abrir cards, rolar ou atualizar a página não dispara extração de produtos. O cache temporário de metadados é somente no servidor, para evitar consultar duas vezes a mesma loja entre a prévia do formulário e a gravação; falhas não impedem uma nova tentativa ao salvar. Somente o dono pode criar ou editar seu presente, com validação de sessão e RLS.

Para Shopee Brasil, são aceitos links curtos `br.shp.ee`, `shope.ee` e `s.shopee.com.br`, além de URLs `/product/loja/item` e `-i.loja.item`. Links diretos são normalizados sem parâmetros de rastreamento. O servidor tenta também os dados públicos do item, conferindo os dois IDs antes de usar foto ou preço. A Shopee pode negar essa consulta; não há simulação de login, uso de cookies, assinatura forjada ou contorno de captcha. Sem uma resposta utilizável, a lista apresenta a falha em vez de prometer dados inexistentes.

Em redes restritas, libere os hosts necessários de `shopHosts`. Isso vale para o ambiente de desenvolvimento; a funcionalidade na Vercel roda no servidor da Vercel e não usa nem depende do ambiente Codex. Testes de parser usam HTML de teste, e os testes de prévia no navegador interceptam apenas a extração, sem salvar produtos de teste no banco real. Eles não comprovam disponibilidade contínua das lojas reais.
