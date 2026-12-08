# DEADLY ROUTINE

Roguelike de tiro com visão de cima, no estilo dos desenhos animados Rubber Hose dos anos 1930, com um toque macabro.

**Jogar online:** https://matheuscdtiktok-tech.github.io/deadly-routine-game/

**Jogar no computador:** dê dois cliques em `JOGAR.bat`.

## Controles (sala de teste)

- **WASD / setas:** andar
- Encoste no **revólver** para pegá-lo
- **Botão direito (segurar):** mirar (dá para andar mirando)
- **Botão esquerdo:** atirar (parado ou correndo; correndo, o corpo fica virado para a mira)
- **R:** recarregar (atirar sem bala também recarrega)
- **Shift:** rolar (cambalhota na direção das setas; sem setas, para onde ele está virado)
- **Q:** lançar granada onde está a mira (precisa ter granadas: pegue no chão das salas)
- **E:** abrir baú ou porta de diamante (aparece um "E" em cima quando dá)
- **ESC ou P:** pausa (abre o menu; setas/W/S escolhem, Enter confirma, ou clique)
- **F3:** debug
- **9:** chama um Pavio · **8:** chama um Rádio · **0:** chama um Grinner · **7:** vai para a sala do chefe (teste)
- **M:** liga/desliga a música ambiente ("The Grinner's Grin", `sons/musica/`, baixinha e em loop; começa no primeiro clique ou tecla)

### No celular (tela na horizontal)

Os controles de toque ligam sozinhos no primeiro toque (`sala-teste/toque.js`), e o jogo tenta entrar em tela cheia, travado na horizontal. Com o celular em pé, aparece um aviso para girar.
- **Lado esquerdo da tela:** um analógico aparece onde o dedo encosta, para andar.
- **Lado direito:** outro analógico, para mirar. Empurrando até o fim, atira sem parar e recarrega sozinho quando o tambor esvazia.
- **ROLAR**, **GRANADA** (mostra quantas você tem) e **tocar no tambor** do revólver para recarregar.
- **ABRIR:** só aparece perto de um baú ou de uma porta de diamante.
- **II** (canto de cima à esquerda): pausa.

## Inimigos

- **The Grinner**: alto e magro, de fraque, gravata-borboleta vermelha e um sorriso que nunca sai do rosto. Anda devagar até você; de vez em quando saca uma pistola, dispara uma bala de tinta e cai na gargalhada. Se você chegar perto demais, golpeia com os braços. Aparece quando você pega o revólver, e a **tecla 0** chama outro. Morre com 6 tiros, de um de dois jeitos:
  - a cabeça estoura em tinta para todo lado, o corpo cai e dá vários espasmos (tiro na cabeça sempre dá essa);
  - um braço é arrancado e sai voando pela sala, o corpo cai vazando uma poça de tinta e dá espasmos leves.
  A rolada atravessa as balas dele.
  Sons em `sons/grinner/`: `tiro1-2` no disparo, `risada1-2` na gargalhada (a animação da risada dura o som inteiro), `dano1-3` ("a!") quando leva um tiro que não mata, `morte1-2` na morte da cabeça e `fala1-2` só na morte do braço, no quadro em que ele é arrancado. (O antigo Sorridente continua em `inimigos/sorridente` e `sala-teste/inimigo.js`, fora do jogo.)
- **O Pavio** (conceito provisório, desenhado no código até o PixelLab voltar): uma bomba de corda que anda, com pavio aceso, olhos de torta, sorriso de dentes, luvas brancas, sapatões e uma chave de dar corda nas costas.
  - Corre atrás de você, mais rápido que o Grinner.
  - Quando chega perto, acende de vez: pisca vermelho, incha, levanta os braços e explode em menos de 1 segundo. Dá para fugir ou rolar através da explosão.
  - Com 3 tiros ele explode na hora, onde estiver.
  - A explosão tira 2 velinhas, mata Grinners por perto e detona outros Pavios e barris em cadeia.
  - Da sala 2 em diante, mais ou menos 1 em cada 3 inimigos é um Pavio. Código em `sala-teste/bomba.js`.
