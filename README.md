# RecipeNator

Plataforma gastronômica: descubra, publique e organize receitas. **Explore. Prepare. Compartilhe.**

Stack: React + TypeScript + Vite + Tailwind CSS (client) · Node.js + Express + MongoDB/Mongoose + Zod (server).

## Como rodar

O projeto tem duas partes que precisam estar ligadas ao mesmo tempo: o **servidor** (API, porta 4000) e o **site**
(porta 5173). O site é sempre aberto em `http://localhost:5173`.

### Com um comando só (na pasta do projeto)

```bash
cp server/.env.example server/.env   # só na primeira vez; preencha MONGODB_URI e JWT_SECRET
npm run install:all                  # só na primeira vez: instala tudo
npm run dev                          # liga servidor e site juntos
```

Para parar, Ctrl+C. Outros atalhos na raiz: `npm run seed`, `npm run photos`, `npm run import:mealdb -- --limit 10`.

### Ou em dois terminais

```bash
cd server && npm install && npm run dev    # http://localhost:4000/api/health
cd client && npm install && npm run dev    # http://localhost:5173
```

## Receitas da casa e destaques

- O site já nasce com receitas: 14 receitas em português (`server/src/data/curatedRecipes.ts`) entram no banco
  sozinhas quando o servidor inicia. Rodar de novo só atualiza o texto; não mexe em foto, destaque nem avaliações.
- Para carregar manualmente: `npm run seed` (em `server/`). Para desligar a carga automática: `SEED_CURATED=false` no `.env`.
- As 8 marcadas com `featured: true` formam a seção **Escolhas do RecipeNator** na Home (ordem em `featuredOrder`)
  e a lista `/recipes?featured=true`. A API aceita `?featured=true|false` e `?sort=title|recent|featured`.
- Receitas sem foto mostram um prato ilustrado (verde só para vegetarianas e veganas).
- Explicação do Cloudinary em linguagem simples: `docs/cloudinary.md`.
- Fotos reais para as receitas da casa (Pixabay + Cloudinary): `npm run photos`, veja `docs/fotos.md`.

## Coleções e compartilhamento

- `/collections` (exige login): crie coleções pessoais ("Jantares de semana", "Para o Natal") e abra cada uma em `/collections/:id`
  para renomear, excluir ou remover receitas. Limites: 30 coleções por pessoa e 200 receitas por coleção.
- Na página da receita: **Salvar em coleção** (marca e desmarca coleções, ou cria uma nova na hora) e **Compartilhar**
  (copiar link, WhatsApp, menu de compartilhamento do aparelho e impressão).
- API: `GET/POST /api/collections`, `GET/PATCH/DELETE /api/collections/:id`, `POST /api/collections/:id/recipes`,
  `DELETE /api/collections/:id/recipes/:recipeId`.

## Calculadora de custos

- **Meus preços** (`/costs`, exige login): cadastre quanto você paga por ingrediente em cada loja (preço, tamanho da embalagem e unidade).
  O site calcula o preço por kg, litro ou unidade. Salvar de novo o mesmo ingrediente na mesma loja atualiza o preço. Limite de 300 preços.
- **Na página da receita:** "Custo estimado" com total, custo por porção (acompanha o ajuste de porções), comparação entre lojas,
  detalhe por ingrediente com "Informar preço" na hora, e margem de lucro (preço sugerido = custo por porção x (1 + margem)).
- O site não traz preços prontos, porque eles variam por região e por loja: a conta usa só os preços que você cadastrou.
- Como combina ingrediente e preço: pelo nome (ignora acentos e plural; vale o nome mais específico, "leite condensado" antes de "leite").
  Quantidade em xícara ou colher é convertida em peso pela densidade média (`client/src/utils/units.ts`). Ingredientes usados em
  unidades (ovos, latas) pedem preço por unidade; "a gosto" não entra na conta.
- **Custo do cardápio semanal:** no planejador (`/meal-planner`) e na lista de compras (`/shopping-list`), o bloco "Custo do cardápio"
  soma as receitas da semana nas porções escolhidas: total, média por porção, comparação entre lojas e custo por dia e por receita.
  Lista os ingredientes que ainda estão sem preço.
- API (login obrigatório): `GET/POST /api/prices`, `DELETE /api/prices/:id`.

