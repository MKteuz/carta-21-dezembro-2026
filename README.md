# 21 dezembro 2026

Um caderno preto sobre uma escrivaninha de nogueira, à noite, com uma carta escrita à mão. A pessoa abre o caderno com um toque e folheia as páginas no próprio ritmo. Todas as páginas já estão escritas. No fim, o caderno se fecha e aparece a dedicatória.

Feito com React, Vite, Three.js, React Three Fiber, Drei, postprocessing, GSAP e Zustand.

## Rodar

```bash
npm install
npm run dev        # http://localhost:5173
```

## Publicar

```bash
npm run build      # gera a pasta dist/
npm run preview    # confere o build em http://localhost:4173
```

A pasta `dist/` é um site estático com caminhos relativos (`base: './'`). Pode ser hospedada em qualquer serviço:

- **Vercel / Netlify:** comando de build `npm run build`, pasta de saída `dist`.
- **GitHub Pages / Cloudflare Pages:** basta enviar o conteúdo de `dist/`.

## Como funciona

1. **Intro:** a câmera começa no alto, mostrando o quarto inteiro (mesa, cadeira, cama, tapete, luminária de chão e janela), e desce devagar até a mesa enquanto as duas frases aparecem, uma depois da outra. Um **↓** discreto aponta para o caderno. Arrastar o dedo ou o mouse olha em volta, dentro de limites naturais (a câmera nunca atravessa paredes, móveis ou a cama). A pinça ou a roda do mouse aproximam e afastam; aproximar até o fim abre o caderno.
2. **Abertura:** um toque ou clique no caderno (ou no ↓) abre a capa. A caneta vai para a mesa e a câmera se aproxima da página.
3. **Leitura:** nada vira sozinho. Para avançar ou voltar:
   - rolar o mouse ou o trackpad (uma página por gesto);
   - setas, Page Up/Down, espaço, Home e End;
   - arrastar a página com o dedo ou o mouse. A folha acompanha a mão, e ao soltar completa ou volta;
   - deslizar o dedo para cima (avançar) ou para baixo (voltar);
   - tocar na metade direita (avançar) ou esquerda (voltar);
   - usar as setas do rodapé (nos celulares, ficam nos cantos inferiores, ao alcance do polegar).

   No celular em pé, a câmera mostra uma página de cada vez. No celular deitado, a página aparece grande e é lida em duas metades (topo e pé), sem diminuir a letra.
4. **Controles do canto superior direito:**
   - **X** fecha a camada atual sem reiniciar: durante a leitura, a câmera recua e mostra o quarto com o caderno aberto na mesma página (↓, seta, Enter, rolar ou tocar voltam à página; Esc também alterna). Nessa vista também dá para arrastar para olhar o quarto e usar pinça ou roda para aproximar. No final, o X fecha a dedicatória e volta à última página.
   - **Início** (casinha) volta direto ao começo da experiência.
   - **Som**: liga e desliga o áudio; no computador, o volume aparece ao passar o mouse.
5. **Final:** depois da última página, o caderno se fecha, a câmera se afasta e aparece a mensagem final: *Feliz aniversário, fico 'Lisonjeado' por ter te conhecido.* A seta ‹ continua disponível para voltar.

A folha que vira é uma malha deformada a cada quadro: curvatura ao longo do papel, a ponta que sai na frente, um leve enrolamento na diagonal e a sombra projetada sobre a página de baixo. A posição da leitura é um único número contínuo, e tudo o que aparece na cena deriva dele. Por isso avançar, voltar e arrastar sempre se comportam do mesmo jeito.

A música de fundo é `public/assets/audio/musica.mp3` (Céu Laranja, versão instrumental), tocada em repetição. Ela entra suavemente no primeiro toque, clique ou tecla (nunca antes, como exigem os navegadores), pausa quando a aba fica oculta e obedece ao controle de volume e mudo no canto da tela; ao religar o som, continua de onde parou. Para trocar a música, basta substituir esse arquivo. Os sons do quarto, do papel e da capa são sintetizados na hora (WebAudio).

## Estrutura