- **O Rádio** (conceito provisório, desenhado no código): um rádio-capelinha de madeira dos anos 30.
  - O corpo: olhos de botão com pupila de torta, um dial no lugar do nariz, o alto-falante como boca sorrindo e uma antena com bolinha.
  - Pernas e braços de mangueira, luvas brancas e uma escopeta de dois canos.
  - Quase não sai do lugar: fica dançando a própria musiquinha, abafada como rádio AM, com notas ♪ saindo dele.
  - De tempos em tempos bombeia a escopeta ("chk-chk", é o aviso) e solta **4 chumbos de uma vez**, em leque.
  - Só atira quando te enxerga. Aguenta 7 tiros; explosões tiram 5.
  - Quando morre, se desmancha em estática, solta válvulas, botões e molas, e fica caído de lado na sala.
  - Código em `sala-teste/radio.js`.
- **O MORCEGÃO** (mini-chefe, conceito desenhado no código, `sala-teste/chefe.js`): aparece **sempre na sala 10**, a última da fase.
  - A sala 10 é uma arena grande com pilares, e ele aparece quando você entra nela.
  - É um morcego gigante orelhudo, com luvas brancas nas asas, olhos de torta e um sorrisão de presas pingando ácido verde.
  - Tem **2 barras de vida, uma sobre a outra**, embaixo da tela: a verde e depois a vermelha. São 30 tiros cada; explosões tiram 5.
  - **Investida:** ele se encolhe, uma linha vermelha mostra o caminho e ele se joga reto, batendo na parede.
  - **Pisada:** sobe alto (um círculo vermelho marca onde vai cair), despenca, faz um tremor em volta e derruba **pedras do teto**. A sombra de cada pedra cresce antes de ela cair.
  - **Ácido:** cospe um leque de jatos e bolhas que viram **poças de ácido** no chão.
  - **Quando sobra só a 2ª barra:** urra, fica **VERMELHO** e mais agressivo. Fica mais rápido, ataca mais seguido, faz 3 investidas em sequência, cospe mais, derruba mais pedras e ganha um ataque novo: gira no meio da arena **cuspindo ácido em espiral**.
  - Ao morrer, despenca girando e deixa 2 velas de vida. **Matar o Morcegão termina o jogo:** aparece a tela **VOCÊ VENCEU!** com os diamantes que você pegou, os inimigos derrotados e o tempo. Clique, toque ou aperte Enter para jogar de novo.
- **O MÍMICO** (conceito desenhado no código, `sala-teste/baus.js`): **10% dos baús** comuns são mímicos.
  - Parece um baú igualzinho; o único aviso é que, de vez em quando, ele estremece sozinho.
  - Ao abrir, ele se levanta: um monstro alto, com o baú como cabeça, pernas e braços de mangueira, luvas brancas e sapatões. A tampa vira uma bocarra com dentes, língua pendurada e olhos de desenho animado.
  - Ataca **corpo a corpo**: vem andando e mastigando o ar, se encolhe de boca escancarada (o aviso) e dá um **bote mordendo** (1 velinha).
  - Aguenta 14 tiros; explosões tiram 5. Conta como inimigo da sala e, ao morrer, solta uma vela e granadas.
- Os inimigos começam **dormindo** na câmara deles (Zzz, olhos fechados) e acordam quando te veem, quando você chega perto ou quando levam um tiro.
- Sua vida são as 6 velinhas no canto inferior esquerdo.

## Itens

Provisórios, desenhados no código (`sala-teste/itens.js`). Algumas salas têm:
- **Vela num pires:** devolve 2 velinhas de vida (não pega com a vida cheia).
- **Granadas de abacaxi:** +2 no bolso (máximo 6, contador ao lado do tambor do revólver). A tecla **Q** lança uma onde está a mira, até 400 px. Ela voa em arco, quica nas paredes e obstáculos e explode depois de ~1,4 s. Se estiver perto, você também se machuca (1 velinha). A primeira sala sempre tem granadas.
- **Barril explosivo:** é o barril vermelho com caveira e "PERIGO", que aparece em quase metade das câmaras. Com 2 tiros ele explode (furado, solta fumaça antes). Também explode com outras explosões, em cadeia. Some da sala depois.

