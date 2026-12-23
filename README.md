![Vigília Solar](assets/cover.svg)

# Vigília Solar

Durante o dia, a radiação mantém a Serra do Vidro trancada em casa. À noite, o solo devolve as vozes que o rádio perdeu. Você tem sete dias para reunir uma equipe e transmitir cinco acordes de resgate.

## Jogar

Use um navegador moderno com WebGL2. Para executar localmente, rode `python3 -m http.server 8000` na raiz e abra [a página local](http://localhost:8000/).

1. Ouça o boletim, entre na casa e escolha um morador. Um exame novo custa um ponto de energia. O ponto de exclamação registra uma anomalia e o visto indica leitura normal. Releituras são gratuitas.
2. Mantenha dois moradores na casa para transmitir um acorde por dia. Reserve um ponto de energia. Iara e Nilo podem transmitir juntos a partir do segundo dia.
3. Interrogue cada pessoa antes de abrir a porta. Compare o relato com os sinais do boletim. Alimentar o gato protege a casa por uma noite.
4. Acompanhe o registro abaixo dos controles. Dois Visitantes podem atacar juntos. Se superarem os moradores humanos, tomam a casa. Eliminar dois inocentes encerra a partida.
5. Ao fim da sétima noite, os acordes e a ocupação da casa determinam o destino da equipe. Abra o relatório para conferir as identidades.

## Registros e trilha

Cada decisão atualiza o salvamento automático deste navegador. Novo jogo o substitui. Consumir Kombucha guarda um registro manual independente, recuperável no inspetor. Exporte o JSON antes de trocar de dispositivo. Para repetir a campanha, use a mesma semente. A importação reproduz as decisões registradas.

A ambiência é sintetizada no navegador. A gaveta de áudio aceita pastas e arquivos do dispositivo numerados de 02 a 34. A seleção vale durante a sessão e os arquivos ficam no dispositivo. Vincular um vídeo opcional carrega um reprodutor externo na cena correspondente e requer conexão.

## Autoria

Deborah Silvério · [httpsdebs](https://github.com/httpsdebs)

## Testes

Com Node.js 22.18 ou mais recente, execute `node tests/engine.mjs` e `node tests/interface.mjs`. O primeiro verifica as cinco rotas e os registros de partida. O segundo simula eventos do DOM sem medir a disposição visual.