## Conversão de unidades e substituições (página da receita)

- **Medidas:** alterna entre "Da receita", "Gramas e ml" e "Xícaras e colheres" (`client/src/utils/units.ts`). Entende português e inglês
  (xícara, colher de sopa/chá, cup, tbsp, tsp, oz, lb, ml, g, kg). Para converter volume em peso usa a densidade média de cada
  ingrediente (farinha, açúcar, manteiga etc.); o símbolo ≈ marca esses valores. Se não houver número, unidade conhecida ou
  densidade, a medida original é mantida.
- **Trocar este ingrediente:** sugestões de substituição com etiquetas (vegano, sem lactose, sem glúten, sem ovo, sem álcool),
  em `client/src/utils/substitutions.ts`. Para incluir mais, acrescente uma entrada na lista `ENTRIES`.

## Busca por ingredientes

- A barra da Home ("Tenho frango, arroz e tomate…") leva a `/search?ingredients=...`, que lista as receitas ordenadas pelos
  ingredientes que você já tem e mostra quantos itens faltam. Sal, água, óleo, azeite e pimenta não contam como faltando.
- API: `GET /api/recipes/by-ingredients?items=frango,arroz,tomate`. Ignora acentos e maiúsculas e aceita plural.
- Funciona melhor com as receitas em português (da casa e de usuários). As importadas da TheMealDB estão em inglês.

## Informação nutricional

- Na página da receita, o bloco "Informação nutricional" mostra calorias, proteínas, carboidratos, gorduras, fibras, açúcares e sódio,
  por porção ou da receita toda, e acompanha o ajuste de porções. São sempre estimativas, não orientação médica.
- Fonte: USDA FoodData Central (domínio público). O servidor traduz o ingrediente para o termo da USDA
  (`server/src/data/foodQueries.ts`), consulta uma vez e guarda no MongoDB (coleção `foods`), então as próximas leituras não chamam a USDA.
- Chave gratuita (opcional) em fdc.nal.usda.gov/api-key-signup, em `USDA_API_KEY` no `server/.env`. Vazia usa a chave de teste, com limite baixo.
- Quantidades viram gramas pela conversão de `client/src/utils/units.ts` e por pesos médios de itens contados em unidades
  (ovo, cenoura, dente de alho, lata) em `client/src/utils/nutrition.ts`. Água entra como zero.
  Ingredientes sem dados ou sem quantidade ("a gosto") ficam de fora, e o site lista quais.
- API: `POST /api/nutrition/lookup` com `{ "names": ["Arroz"], "lang": "pt" }`.

## Painel de administração e denúncias

- **Virar admin:** crie a conta no site e rode, em `server/`: `npm run make-admin -- seu@email.com` (com `--remove` para tirar).
  Depois de entrar, aparece o link **Admin** no topo (`/admin`). O servidor confere o papel no banco em toda chamada de `/api/admin`.
- **Denúncias:** quem está logado vê "Denunciar esta receita" e "Denunciar comentário" (motivo + detalhes). Denunciar duas vezes a mesma coisa
  não cria duplicata. No painel: remover o comentário, ocultar a receita, marcar como resolvida, descartar ou reabrir.
- **Receitas:** busca por título e filtros (de usuários, ocultas, sem foto, em destaque). Ocultar tira do site (lista, busca, explorar,
  favoritos e coleções) sem apagar; destacar entra em "Escolhas do RecipeNator"; apagar só vale para receitas de usuários.
- **Trocar foto:** informe o endereço https da imagem (e o crédito); o Cloudinary copia para a sua conta. Use só fotos que você pode usar.
- API: `POST /api/reports` (login) e, só para admin, `GET /api/admin/stats`, `GET|PATCH /api/admin/reports`,
  `DELETE /api/admin/reviews/:id`, `GET|PATCH|DELETE /api/admin/recipes`, `POST /api/admin/recipes/:id/photo`.

## Tempo de preparo e recomendações

- **Tempo de preparo:** cada receita pode ter o campo `prepMinutes` (tempo total estimado). As 14 da casa já vêm com tempo
  (`minutes` em `server/src/data/curatedRecipes.ts`, estimativas minhas: revise se quiser); em receitas de usuários é um campo opcional no
  formulário. A biblioteca filtra por "Até 15 / 30 / 60 min" (`/recipes?time=30`, API `?maxMinutes=30`) e o atalho da Home usa esse filtro.
  Receitas sem tempo informado (as importadas da TheMealDB) não aparecem quando o filtro está ligado.
