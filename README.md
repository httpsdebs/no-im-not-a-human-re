![Posto 9, Baía do Sal](assets/cover.svg)

# Posto 9 — Última balsa

O farol apagou e a água começou a repetir os nomes de quem ficou no cais. Em cinco noites, você precisa reunir quatro pessoas para puxar a âncora. A primeira candidata é Maíra, a faroleira. Ela sempre é humana. Use os exames nela para ver como uma pista pode enganar.

Este jogo original parte de uma pergunta inspirada em *No, I'm not a Human*, da Trioskaz. Quanto se pode concluir quando cada exame custa tempo e os sinais também aparecem em pessoas saudáveis? O elenco, os cálculos e os desfechos foram escritos para este estudo independente. Não houve acesso ao código do jogo de referência.

## Como jogar

Na raiz, execute `python3 -m http.server 8000` e abra http://localhost:8000. Os módulos rodam diretamente no navegador.

- Abra o olho mágico com O. Use 1 a 6 para examinar. Cada dupla divide três cargas. Clique na foto para consultar as anotações.
- Dois ecos a bordo no fechamento da noite abrem a comporta. O fusível de Otto protege a balsa na noite em que ele entra.
- Recusar deixa a pessoa no cais. Eliminar da fila significa isolamento. A corregedoria intervém no segundo isolamento injusto.
- Depois da terceira noite você pode aceitar o chamado das boias. Se continuar até a quinta, a tripulação decide entre a travessia e a deriva.

## Como conferir uma partida

Abra o inspetor com I. Ele revela as identidades. Anote a seed e exporte o JSON antes de testar uma decisão diferente. Para repetir do começo, informe a seed e reinicie. Para voltar ao ponto salvo, carregue o arquivo.

Em `stateMachine.js`, o gerador congruencial avança por multiplicação por 1664525 e soma de 1013904223, módulo 2³². Cada candidato, exceto Maíra, é um eco se o sorteio ficar abaixo de 0,43. Os dez sinais têm sorteios independentes condicionados à identidade. O boletim divulga dois por ciclo. A leitura de um save reconstrói a sequência a partir da seed e das ações válidas, ignorando alterações nos diagnósticos armazenados.

`main.js` liga os controles à máquina. `webglDither.js` desenha os rostos com funções de distância, separa os canais e quantiza a luz com uma matriz Bayer. A aura destaca uma sombra quando o décimo sinal está presente. Sem WebGL2 a capa substitui o retrato e os laudos continuam disponíveis.

## Som

Após o primeiro gesto, a síntese de `audioManager.js` sustenta a cena. Na gaveta de áudio, escolha uma cena e arraste uma faixa autorizada. O navegador decodifica o áudio em memória. A porta controla o filtro e a tensão altera a afinação.

Os cinco campos de `SOUNDTRACK_TRACKS` começam vazios. Ao informar um vídeo, o navegador carrega o player do YouTube. A síntese continua se a reprodução falhar. Um campo vazio restaura a síntese para aquela cena. As escolhas de áudio duram até recarregar a página.

Deborah Silvério · [httpsdebs](https://github.com/httpsdebs)
