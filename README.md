![Vigília Solar](assets/cover.svg)

# Vigília Solar

De dia, o asfalto derrete. À noite, os Visitantes saem do solo imitando os sobreviventes. Mantenha a casa segura até a manhã do oitavo dia.

## Lanterna e movimento

Mova o mouse ou deslize o dedo sobre a cena para iluminar o ambiente e acompanhar as pupilas. Cada exame corta diretamente para a região escolhida. A câmera compõe uma imagem de 360 × 202 pixels e atualiza os movimentos em 11 quadros por segundo. Em telas verticais, o eixo longo da textura acompanha o aparelho. Ative a redução de movimento do sistema para congelar as poses e eliminar os tremores.

## Como jogar

Abra [Vigília Solar](https://httpsdebs.github.io/no-im-not-a-human-re/) em um navegador com WebGL2. Para jogar no computador, execute `python3 -m http.server 8000 --bind 127.0.0.1` na raiz do projeto e abra [a página local](http://127.0.0.1:8000/).

- **Manhã.** Acompanhe o boletim da TV. Clique na legenda para completar a fala. A preferência de movimento reduzido desativa a digitação e os clarões.
- **Dia.** Procure os moradores na sala, cozinha, corredor e porão. Perguntas são gratuitas. Compare dentes, olhos, mãos, axilas, ouvidos e a fotografia de aura. Vire a foto para ler o verso. Cada exame novo custa um ponto de energia. Consulte novamente uma pista sem custo. Ferimentos, cansaço e graxa confundem a triagem.
- **Recursos.** Você começa com três pontos de energia. Tome café na cozinha para obter um ponto extra. A Kombucha guarda uma partida manual. Se acolher Helena, ofereça ração ao gato no corredor para proteger a casa por uma noite.
- **Noite.** Olhe pelo olho mágico. Faça duas perguntas antes de decidir. Pense nas consequências de ficar só, entregar moradores ou eliminar inocentes.
- **Madrugada.** Um Visitante espera. Dois ou mais podem matar uma pessoa. A maioria de Visitantes toma a casa. Ao fim da partida, abra o relatório e os créditos para conferir as identidades e as consequências das decisões.

## Trilha no computador

Na primeira interação, o jogo procura `trilha_manifest.json` e depois `trilha/manifest.json`. O arquivo contém uma lista JSON de nomes de arquivos dentro de `trilha/`, por exemplo `["02 abertura.mp3", "04 casa.mp3"]`. Os nomes podem conter acentos, espaços e pontuação. O jogo indexa os prefixos de 02 a 34 e transmite apenas a música da cena atual.

Quando a trilha não está disponível, o navegador sintetiza o som. Use **Pasta de trilha** para escolher sua própria pasta ou arquivos avulsos. A seleção vale para a sessão. O repositório ignora o áudio, os manifestos e o link simbólico da pasta.

## Registros e inspetor

O navegador salva automaticamente as decisões. F2 ou **DEV / RE** abre o inspetor de estados, com semente, probabilidades, fluxo da partida e importação ou exportação de JSON. O registro manual é independente do automático. Os registros da versão anterior permanecem separados e não podem ser reproduzidos com as regras novas.

## Testes

Use Node.js 22.18 ou mais recente. Os testes de interface simulam eventos, dimensões e operações do canvas. A inspeção visual requer um navegador.

```sh
node tests/engine.mjs
node tests/interface.mjs 1280 800
node tests/interface.mjs 375 812
node tests/audio.mjs
node tests/motion.mjs
```

Com as 33 faixas instaladas, execute também `node tests/audio.mjs --local`.

## Autoria

Deborah Silvério · [httpsdebs](https://github.com/httpsdebs)
