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

- **Sorridente** (básico): criatura de tinta magra, cabeça enorme e sorriso que nunca some. Corre até você e golpeia com os braços compridos. Aparecem quando você pega o revólver; limpou a sala, vem outra leva. Morre com 4 tiros: a cabeça estoura em tinta, que mancha o chão, e o corpo fica dando espasmos. A rolada desvia dos golpes.
- Sua vida são as 6 velinhas no canto inferior esquerdo.

## Pastas

- `sala-teste/`: protótipo jogável (HTML + JavaScript, sem dependências)
- `coveiro/`: sprites do protagonista, o Coveiro-Vela (16 direções, 16 quadros por animação)
- `inimigos/`: sprites dos inimigos (16 direções; lado oeste espelhado do leste)
- `itens/`: ícones de itens

Depois de trocar sprites, rode `sala-teste/gerar-dados.ps1` para atualizar `sala-teste/sprites-data.js`.
