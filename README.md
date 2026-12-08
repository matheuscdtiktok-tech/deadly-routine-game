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
- **F3:** debug

## Inimigos

- **The Grinner**: alto e magro, de fraque, gravata-borboleta vermelha e um sorriso que nunca sai do rosto. Anda devagar até você; de vez em quando saca uma pistola, dispara uma bala de tinta e cai na gargalhada. Se você chegar perto demais, golpeia com os braços. Aparece quando você pega o revólver, e a **tecla 0** chama outro. Morre com 6 tiros, de um de dois jeitos:
  - a cabeça estoura em tinta para todo lado, o corpo cai e dá vários espasmos (tiro na cabeça sempre dá essa);
  - um braço é arrancado e sai voando pela sala, o corpo cai vazando uma poça de tinta e dá espasmos leves.
  A rolada atravessa as balas dele.
  Sons em `sons/grinner/`: `tiro1-2` no disparo, `risada1-2` na gargalhada (a animação da risada dura o som inteiro), `dano1-3` ("a!") quando leva um tiro que não mata, `morte1-2` na morte da cabeça e `fala1-2` só na morte do braço, no quadro em que ele é arrancado. (O antigo Sorridente continua em `inimigos/sorridente` e `sala-teste/inimigo.js`, fora do jogo.)
- Sua vida são as 6 velinhas no canto inferior esquerdo.

## Sons do revólver

Sintetizados na hora em `sala-teste/sons.js` (Web Audio, sem arquivos): tiro com eco de sala, "click" seco sem bala, recarga (tambor abre, balas entram, fecha e engatilha), cápsulas de latão tilintando a cada quique no chão e o revólver sendo engatilhado quando você o pega. Para trocar por gravações, basta tocar os arquivos no lugar de `sfx(...)`.

## Pastas

- `sala-teste/`: protótipo jogável (HTML + JavaScript, sem dependências)
- `coveiro/`: sprites do protagonista, o Coveiro-Vela (16 direções, 16 quadros por animação)
- `inimigos/`: sprites dos inimigos (16 direções; lado oeste espelhado do leste)
- `itens/`: ícones de itens

Depois de trocar sprites, rode `sala-teste/gerar-dados.ps1` para atualizar `sala-teste/sprites-data.js` e depois `sala-teste/empacotar.ps1`, que junta cada animação numa folha só (`folha.png` na pasta dela) e gera `sala-teste/folhas.js`. O jogo carrega só as folhas (~24 arquivos em vez de ~4500 PNGs soltos, que faziam o GitHub Pages bloquear o site com "Rate limit exceeded"); sem a folha ele volta para os PNGs soltos.
