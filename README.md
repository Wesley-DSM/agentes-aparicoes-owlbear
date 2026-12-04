# A&A Fichas

Aplicação web para criação e organização de fichas de personagens de **Agentes & Aparições**.

**Versão atual:** 0.4.22  
**Estado:** aplicação local, sem contas ou sincronização online.

## Executar no Windows

1. Extraia a pasta `aa-fichas`.
2. Abra a pasta.
3. Dê dois cliques em `INICIAR.bat`.
4. O navegador abrirá em `http://localhost:8000`.
5. Para encerrar, volte à janela preta aberta pelo arquivo e pressione `Ctrl+C`.

O arquivo usa módulos JavaScript e IndexedDB. Por isso, não abra `index.html` diretamente pelo explorador de arquivos. Use `INICIAR.bat`, um servidor local ou a extensão Live Server do Visual Studio Code.

## Funcionalidades implementadas

- Biblioteca em estética de quadro de investigação, com cartões Polaroid de moldura clara, inclinação estável por personagem, sombras e alfinetes vermelhos em SVG vetorial, convertidos das formas e camadas do arquivo de referência Affinity enviado.
- Visualização em grade, com densidade compacta ou confortável; preferência preservada no navegador.
- Pesquisa por nome, classe/tipo, organização, ocupação e etiquetas.
- Pesquisa acionada por um botão de lupa na navegação; o campo aparece apenas quando solicitado.
- Painel de filtros recolhível com quatro botões de seleção direta: categoria, etiqueta, ordem e densidade. Cada botão mostra o valor atual e abre suas opções ao ser acionado. Filtros ativos aparecem como etiquetas removíveis.
- Ordenação por última edição, criação, nome e ordem manual.
- Criação de personagem em janela compacta: imagem e controles à esquerda; identificação, categoria, pasta e etiquetas à direita. O enquadramento quadrado tem alças nos quatro cantos e controle de rotação; a imagem se ajusta automaticamente ao girar para evitar cantos vazios.
- Imagem ajustável por arraste, quatro pontos de canto para zoom, controle de rotação acessível por arraste ou teclado, restauração do enquadramento e sem recorte circular.
- Ao criar um personagem, o editor completo da ficha é aberto automaticamente. Para alterar seus dados básicos, clique no retrato da ficha ou use a ação Dados básicos na biblioteca.
- Edição da ficha em abas: Ficha, Inventário, Poderes, Rituais e Perfil.
- Identidade, classe, organização, ocupação e evolução.
- Ferimentos e Estresses com controle integrado à barra; limites e valores crônicos são ajustados em diálogos abertos pelo nome do recurso.
- 22 perícias organizadas em Resistências e Equipamentos lado a lado, com Especialidades abaixo em duas colunas. Os treinamentos são exibidos em algarismos romanos (I a V).
- Cálculo de Evasão, Proteção e Convicção com base no treinamento e nos equipamentos cadastrados.
- Inventário em três colunas no desktop (armas, armaduras e escudos, suprimentos), com resumo de espaços centralizado e segmentado, detalhes recolhíveis e campos em três colunas regulares, com valores centralizados e edição sobreposta sem repetir títulos nem alterar o tamanho das caixas. Em Suprimentos, o controle de usos e o contador restante ficam alinhados em duas linhas.
- Campos de Dano e Evasão/Proteção base aceitam expressões simples, como `3 + Força`; fórmulas que incluem uma perícia são calculadas sem somar novamente o treinamento padrão dessa perícia.
- Cadastro de poderes, rituais, parâmetros, traumas e história.
- Alterações da ficha salvas automaticamente no IndexedDB, com fila serializada para impedir gravações concorrentes fora de ordem.
- Edição dos dados básicos da ficha sem sair do editor.
- Imagem de capa própria, com ajuste do enquadramento.
- Pastas acessadas por um único botão. O painel permite selecionar Todas as fichas, Sem pasta, Arquivadas ou uma pasta criada.
- Gerenciamento de pastas com criação, edição de nome, atribuição e remoção de fichas, exclusão e reordenação por arraste. A alça de arraste também aceita Alt + setas como alternativa acessível por teclado.
- Arrastar cartões para reorganizar (desktop); alternativa de teclado com Alt + setas. A reordenação é bloqueada enquanto filtros parciais estiverem ativos.
- Os três pontos de ações de cada Polaroid aparecem ao passar o mouse ou ao focar o cartão; em dispositivos sem hover, permanecem visíveis.
- Seleção múltipla para mover, arquivar, exportar e excluir personagens.
- Arquivamento, restauração e exclusão.
- Exportação individual de ficha em JSON (`.aaficha.json`), compatível com a extensão A&A para Owlbear Rodeo.
- Exportação e restauração de backup completo, com limite de 80 MB por arquivo e 8 MB por imagem. A importação permite substituir ou mesclar após apresentar quantidade de fichas, pastas e data do backup.
- Indicadores separados para armazenamento local utilizado e data do último backup.
- Persistência local em IndexedDB.
- Estrutura PWA e cache estático para permitir abertura offline após a primeira visita.

