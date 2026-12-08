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
- **F3:** debug
- **9:** chama um Pavio (teste)
- **M:** liga/desliga a música ambiente ("The Grinner's Grin", `sons/musica/`, baixinha e em loop; começa no primeiro clique ou tecla)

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
- Sua vida são as 6 velinhas no canto inferior esquerdo.

## Itens

Provisórios, desenhados no código (`sala-teste/itens.js`). Algumas salas têm:
- **Vela num pires:** devolve 2 velinhas de vida (não pega com a vida cheia).
- **Granadas de abacaxi:** +2 no bolso (máximo 6, contador ao lado do tambor do revólver). A tecla **Q** lança uma onde está a mira, até 400 px. Ela voa em arco, quica nas paredes e obstáculos e explode depois de ~1,4 s. Se estiver perto, você também se machuca (1 velinha). A primeira sala sempre tem granadas.
- **Barril explosivo:** é o barril vermelho com caveira e "PERIGO", que aparece em metade das salas. Com 2 tiros ele explode (furado, solta fumaça antes). Também explode com outras explosões, em cadeia. Some da sala depois.

## Salas

Toda sala é sorteada na hora, inclusive a primeira, então cada jogada é diferente:
- **tamanho:** de 18×11 a 34×17 células de 32 px;
- **visual:** cores (6 paletas, nunca a mesma da sala anterior), piso (tábuas, ladrilho xadrez ou pedra) e quadros de retratos sorridentes na parede;
- **paredes:** cantos fechados (salas em L ou T) e paredes internas, presas na lateral ou soltas no meio;
- **obstáculos:** cada sala tem um tema (depósito, cemitério ou salão), com caixas, barris, caixões, fileiras de lápides, pilares e candelabros acesos;
- **portas:** a de entrada e a de saída ficam em lugares diferentes;
- **inimigos:** a quantidade de Grinners cresce com o número da sala e é limitada pelo tamanho dela (até 8). Na sala 1, 1 ou 2 aparecem quando você pega o revólver.

O gerador sempre confere se dá para andar da entrada até a saída e por quase toda a sala; se não der, sorteia de novo. Obstáculos bloqueiam o jogador, os Grinners e as balas (as suas e as deles). Os Grinners contornam as paredes por uma grade de caminhos e só atiram quando enxergam você.

Quando todos os Grinners da sala morrem, a porta do fundo se abre (rangendo, com luz vazando no chão). Entre por ela: a tela escurece e você chega na sala seguinte pela porta de baixo, que bate atrás de você. Se você morrer, os Grinners que faltavam matar voltam e a porta continua fechada. Código em `sala-teste/salas.js`.

## Sons do revólver

Sintetizados na hora em `sala-teste/sons.js` (Web Audio, sem arquivos), assim como o rangido e a batida das portas: tiro com eco de sala, "click" seco sem bala, recarga (tambor abre, balas entram, fecha e engatilha), cápsulas de latão tilintando a cada quique no chão e o revólver sendo engatilhado quando você o pega. Para trocar por gravações, basta tocar os arquivos no lugar de `sfx(...)`.

## Pastas

- `sala-teste/`: protótipo jogável (HTML + JavaScript, sem dependências)
- `coveiro/`: sprites do protagonista, o Coveiro-Vela (16 direções, 16 quadros por animação)
- `inimigos/`: sprites dos inimigos (16 direções; lado oeste espelhado do leste)
- `itens/`: ícones de itens

Depois de trocar sprites, rode `sala-teste/gerar-dados.ps1` para atualizar `sala-teste/sprites-data.js` e depois `sala-teste/empacotar.ps1`, que junta cada animação numa folha só (`folha.png` na pasta dela) e gera `sala-teste/folhas.js`. O jogo carrega só as folhas (~24 arquivos em vez de ~4500 PNGs soltos, que faziam o GitHub Pages bloquear o site com "Rate limit exceeded"); sem a folha ele volta para os PNGs soltos.