- **Você também pode gostar:** na página da receita, até 4 parecidas. `GET /api/recipes/:slug/similar`.
- **Para você:** na Home, para quem está logado, até 8 sugestões a partir das receitas favoritas e das avaliadas com 4 ou 5.
  `GET /api/recipes/recommended` (login). Sem favoritos nem avaliações, o bloco não aparece.
- Como funciona (`server/src/services/recommend.ts`, sem IA): compara categoria, culinária, hashtags, estilo vegetariano/vegano e
  palavras dos ingredientes (ignora sal, água, óleo, azeite, pimenta, açúcar), com um pequeno peso para receitas bem avaliadas.
  Receitas ocultas nunca são sugeridas. Cada card mostra o motivo ("mesma categoria · ingredientes parecidos").

## Modo de preparo guiado

- Na página da receita, **Cozinhar passo a passo** abre uma tela cheia com um passo por vez (letra grande, barra de progresso,
  botões Anterior/Próximo e setas do teclado; Esc sai). O botão **Ingredientes** mostra a lista já com as porções e medidas escolhidas.
- Quando o passo cita um tempo ("asse por 40 minutos", "10 a 15 min", "meia hora"), aparece um **temporizador** com Iniciar, Pausar e Zerar;
  ao acabar toca um aviso e vibra no celular. Em faixas ("10 a 15 min") usa o menor tempo. A tela fica acesa enquanto o modo está aberto,
  nos navegadores que permitem. A leitura dos tempos está em `client/src/utils/stepTimer.ts`.

## Fiz essa receita!

- Na página da receita (antes das avaliações), a pessoa logada marca **Eu fiz!** com uma foto opcional do prato e um comentário de até 300
  caracteres. Uma marcação por pessoa em cada receita; dá para editar ou desfazer. A galeria mostra as 24 mais recentes com foto e o total de pessoas que fizeram.
- A foto sai pelo mesmo upload assinado do Cloudinary (JPG, PNG ou WebP, até 5 MB), e o servidor só aceita fotos que estejam na sua conta.
  Sem Cloudinary ligado, o campo de foto some e a marcação funciona só com o comentário.
- Moderação: cada foto de outra pessoa tem **Denunciar**; no painel de admin a denúncia mostra a foto e o botão **Remover envio**.
  Apagar uma receita de usuário também apaga os envios dela.
- API: `GET /api/recipes/:slug/cooks` (público), `PUT` e `DELETE` (login), e `DELETE /api/admin/cooks/:id` (admin).

## Minha despensa

- `/pantry` (exige login, link **Despensa** no topo): cadastre o que tem em casa, com quantidade (texto livre) e validade opcionais.
  Limite de 200 itens; cadastrar de novo o mesmo ingrediente atualiza o item.
- Itens com validade aparecem primeiro os que vencem antes, com aviso ("Vence amanhã", "Venceu há 3 dias"); até 7 dias é "vence logo".
- **Receitas com o que você tem:** usa a mesma busca por ingredientes (mostra o que você tem e quantos itens faltam). Dá para alternar
  entre "Tudo da despensa" e "Só o que vence logo". Itens vencidos não entram na busca, que usa até 25 itens.
- Na página `/search?ingredients=...` aparece o atalho "Usar os ingredientes da minha despensa".
- API (login obrigatório): `GET/POST /api/pantry`, `DELETE /api/pantry/:id`. A busca `by-ingredients` agora aceita até 25 ingredientes.
- Ainda não há alertas por e-mail ou notificação de vencimento (o documento trata isso como evolução futura).

## Receitas da TheMealDB (API gratuita)

Com a API e o MongoDB rodando, importe algumas receitas por categoria:

```bash
cd server
npm run import:mealdb -- --limit 5      # 5 por categoria
npm run import:mealdb -- --limit 3 --category Vegan
```

Depois: `GET /api/recipes`, `/api/recipes?category=massas-e-pizzas&diet=vegetariana&q=tomate`,
`/api/recipes/:slug` e `/api/categories`.

Observações:
- A chave gratuita (`1`) da TheMealDB é para desenvolvimento e estudo. Antes de publicar de forma
  aberta, confira os termos em https://themealdb.com/documentation.