```
src/
  data/letter.ts          texto da carta (literal), dedicatória, frases da intro e ilustrações
  letter/
    layout.ts             diagramação: dois perfis (computador e celular), paginação equilibrada, ilustrações
    pages.ts              desenha cada página em canvas (papel, pautas, tinta, ilustrações, guarda)
    assets.ts             carrega os recortes usados nas páginas
  core/
    story.ts              trilha de leitura (viradas, panorâmicas no celular, final)
    director.ts           intro, abertura, entrada (rolagem, teclado, arraste, toque)
    orbit.ts              olhar em volta (arrastar), zoom (pinça e roda) e seus limites
    store.ts              estado global (fase, qualidade, áudio)
  scene/
    Notebook.tsx          caderno: capa em couro, lombada, bloco de páginas, fita, elástico
    pageGeometry.ts       deformação física da folha
    Room.tsx              mesa, parede, janela, cortinas, quadros e a prateleira
    Bedroom.tsx           quarto: piso de madeira, teto, paredes laterais, cadeira, cama, tapete, luminária de chão
    Bookshelf.tsx         coleção Agatha Christie (volumes 3D individuais), suportes, luminária de quadro
    Lamp.tsx              abajur articulado (luz principal, única fonte de sombra)
    Daisies.tsx           vaso de cerâmica e margaridas
    Pen.tsx               caneta (corpo sextavado, ponta, refil, tampa e clipe)
    Props.tsx             relógio, xícara, cartas, botão, chave, frasco, foto
    CameraRig.tsx         câmera
    Effects.tsx           pós-processamento (AO, profundidade de campo, bloom, tone mapping)
  textures/pbr.ts         carregamento das texturas PBR
tools/gen_textures.py     gera as texturas PBR (madeira, couro, papel, parede, cerâmica…)
public/assets/tex/        texturas geradas (albedo, normal, rugosidade)
public/assets/cut/        recortes das colagens enviadas
```

## Texturas

As texturas da madeira, couro, papel, parede, cerâmica e tecido são geradas por `tools/gen_textures.py` (Python 3 com numpy e Pillow). Elas são contínuas (sem emenda) e já estão em `public/assets/tex/`. Só é preciso rodar o script de novo para mudar alguma:

```bash
python3 tools/gen_textures.py
```

## Personalizar

- **Texto:** fica em `src/data/letter.ts`, em blocos (`heading` para a abertura de cada parte, `p` para parágrafos, `signature` para a assinatura). Cada parte começa numa página nova, e a diagramação se refaz sozinha.
- **Ilustrações:** a lista `DOODLES` no mesmo arquivo define, para cada uma, o trecho após o qual aparece (`after`), o tipo (`tail`, ao fim da linha; `drop`, ao fim da linha ocupando também a linha de baixo; `block`, entre parágrafos), a altura em linhas e a rotação.

## Diagramação

A letra é a **Lora** (serifada, feita para leitura em tela, com acentos e pontuação bem desenhados), em tinta quase preta sobre papel marfim. As linhas têm alinhamento à esquerda com quebras equilibradas (sem rios de espaço e sem palavra sozinha na última linha), com respiro entre parágrafos e um pequeno ornamento sob o título de cada parte. As páginas têm número no pé.

A carta vira um fluxo de linhas. As páginas são cortadas por um cálculo de menor custo, que penaliza páginas com muito espaço vazio, parágrafos partidos entre páginas (nunca deixando uma ou duas linhas sozinhas) e ilustrações longe do seu parágrafo. Não há hifenização, e a letra nunca é reduzida para caber. São dois perfis:

- **computador e tablet:** 19 linhas por página, letra de 36 px na página;
- **celular (em pé ou deitado):** 16 linhas por página, letra de 44 px, margens menores, para ficar legível sem zoom.

Ao girar o aparelho ou redimensionar a janela, a diagramação e a trilha de leitura são refeitas, mantendo o ponto da leitura.
- **Pelúcia da máquina de garra:** hoje é um desenho original a nanquim. Para usar uma foto, coloque a imagem (PNG com fundo transparente) em `public/assets/custom/` e defina `PLUSH_IMAGE = './assets/custom/plush.png'` em `src/data/letter.ts`.

## Desempenho

- A qualidade se ajusta sozinha (alta, média ou baixa) conforme o aparelho e o FPS medido. Ela controla a resolução, as sombras, a oclusão de ambiente, a profundidade de campo e a resolução das páginas.
- Só as folhas próximas da página aberta recebem textura, e as vizinhas são preparadas antes de aparecer.
- Sem WebGL, aparece uma versão em papel com a carta completa.
- Há uma cópia da carta em texto para leitores de tela.