Na primeira execução, seis fichas demonstrativas são adicionadas à biblioteca para permitir testar a interface. Podem ser removidas pelo menu no canto superior direito.

## Onde os dados ficam

As fichas são armazenadas no IndexedDB do navegador, neste dispositivo e neste perfil do navegador. Limpar os dados do site ou trocar de navegador/perfil pode apagar o conteúdo. Use **Exportar biblioteca** regularmente para criar um backup JSON.

As imagens de capa são armazenadas como objetos Blob no IndexedDB. A exportação completa converte essas imagens para Data URLs dentro do backup.

### Intercâmbio com a extensão Owlbear Rodeo

Use o menu de ações de um personagem e escolha **Exportar ficha** para gerar um arquivo `.aaficha.json`. Esse arquivo pode ser importado em **Opções da ficha → Importar ficha** na extensão Owlbear. Na direção inversa, o site importa o JSON **Exportar para A&A Fichas** da extensão. Também continua aceitando arquivos HTML independentes exportados por versões anteriores da extensão, apenas para recuperar fichas antigas; as versões atuais não geram novos arquivos HTML.

A transferência preserva os dados da ficha, incluindo Nome completo, Identificação, categoria, etiquetas, perícias, recursos, defesas, inventário, poderes, rituais, parâmetros, traumas e história. Pastas, estado de arquivamento e imagem de capa da biblioteca são informações próprias do site e não são recriadas no Owlbear. A arte do token continua sendo administrada pelo Owlbear.

Para enviar vários personagens de uma vez ao Owlbear, exporte cada ficha individualmente. O Owlbear associa cada importação ao token atualmente selecionado.


## Estrutura do projeto

```text
aa-fichas/
├── index.html
├── styles.css
├── manifest.webmanifest
├── service-worker.js
├── INICIAR.bat
├── package.json
├── tests/
│   ├── backup.test.js
│   ├── interoperability.test.js
│   ├── save-queue.test.js
│   ├── service-worker.test.js
│   └── sheet-editor.test.js
├── assets/
│   └── favicon.svg
├── src/
│   ├── app.js
│   ├── backup.js
│   ├── interoperability.js
│   ├── database.js
│   ├── demo-data.js
│   ├── local-repository.js
│   ├── portraits.js
│   ├── save-queue.js
│   └── sheet-editor.js
├── supabase/
│   └── schema.sql
└── docs/
    └── arquitetura.md
```

## Preparação para publicação futura

A interface não acessa o IndexedDB diretamente. Ela utiliza `LocalRepository`, que concentra a persistência local. Quando o projeto receber contas e sincronização, essa camada poderá ser substituída ou complementada por um repositório Supabase.

O arquivo `supabase/schema.sql` contém uma primeira proposta de estrutura PostgreSQL, compartilhamento por usuário e políticas RLS. Ele é apenas uma preparação de arquitetura: **não foi executado e não existe conexão com Supabase nesta versão**.

