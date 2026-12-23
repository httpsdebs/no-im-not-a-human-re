![Vigília Solar](assets/cover.svg)

# Vigília Solar

O sol derreteu as antenas da Serra do Vidro. À noite, o solo devolve as vozes que o rádio perdeu. Você tem sete dias para transmitir cinco acordes e guiar o resgate.

## Jogar

Abra o jogo em um navegador com WebGL2. Para jogar no computador, execute `python3 -m http.server 8000 --bind 127.0.0.1` na raiz do projeto e abra [a página local](http://127.0.0.1:8000/).

1. Inicie a vigília e acompanhe o boletim da TV. Clique na fala para concluir a leitura. A opção de reduzir movimento do dispositivo também desativa a digitação e os clarões.
2. Escolha um cômodo, converse com um morador e compare Eco, Fôlego, Pulso, Voz, Sombra e Câmera de Aura. Cada exame novo custa um ponto de energia. Releituras são gratuitas. Calor, lesões e medo podem causar falsos positivos.
3. Reúna dois moradores e reserve um ponto de energia para transmitir um acorde por dia. Clique na garrafa de Kombucha para guardar um registro manual. As decisões também são salvas automaticamente no navegador.
4. Quando ouvir as batidas, olhe pelo olho mágico e faça ao menos uma pergunta antes de abrir a porta ou mandar a pessoa embora.
5. Um Visitante espera. Dois ou mais atacam durante a madrugada, salvo se o gato estiver de vigia. A ração protege por uma noite. Se os Visitantes superarem os humanos, a casa cai. Eliminar dois inocentes leva ao julgamento de Miro.
6. Após a sétima noite, a ocupação da casa e os acordes enviados decidem o desfecho. Consulte o relatório nos créditos para revelar as identidades.

## Trilha do computador

O jogo tenta abrir `trilha_manifest.json` na raiz. O arquivo contém uma lista JSON de nomes, por exemplo `["02 abertura.mp3", "04 casa.mp3"]`. Coloque as músicas correspondentes em `trilha/`. O navegador libera o áudio após a primeira interação. A faixa de cada cena é carregada sob demanda.

Sem manifesto, a síntese cria a ambiência. Use **Pasta de trilha** para selecionar arquivos do dispositivo com prefixos de 02 a 34. A seleção vale apenas para a sessão. O repositório ignora o manifesto, a pasta de áudio e o link simbólico de mesmo nome.

## Inspetor

Pressione F2 ou use **DEV / RE** durante a partida. O inspetor mostra a semente, as probabilidades e o fluxo de estados. Permite restaurar o registro manual, importar e exportar a sequência de decisões ou iniciar outra partida com a mesma semente.

## Testes

Use Node.js 22.18 ou mais recente. Os testes de interface simulam eventos, dimensões e operações do canvas. A inspeção visual requer um navegador.

```sh
node tests/engine.mjs
node tests/interface.mjs 1280 800
node tests/interface.mjs 375 812
node tests/audio.mjs
```

Com as 33 faixas instaladas, execute também `node tests/audio.mjs --local`.

## Autoria

Deborah Silvério · [httpsdebs](https://github.com/httpsdebs)