- As receitas importadas estão **em inglês** (`language: "en"`); categorias e culinárias já são mapeadas
  para o português (`server/src/config/categories.ts`).
- As fotos são usadas pela URL da origem (não copiadas para o Cloudinary).

## Contas e login

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- Senhas com hash (bcrypt) e sessão em cookie `httpOnly` (7 dias); o JavaScript da página não lê o token.
- Tentativas de login/cadastro limitadas a 20 a cada 15 minutos por IP.
- Em produção com site e API em domínios diferentes, será preciso ajustar o cookie (`sameSite`) e o CORS.
- Para proteger uma página no site, envolva-a em `<ProtectedRoute>`; para proteger uma rota da API, use `requireAuth`.

## Favoritos e publicação de receitas

- `GET /api/favorites`, `POST /api/favorites/:recipeId`, `DELETE /api/favorites/:recipeId` (exigem login).
- `POST /api/recipes` publica uma receita (exige login, limite de 20 por hora por IP). Sem foto por enquanto:
  o upload entra com o Cloudinary.
- No site: `/favorites` e `/create-recipe` (ambas protegidas), coração nos cards e na página da receita.

## Fotos das receitas (Cloudinary)

- Opcional: crie uma conta gratuita em cloudinary.com e preencha `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` e
  `CLOUDINARY_API_SECRET` no `server/.env`. Sem isso, o campo de foto some do formulário.
- O navegador envia a foto direto ao Cloudinary com uma assinatura temporária gerada em `GET /api/uploads/signature`
  (exige login; só JPG, PNG e WebP na pasta `recipenator/recipes`). O segredo nunca sai do servidor.
- `POST /api/recipes` só aceita fotos que estejam na sua conta do Cloudinary.
- Nos cards e na página, as fotos são servidas recortadas e otimizadas pelo próprio Cloudinary.

## Explorar

- `GET /api/discover` devolve culinárias e hashtags mais usadas (com contagem); `GET /api/recipes` aceita
  também `cuisine` e `tag`.
- Site: `/discover` (atalhos de estilo e categoria, culinárias do mundo, hashtags em alta) leva à biblioteca
  já filtrada.

## Planejador e lista de compras

- `GET/PUT /api/meal-plan?week=AAAA-MM-DD` (exigem login; a semana é identificada pela data da segunda-feira).
- Site: `/meal-planner` (7 dias x café, almoço e jantar, porções por receita, salva sozinho) e
  `/shopping-list` (soma os ingredientes do plano, marca itens comprados, copia e imprime).
- Quantidades só são somadas quando a unidade é a mesma; as receitas importadas trazem medidas em inglês.

## Avaliações e comentários

- `GET /api/recipes/:slug/reviews` (público), `PUT` (cria ou atualiza a sua avaliação) e `DELETE` (remove a sua), os dois últimos com login.
- Uma avaliação por usuário em cada receita (nota de 1 a 5 e comentário opcional).
- A média e a quantidade ficam guardadas na própria receita e aparecem nos cards.

## Calendário gastronômico

- Página `/calendar` (grade do mês + datas) e as 3 próximas datas na Home.
- Dados em `client/src/data/events.ts` (2026 a jun/2027). Datas móveis já estão resolvidas; revise a lista a cada ano.
  Mais adiante, a ideia é mover para o banco com um painel de admin.

## Identidade visual

- Cores definidas em `client/tailwind.config.js` (tomate, açafrão, páprica, café torrado, creme).
- **Verde (`herb`, `leaf`, `mint`) é reservado para vegetariano/vegano.** Não usar em outros contextos.
- Mascote: `client/public/mascot.png` (robô-chef). O nome aparece abaixo dele na Home, via `Wordmark`.
- Pratos ilustrados: `client/src/components/PlateIllustration.tsx` (até existir foto da receita).

## Estrutura

```
client/   React (páginas, componentes, dados de exemplo em src/data/sample.ts)
server/   Express (config, routes; health check em /api/health)
```

## Próximos passos (ordem do documento)

1. Autenticação e usuários (JWT + bcrypt)
2. CRUD de receitas, upload de fotos (Cloudinary), categorias e hashtags
3. Pesquisa, favoritos, comentários, planejador, lista de compras, calendário