A capacidade do inventário é calculada automaticamente como 4 + treinamento em Força. O limite não é editável manualmente. O modelo de personagem utiliza `sheetData` para armazenar os campos completos da ficha. O editor foi estruturado com base nas seções e nos campos da ficha da extensão Owlbear: identidade, Ferimentos, Estresses, defesas, 22 perícias, inventário, poderes, rituais e perfil. O cálculo de defesas e os dados de equipamento são tratados em `src/sheet-editor.js`. A integração direta com o Owlbear e a sincronização online ainda não estão ativadas.

## Testes de lógica

Com o Node.js instalado, execute `npm test` na pasta do projeto. Os testes verificam a estrutura da ficha, cálculos, edição/renderização das abas, validação e normalização de backups, ordem dos salvamentos e isolamento do cache do service worker.

## Compatibilidade e suporte

Recomendado: versões atuais de Chrome, Edge e Firefox. O armazenamento requer IndexedDB. O modo offline depende do service worker e funciona em `localhost` ou em um endereço HTTPS.

## Licença

A licença do projeto ainda não foi definida. Não reutilize ou redistribua o código antes de decidir a licença de publicação.


## Atualizações da versão 0.3.1

- A ficha principal foi reorganizada em três colunas de mesma largura: Identidade, Recursos e Defesas, e Perícias.
- Identidade agora separa Nome completo e Identificação. A Identificação continua sendo o título exibido na biblioteca e no cabeçalho da ficha.
- Resistências e Equipamentos aparecem em listas verticais; Especialidades ficam em duas colunas.
- Ferimentos e Estresses usam barras que atingem 100% no segundo limite de condição, mas permitem pontuação até o limite terminal.
- As condições de Ferimentos e Estresses são configuradas em uma única linha no popup.
- Defesas ativas, Defletir e Aparar passaram a ser botões de alternância.
- Poderes e Rituais possuem visualização formatada e modo de edição. São aceitos Markdown básico e traços separados por vírgula ou ponto e vírgula. Colchetes simples ou duplos destacam termos em etiquetas.
- O cabeçalho da ficha e as abas permanecem visíveis. No desktop, eventual rolagem fica dentro da coluna ou aba correspondente; no celular, a ficha continua rolável normalmente.
- O nome dos equipamentos fica somente para leitura enquanto os detalhes estiverem recolhidos.


## Atualizações da versão 0.3.2

- A identidade deixou de apresentar campos permanentemente preenchíveis. Nome completo, Identificação, Classe, Organização, Ocupação e Evolução aparecem como informações da ficha e viram controles de edição ao serem selecionadas. A edição é concluída ao sair do controle ou pressionar Enter; Escape descarta a alteração em andamento.
- O cabeçalho da ficha não exibe mais a marca A&A. A Identificação aparece maior e centralizada.
- Os cartões de Evasão, Proteção e Convicção foram centralizados e adotaram proporção quadrada, com valores maiores.
- Os seletores de treinamento das perícias não exibem as setas nativas; o algarismo romano fica à esquerda do nome.
- O ícone de engrenagem foi removido dos títulos de Ferimentos e Estresses. Os títulos continuam abrindo seus diálogos de configuração.
- Poderes e Rituais agora são editados diretamente no conteúdo: clique no nome, nos traços ou na descrição. O trecho selecionado se transforma em campo de edição e é formatado novamente ao perder o foco. Enter conclui os campos de linha única; Escape cancela. As descrições mantêm suporte ao Markdown existente.


## Atualizações da versão 0.3.3

- Aumentado o destaque numérico de Evasão, Proteção e Convicção, mantendo os rótulos próximos ao topo dos cartões.
- A Identidade recebeu uma composição inspirada em cartão de identificação, com retrato do personagem e campos apresentados na forma “Opção: Texto”.
- O campo Evolução apresenta o percentual e uma barra segmentada em dez marcos, representando os avanços de 10% até 100%.
- Parâmetros e Traumas passaram a ter cartões de edição direta próprios, sem seção de traços e com nomes padrão “Novo Parâmetro” e “Novo Trauma”.
- As três colunas da aba Ficha são esticadas para ocupar a mesma altura no desktop, com os painéis de Identidade e Perícias acompanhando a altura da coluna central.