## Armadilhas

Da sala 3 em diante aparecem armadilhas ao acaso, cada vez mais numerosas (`sala-teste/armadilhas.js`, provisórias):
- **Espinhos:** placas de ferro no chão. As pontas tremem e fazem "tic-tic" (aviso), depois saltam para fora por quase 1 segundo.
- **Serras:** uma lâmina girando que corre num trilho, de um lado para o outro (na horizontal ou na vertical), soltando faíscas. Fica mais rápida nas salas mais fundas.

Cada uma tira 1 velinha, e a rolada passa por elas sem dano. Nunca aparecem na câmara da chegada nem na arena do chefe.

## Baús e portas de diamante

Código em `sala-teste/baus.js` (desenhos provisórios):
- **Baú:** no máximo **um por sala**, e nem toda sala tem. Chegue perto e aperte **E** (no celular, **ABRIR**). Dentro há velas de vida e granadas, que pulam para fora.
- **Baú da emboscada:** alguns baús ficam **acorrentados**, com cadeado vermelho, numa câmara sem inimigos.
  - Quando você entra nessa câmara, **grades de ferro sobem** nas passagens (a porta se fecha atrás de você) e aparece uma **horda de 2 a 4 inimigos**, já acordados.
  - O baú só destranca quando todos morrem; as grades descem junto. Esse baú vem mais cheio.
  - Se você morrer no meio, as grades abaixam e a emboscada arma de novo.
- **Porta de diamante:** algumas salas têm, na parede de uma câmara, uma **porta de pedra com o ícone de um diamante** de uma cor (sempre de um diamante de uma sala anterior).
  - Ela só abre (E) se você já pegou **aquele** diamante; sem ele, aparece "precisa: rubi" (ou a cor que for).
  - Atrás dela fica uma **salinha secreta**: pequena, sem inimigos e sem armadilhas, e **sempre com um baú dourado** cheio. Ela fica no escuro, e fora do minimapa, até a porta abrir.
  - A salinha não conta como sala da fase.
- No minimapa aparecem os baús fechados (vermelho = trancado) e a porta de diamante, na cor do diamante.

## Fases e diamantes

Por enquanto só existe a fase de teste, **O PORÃO DO TEATRO**, com **10 salas** (as salinhas de diamante não contam). A sala 10 é a arena do **Morcegão**, e matar ele completa o jogo.

Os **diamantes** são os colecionáveis (`sala-teste/diamantes.js`, desenhados em código por enquanto):
- Cada fase tem **7**, um de cada cor: rubi, âmbar, topázio, esmeralda, água-marinha, safira e ametista.
- Eles são sorteados ao acaso pelas salas 1 a 9, **no máximo um por sala**. Nem toda sala tem, e a sala do chefe nunca tem.
- Ficam escondidos em cantos e câmaras longe da entrada, girando, brilhando e soltando faíscas.
- Ao pegar um, toca um arpejo de cristal e aparece no alto da tela a fileira dos 7.
- Sair da sala sem pegar o diamante dela = perdeu aquele.

## Menu de pausa

Inspirado no layout de menus de pausa de plataforma 3D dos anos 2000, mas com cara de cartaz dos anos 30 (`sala-teste/menu.js`):
- um anel de madeira vermelha com frisos de latão;
- **em cima:** o nome da fase numa faixa, com "FASE 1 · SALA x/10";
- **no meio:** a imagem conceito da fase num medalhão. Por enquanto é o conceito do Grinner no palco, `inimigos/grinner/conceito_v2_x4.png`;
- **à direita:** as 7 silhuetas de diamante. As que você já pegou aparecem coloridas, girando;
- **à esquerda:** velinhas de vida, granadas e inimigos derrotados;
- **embaixo:** CONTINUAR, MÚSICA, TELA CHEIA e RECOMEÇAR, com uma luva branca apontando a opção.