## Atualizações da versão 0.3.4

- Inventário em modo de visualização por padrão. Cada informação de armas, armaduras, escudos e suprimentos é editada diretamente ao clicar sobre seu valor.
- Estados como Equipado, Em uso, Reação ativa e Controlar usos são alternados por botões integrados à apresentação do item.
- Removido o controle antigo de recolher/expandir os detalhes do equipamento.
- Cartão de identidade com retrato maior, quadrado e centralizado, sem informações ao lado.
- Evolução com barra segmentada mais alta, inspirada em código de barras.
- Coluna central da aba Ficha dividida em três faixas de altura equivalente, com botões de defesa distribuídos em três colunas.
- Valores de defesa ampliados, com escala reduzida automaticamente para valores de três dígitos.


## Biblioteca de conteúdo (0.4.21)

O catálogo de Poderes, Rituais e Equipamentos é armazenado separadamente das fichas, na configuração local do IndexedDB. A primeira execução carrega `assets/content-library.json`; depois disso, o catálogo pode ser atualizado pela opção **Conteúdo** no menu da biblioteca.

Os arquivos de conteúdo usam JSON com `format: "aa-fichas-content"` e `version: 1`. Um arquivo completo usa `mode: "replace"` e contém as listas `powers`, `rituals` e `equipment`. Para atualizações pontuais, use `mode: "merge"` e inclua apenas as listas modificadas. Cada item deve ter um `id` estável. Um item com `"_delete": true` remove aquele ID durante uma mesclagem.

A inclusão de um item em uma ficha copia seus dados. Alterações feitas depois na ficha não alteram o catálogo nem outras fichas. No seletor, o botão ao lado da busca alterna entre mostrar apenas os títulos e exibir as descrições completas.

Consulte [docs/formato-conteudo.md](docs/formato-conteudo.md) para a estrutura JSON e exemplos de atualização pontual. Os dez Acessórios do catálogo Alpha 0.8 estão configurados com 1 Espaço cada. A atualização migra automaticamente os registros antigos que ainda estavam marcados como não especificados, preservando custos não nulos que já tenham sido ajustados manualmente.


## Ajustes da ficha (0.4.21)

- Poderes, Rituais, Equipamentos, Parâmetros e Traumas possuem alças de seis pontos para reordenação, posicionadas imediatamente à esquerda da seta de expandir/recolher. Arraste a alça para reorganizar itens dentro da mesma lista/coluna. Com foco na alça, use as setas para cima e para baixo para mover sem arrastar.
- Traços Aparar e Defletir de equipamentos concedem pelo menos +1 aos respectivos valores de reação quando a opção correspondente está ativa. O valor pode ser editado na ficha.
- As etiquetas vermelhas de classes e tipos são restritas ao seletor de conteúdo pronto; a Identidade mantém valores sem moldura e o Inventário não repete o tipo do item ao lado do nome.
- Metadados de Rituais usam vírgulas; propriedades e traços de Equipamentos aparecem em linhas separadas.
- Poderes que possuem ações internas usam títulos Markdown de nível 2 e traços entre `[[colchetes duplos]]`.

- Modificações dos Rituais usam títulos `##` e o custo em Círculos entre `[[...]]`; ações como Troca, de Réplicas, recebem a mesma formatação de ações dos Poderes.
- Adicionar Parâmetros e Traumas cria diretamente um cartão em branco, sem abrir o seletor de Conteúdo.


## Atualização 0.4.21

- A biblioteca exibe somente a grade, com densidade grande ou pequena; a visualização em lista foi removida.
- As Especialidades são distribuídas alfabeticamente de cima para baixo, preenchendo uma coluna antes de iniciar a próxima.
- O catálogo Alpha 0.8 foi revisado: Faca possui o traço Defletir; Aparar e Defletir aparecem entre os traços das armas. A primeira abertura atualiza o catálogo local sem modificar equipamentos já copiados para as fichas.