Com o menu aberto, o jogo congela. Ele também pausa sozinho quando você troca de aba ou de aplicativo.

## Salas (mini-dungeons)

Cada sala é uma pequena dungeon sorteada na hora, inclusive a primeira, então cada jogada é diferente:
- **formato:**
  - várias **câmaras** de tamanhos sorteados, ligadas por **corredores** largos (às vezes em cotovelo);
  - as câmaras ficam numa grade de 2×1 até 3×2 (às vezes falta um canto e o mapa fica em L);
  - a sala 1 é pequena (2 a 4 câmaras) e as seguintes têm 4 a 6;
  - as ligações formam uma árvore aleatória, às vezes com um laço;
- **câmera:** segue você, adiantando um pouco para onde você mira;
- **minimapa:** fica no canto de cima e mostra você, os inimigos (vermelho escuro = dormindo) e a porta de saída (dourada quando abre). Quando a saída abre, uma seta "SAÍDA" na borda da tela aponta para ela. Quando faltam só 1 ou 2 inimigos, setas vermelhas mostram onde eles estão;
- **visual:**
  - cores (6 paletas, nunca a mesma da sala anterior) e piso (tábuas, ladrilho xadrez ou pedra);
  - paredes com papel de parede, rodapé e moldura;
  - quadros de retratos sorridentes nas paredes das câmaras;
- **obstáculos:** cada câmara tem seu tema (depósito, cemitério ou salão), com caixas, barris, caixões, fileiras de lápides, pilares e candelabros acesos;
- **portas:** você chega pela porta de baixo da câmara mais baixa. A saída fica na câmara mais longe da chegada;
- **inimigos:** cada câmara tem os seus, menos a da chegada.
  - Na sala 1, cada câmara tem 1, e eles aparecem quando você pega o revólver.
  - Depois, cada câmara tem até 4, e a quantidade cresce com o número da sala.
  - É uma mistura de Grinners, Pavios e Rádios.

O gerador sempre confere se dá para andar da entrada até a saída e por quase toda a dungeon; se não der, sorteia de novo. Paredes e obstáculos bloqueiam o jogador, os inimigos e as balas. Os inimigos contornam as paredes por uma grade de caminhos, atravessando os corredores, e só atiram quando enxergam você.

Quando todos os inimigos da dungeon morrem, a porta de saída se abre, rangendo e com luz vazando no chão. Entre por ela: a tela escurece e você chega na dungeon seguinte, cuja porta bate atrás de você. Se você morrer, os inimigos que faltavam voltam para as câmaras deles e a porta continua fechada. Código em `sala-teste/salas.js`.

## Sons do revólver

Sintetizados na hora em `sala-teste/sons.js` (Web Audio, sem arquivos), assim como o rangido e a batida das portas: tiro com eco de sala, "click" seco sem bala, recarga (tambor abre, balas entram, fecha e engatilha), cápsulas de latão tilintando a cada quique no chão e o revólver sendo engatilhado quando você o pega. Para trocar por gravações, basta tocar os arquivos no lugar de `sfx(...)`.

## Pastas

- `sala-teste/`: protótipo jogável (HTML + JavaScript, sem dependências)
- `coveiro/`: sprites do protagonista, o Coveiro-Vela (16 direções, 16 quadros por animação)
- `inimigos/`: sprites dos inimigos (16 direções; lado oeste espelhado do leste)
- `itens/`: ícones de itens

Depois de trocar sprites, rode `sala-teste/gerar-dados.ps1` para atualizar `sala-teste/sprites-data.js` e depois `sala-teste/empacotar.ps1`, que junta cada animação numa folha só (`folha.png` na pasta dela) e gera `sala-teste/folhas.js`. O jogo carrega só as folhas (~24 arquivos em vez de ~4500 PNGs soltos, que faziam o GitHub Pages bloquear o site com "Rate limit exceeded"); sem a folha ele volta para os PNGs soltos.
