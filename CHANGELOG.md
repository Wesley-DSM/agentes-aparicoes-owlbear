# Histórico de alterações

## 0.4.22
- Removido o segundo cabeçalho da biblioteca. Pesquisa, pastas, filtros e criação de ficha agora ficam no cabeçalho principal, ao lado do menu de três pontos.
- Os quatro controles foram convertidos em botões quadrados somente com ícones, mantendo nomes acessíveis e dicas ao passar o cursor.
- O indicador de filtros ativos aparece como um pequeno contador no botão de filtros.
- Atualizado o cache do service worker para `v42`.

## 0.4.21
- Revisados os traços das armas da Alpha 0.8 conforme as tabelas do livro. A Faca agora inclui Defletir; Aparar e Defletir foram organizados no campo de traços, em vez de permanecerem misturados às demais propriedades técnicas.
- Adicionada migração do catálogo local para corrigir os traços das armas já salvos no navegador, sem alterar as fichas que já foram criadas a partir do catálogo.
- Especialidades agora são distribuídas em ordem alfabética de cima para baixo: a primeira coluna é preenchida antes da segunda.
- Removida a opção de visualização em lista da biblioteca. A biblioteca permanece em grade, com as opções de densidade Grande e Pequena.
- Atualizado o JSON independente da Alpha 0.8 e o cache do service worker para `v41`.


## 0.4.20
- Modificações dos Rituais agora usam títulos `##` e apresentam os círculos extras como etiquetas `[[+1 Círculo]]`; requisitos de modificações também aparecem como etiquetas.
- A ação interna Troca do ritual Réplicas agora usa título `##` e o traço `[[Reação]]`.
- Rituais já existentes nas fichas são normalizados para a nova formatação ao serem carregados.
- Adicionar Parâmetros e Traumas cria diretamente um cartão em branco e abre a edição do nome, sem exibir o seletor de conteúdo.
- Os dez Acessórios do catálogo Alpha 0.8 passam a ocupar 1 Espaço cada. Uma migração atualiza os registros antigos, removendo a marcação de custo não especificado e preservando valores não nulos ajustados manualmente.
- Atualizado o pacote de conteúdo inicial e o cache do service worker para `v40`.

## 0.4.19
- A apresentação em formato de etiqueta vermelha foi limitada aos metadados do seletor de conteúdo pronto. Identidade e demais informações da ficha voltam a usar a apresentação normal.
- Adicionado ao seletor de Poderes, Rituais e Equipamentos um botão ao lado da busca para alternar entre exibir descrições completas e mostrar somente os títulos.
- Removida a etiqueta redundante de categoria ao lado dos nomes dos equipamentos no Inventário.
- As alças de seis pontos foram reposicionadas para ficarem imediatamente à esquerda da seta de expandir/recolher, à direita do nome do item.
- Atualizado o cache do service worker para `v39`.


## 0.4.18
- Corrigidos os botões Exportar JSON, Importar JSON e Novo item do gerenciador de Conteúdo: dimensões compactas, sem ocupar a largura do modal.
- Adicionadas alças SVG de seis pontos para reordenar Poderes, Rituais, Equipamentos, Parâmetros e Traumas. A ordem é salva junto com a ficha; as alças também permitem mover com as setas do teclado.
- Equipamentos com os traços Aparar ou Defletir passam a conceder pelo menos +1 ao respectivo valor de reação, respeitando valores maiores já configurados.
- Classes, organizações, categorias e tipos de itens recebem etiquetas contornadas em vermelho para reforçar sua identificação.
- Os metadados dos Rituais são separados por vírgulas.
- Ações internas dos Poderes passam a usar títulos `##` e traços de ação entre `[[...]]`, renderizados como etiquetas.
- Propriedades e traços dos Equipamentos são apresentados em linhas separadas na descrição; descrições técnicas antigas também são migradas na normalização da ficha.
- Poderes e Rituais já existentes nas fichas são normalizados para a nova formatação ao serem carregados.
- Atualizado o cache do service worker para `v38`.

## 0.4.17
- Adicionada a biblioteca local de Conteúdo, acessível pelo menu de três pontos da página inicial, com abas para Poderes, Rituais e Equipamentos.
- Adicionados edição, criação, exclusão, pesquisa e exportação do catálogo em JSON.
- Criado importador JSON com modos `replace` (catálogo completo) e `merge` (atualizações pontuais por ID), incluindo exclusão pontual com `_delete: true`.
- Os botões Adicionar de Poderes, Rituais e Inventário agora abrem um seletor pesquisável; também é possível criar itens em branco.
- Itens escolhidos do catálogo são copiados para a ficha e continuam independentes e editáveis, sem vínculo que sobrescreva alterações futuras.
- O catálogo inicial da Alpha 0.8 inclui 36 Poderes, 6 Rituais e 64 Equipamentos. O catálogo é armazenado em uma configuração própria do IndexedDB, sem alterar o formato das fichas.
- A lista de Acessórios não informa os Espaços individuais na Alpha 0.8; esses itens são marcados como não especificados e entram com 0 Espaços até ajuste manual.
- Atualizado o cache do service worker para `v37`.

## 0.4.16
- Corrigida a aplicação do enquadramento de imagens na biblioteca e no retrato da ficha.
- Centralizada a geometria do recorte em um módulo compartilhado, para que prévia, cartões e ficha usem a mesma posição, zoom e rotação.
- A imagem no retrato interno agora respeita também deslocamento e zoom, que antes eram ignorados.
- Removida a ampliação adicional ao passar o cursor sobre os cartões, que alterava ligeiramente o enquadramento salvo.

## 0.4.15

- Documentado que a importação de HTML independente do Owlbear é mantida apenas para compatibilidade com arquivos legados. O intercâmbio atual utiliza JSON `.aaficha.json`; o site não oferece exportação HTML.


## 0.4.14

- Compatibilidade de importação/exportação com a extensão A&A Owlbear 1.0.3.
- O campo Etiquetas do Owlbear é preservado como metadado do personagem na biblioteca.
- Formato comum de intercâmbio `aa-fichas-character` v1; importação de HTML independente do Owlbear.

## 0.4.13

- Adicionada importação de fichas exportadas pelo Owlbear Rodeo, tanto pelo HTML independente quanto pelo JSON interoperável.
- O arquivo individual `.aaficha.json` passa a servir como formato de intercâmbio entre a biblioteca do site e a extensão Owlbear.
- Mantidos os dados de Nome completo, Identificação, categoria, etiquetas, perícias, recursos, defesas, inventário, poderes, rituais, parâmetros, traumas e história na transferência.
- Atualizado o cache do service worker para `v33`, incluindo o módulo de interoperabilidade.

## 0.4.12

- Removido o botão de pincel que alternava o estilo visual da ficha.
- Removidas integralmente as regras CSS e a lógica de estado do estilo opcional Arquivo Paranormal.
- A ficha volta a utilizar exclusivamente a aparência padrão. A disposição, os controles, os recursos e o funcionamento permanecem iguais à base 0.4.10.
- Atualizado o cache do service worker para `v31`, garantindo que o navegador descarte os arquivos da versão anterior.

## 0.4.10

- Reposicionada a ponta metálica do alfinete: agora ela termina aproximadamente 7 px abaixo do início da fotografia, dentro da Polaroid, em vez de ficar acima/fora do cartão.
- Aplicado o mesmo alinhamento na visualização em lista, considerando o início da imagem nessa disposição.
- Reduzido o espaçamento entre cartões na grade, na visualização compacta e em telas menores; a lista também ficou mais próxima verticalmente.
- Mantidos o SVG do alfinete aprovado e suas dimensões de 21 × 24,98 px.
- Atualizado o cache do service worker para `v29`.

## 0.4.9

- Corrigido o tamanho do alfinete: a solicitação era reduzir pela metade o tamanho de 42 × 49,96 px da versão 0.4.7, portanto a medida correta é 21 × 24,98 px. A versão 0.4.8 havia reduzido novamente pela metade, chegando por engano a 10,5 × 12,49 px (um quarto do tamanho original).
- Mantido o SVG vetorial extraído do arquivo Affinity enviado pelo usuário e preservado o posicionamento relativo, tanto na grade quanto na visualização em lista.
- Atualizado o cache do service worker para `v28`.

## 0.4.8

- Alfinete das Polaroids reduzido novamente pela metade, de 21 × 24,98 px para 10,5 × 12,49 px, preservando o SVG aprovado e seu posicionamento relativo.
- Removido o botão Dados básicos da barra superior da ficha. O retrato do personagem agora abre o diálogo Dados básicos.
- A ação da biblioteca antes chamada Alterar imagem passou a ser Dados básicos e abre o mesmo diálogo, sem acionar automaticamente o seletor de arquivos.
- O diálogo Nova ficha/Dados básicos foi reorganizado em duas colunas: enquadramento e controles de imagem à esquerda; identificação, categoria, pasta e etiquetas à direita.
- O campo Nome passou a se chamar Identificação.
- Removido o recorte circular. Permanecem apenas os quatro pontos dos cantos para zoom, além de um controle superior para rotação por arraste e teclado.
- Os botões Adicionar imagem, Restaurar enquadramento e Remover imagem ficam abaixo da prévia. Adicionar imagem é vermelho; os demais são cinza, todos sem bordas.
- Dados básicos de personagens existentes usam visualização inicial: cada valor é apresentado e o controle de edição aparece somente após clicar nele. Nova ficha continua mostrando os campos de entrada.
- O diálogo foi ajustado para manter as informações visíveis sem rolagem em dimensões usuais de desktop e dispositivos móveis. O tamanho da prévia diminui conforme a altura disponível, preservando os campos e botões na janela.
- A rotação é salva, copiada, exportada/importada em backups e reproduzida na Polaroid e no retrato da ficha. O enquadramento amplia automaticamente a imagem conforme o ângulo para evitar cantos vazios.
- O tamanho do enquadramento se adapta à altura disponível, mantendo os campos e ações visíveis sem rolagem em janelas menores.
- Atualizado o cache do service worker para `v27`.

## 0.4.7

- Alfinete reduzido de 54 px para 42 px de largura, mantendo a proporção vetorial original.
- Posicionado mais acima e à direita, compensando a geometria interna do SVG para alinhar o centro da ponta metálica ao centro da Polaroid.
- A ponta metálica passa a ficar alguns pixels abaixo do início da imagem do personagem, tanto na grade quanto na visualização em lista.
- Atualizado o cache do service worker para `v25`.

## 0.4.6

- Substituído o alfinete da biblioteca pela geometria vetorial extraída do arquivo Affinity `.af` enviado pelo usuário.
- Preservadas as curvas, os gradientes, os contornos e a organização original das camadas `Metal`, `Base`, `Caule` e `Cabeça`.
- Descartada apenas a camada raster de referência que estava oculta no documento; o SVG final não incorpora imagens raster.
- Ajustado o tamanho do alfinete à proporção original, sem deformação, tanto na grade quanto na visualização em lista.
- Atualizado o cache do service worker para `v24`.

## 0.4.5

- Alfinete das Polaroids substituído pelo SVG vetorial aprovado, com cabeça esférica vermelha, haste cilíndrica diagonal e ponta metálica inferior.
- O desenho passou a ser servido como arquivo SVG independente, incluído no cache offline.
- Removido o símbolo SVG antigo e os pseudo-elementos CSS que duplicavam a haste e a ponta, evitando sobreposição e deformação.

## 0.4.4

- Botões de lupa, Pastas e Filtros padronizados como controles cinza, sem bordas.
- Removida a seta do botão Pastas.
- Nomes e ícones das pastas alinhados à esquerda e centralizados verticalmente no gerenciador.
- Filtros reorganizados em cinco botões de visualização/edição: Todas as Categorias ou categoria selecionada; Todas Etiquetas ou etiqueta selecionada; Ordem de (valor atual); Visualização de Grade/Lista; Densidade Grande/Pequena.
- Removidos os subtítulos dos controles do painel de filtros. Cada botão apresenta sua seleção atual e abre as opções ao ser acionado.

## 0.4.3

- Cabeçalho compacto: pesquisa à esquerda; Pastas, Filtros e Nova ficha alinhados na mesma linha, com Nova ficha à direita.
- Redesenhado o SVG do alfinete com cabeça esférica, corpo vermelho inclinado e ponta metálica posicionada abaixo da base.
- Removidas as setas de reordenação de pastas; permanece a alça de arraste. A alça também aceita Alt + setas para acessibilidade por teclado sem adicionar controles visuais.
- Centralizados horizontal e verticalmente o ícone e o nome de cada pasta no botão de seleção.
- Aplicada edição por visualização nos popups de edição: nome da pasta é apresentado como valor e vira campo ao ser acionado; atribuição de fichas é feita clicando no item; destino ao mover personagem é mostrado como valor e abre opções ao clicar.
- No popup de filtros, os botões mostram contexto e seleção atual no mesmo controle, e abrem opções somente após acionamento.
- Removidos subtítulos de todos os diálogos, inclusive a instrução redundante do gerenciador de pastas.
- Removida a faixa inferior com armazenamento, estado do backup e versão.
- Mantidos os formulários de criação e o conteúdo das confirmações, pois são operações de entrada e confirmação, não campos de visualização/editáveis.

## 0.4.2

- O alfinete das Polaroids foi redesenhado em SVG com cabeça vermelha arredondada, reflexos, corpo e haste metálica inspirados na referência enviada.
- Ícone de configurações corrigido com geometria vetorial dentro do viewBox.
- Menu de três pontos dos cartões fica oculto até hover ou foco; em telas sensíveis ao toque permanece visível, pois não existe estado hover confiável.
- Barra de pesquisa removida do cabeçalho e substituída por um botão de lupa na navegação, que expande o campo somente quando acionado.
- Pastas saíram da barra de navegação e foram agrupadas em um único botão. O painel de pastas permite selecionar coleções, criar pastas, reordenar por arraste (com controles de teclado) e abrir a edição.
- Edição de pastas permite renomear, adicionar ou remover fichas e excluir a pasta. Ao excluir, as fichas são preservadas sem pasta.
- Filtros passaram a usar botões que exibem a seleção atual e abrem opções para categoria, etiqueta e ordenação.
- Removidas as contagens de personagens da biblioteca e das pastas.
- Modais empilhados recebem níveis de sobreposição sequenciais, permitindo abrir a criação ou edição de pastas por cima do gerenciador sem bloquear os controles.

## 0.4.1

- Biblioteca simplificada: removidos o selo "Arquivo de investigação", o título duplicado e o texto explicativo sobre armazenamento local da área superior.
- Marca compacta no cabeçalho, mantendo apenas o monograma A&A e o nome Fichas.
- Pesquisa e criação agrupadas; pastas e botão de filtros compartilham uma única faixa de navegação.
- Filtros ativos aparecem junto à contagem de resultados, somente quando existem.
- Polaroids exibem apenas nome, categoria e etiquetas. Informações de classe, organização e pasta foram removidas dos cartões.
- Ícones de controles da biblioteca e de ações comuns da ficha padronizados em SVG.

## 0.4.0

- Biblioteca redesenhada como quadro de investigação, com cartões Polaroid e alfinetes vermelhos.
- Pesquisa em destaque, filtros recolhidos em popover, filtros ativos removíveis e opções de grade/lista e densidade.
- Cartões mostram categoria, pasta e até duas etiquetas; inclinação estável por personagem.
- Seleção múltipla com mover, arquivar, exportar e excluir.
- Reordenação por teclado com Alt + setas e bloqueio de reordenação parcial quando há filtros ativos.
- Etiquetas em chips com sugestões das etiquetas já existentes.
- Importação de backup com escolha entre substituir e mesclar, com resumo do arquivo e remapeamento de IDs conflitantes.
- Estado de armazenamento local e data do último backup separados.
- Melhorias de nomes acessíveis para controles de recorte.

# Histórico de versões
## 0.3.15

- Os seletores de treinamento das perícias agora aumentam de 30 px até 56 px conforme a altura da janela, mantendo largura e altura idênticas. O espaçamento vertical das grades e o espaço antes de Especialidades permanecem fixos, sem absorver o espaço adicional da tela.
- A barra de Estresses passou a usar um gradiente azul acinzentado, pouco saturado. O destaque do limite de alerta também usa um contorno azulado.

## 0.3.14

- Na aba Perfil, Parâmetros agora ocupa somente a altura necessária ao conteúdo. Traumas utiliza o espaço restante da coluna e mantém rolagem própria quando necessário.
- Os botões de expandir e recolher de Poderes, Rituais, Parâmetros e Traumas agora compartilham o padrão visual do Inventário: seta SVG centralizada, dimensões fixas, rotação entre baixo e direita e transição suave.
- Os seletores de treinamento das perícias mantêm largura e altura iguais em todas as resoluções. Em telas desktop mais altas, os botões aumentam de tamanho sem ampliar os espaçamentos da grade.

## 0.3.13

- A aba Perfil agora organiza Parâmetros e Traumas em uma coluna à esquerda, ocupando um terço da largura, e História à direita, ocupando dois terços.
- Poderes e Rituais ganharam um botão discreto para alternar entre duas e três colunas. A preferência é salva separadamente para cada aba e permanece após trocar de aba ou reabrir a ficha.
- A barra do inventário agora aumenta a quantidade de segmentos quando a carga ultrapassa a capacidade. Cada espaço excedente aparece em branco, enquanto os espaços dentro do limite mantêm a cor vermelha.
- Especialidades passou a reservar separação própria em relação às perícias superiores. As linhas e seletores podem reduzir de tamanho em janelas mais baixas, evitando que o título encoste ou sobreponha Vontade.

## 0.3.12

- Padronização da edição direta: Enter confirma campos de uma linha, Escape cancela e Ctrl+Enter confirma campos multilinha. Ao concluir por teclado, o foco retorna ao elemento editado.
- Modais com foco contido, retorno de foco ao elemento que os abriu e identificação acessível. Abas da ficha com semântica ARIA e navegação por setas, Home e End.
- Salvamentos serializados por uma fila testável, com cópias imutáveis dos dados no momento da chamada, evitando gravações fora de ordem e sobrescrita de edições recentes. Alterações estruturais também usam a mesma fila. A aplicação inicia a finalização de salvamentos ao ficar oculta ou sair da página.
- Recuperação da conexão com IndexedDB após falhas temporárias, atualização do banco para conferir índices existentes e botão para tentar novamente após uma falha inicial de armazenamento.
- Backups limitados a 80 MB; imagens limitadas a 8 MB e validadas quanto ao formato. A restauração rejeita registros duplicados, valida estruturas e normaliza os dados de cada ficha. A exportação também impede gerar arquivos que ultrapassem esses limites.
- A limpeza e a leitura de caches do service worker agora atuam somente sobre o cache da própria aplicação, sem interferir em outras aplicações hospedadas na mesma origem.

## 0.3.11

- O espaçamento entre Nome, Identificação, Classe, Organização, Ocupação e Evolução permanece fixo. O espaço vertical excedente é destinado ao retrato, que cresce mantendo o formato quadrado.
- Em telas intermediárias, o retrato também fica centralizado sem disputar espaço com uma coluna lateral estreita.
- Ícones de exclusão padronizados em toda a ficha, com SVG explícito, traço, cor, fundo e estados de foco/hover definidos.
- A História agora ocupa toda a largura e a altura disponível na aba Perfil, respeitando as margens. Parâmetros e Traumas permanecem em uma faixa compacta acima dela.
- A História tem visualização formatada e edição direta ao clicar. A visualização interpreta Markdown, incluindo títulos, negrito, itálico, tachado, código, links, traços inline, listas, citações, divisórias, tabelas e blocos de código.

## 0.3.10

- O número central de Ferimentos e Estresses agora inclui os valores crônicos, mantendo os pontos normais separados internamente para preservar a edição.
- Removida a linha divisória acima de Especialidades.
- A edição dos campos do inventário não repete o título, exibindo somente o controle do valor.
- A capacidade do inventário passou a ser representada por segmentos individuais, mantendo a largura total da barra constante independentemente da quantidade de espaços.
- Em Suprimentos, Controlar usos fica abaixo de Equipado; quando ativo, Usos restantes aparece abaixo de Espaços, com caixas de dimensões iguais.
- Armaduras e escudos mostram somente o valor do campo Tipo.

## 0.3.9

- Segmentos da barra de Evolução calculados para manter proporção quadrada, considerando os espaços e o preenchimento interno.
- Retrato da identidade redimensionado conforme a altura disponível, com os campos distribuídos até o fim do cartão.
- Removidos os ícones de lápis dos campos do inventário.
- Campos de armas e armaduras reorganizados em grades regulares de três colunas, com conteúdo centralizado.
- Edição dos campos posicionada sobre a própria caixa, sem alterar suas dimensões nem deslocar os demais campos.

## 0.3.8
- Ajustados os intervalos verticais entre Resistências, Equipamentos e Especialidades para usar o mesmo espaçamento.
- Retrato da Identidade ampliado e informações da seção aumentadas, mantendo a organização compacta.
- Barra de Evolução dimensionada para que os dez marcos tenham proporções próximas de quadrados.
- Barras de Ferimentos e Estresses com o dobro da altura da versão anterior, com controles e valores ampliados proporcionalmente.
- Inventário reorganizado em campos compactos que combinam rótulo e valor no mesmo elemento clicável; ao editar, somente o valor vira campo de entrada.
- Espaços são apresentados como quantidade + unidade; perícias de armas aparecem diretamente pelo nome selecionado.
- Dano e Evasão/Proteção base aceitam fórmulas simples com treinamento de perícias, como `3 + Força`.
- Mantidos os cartões, botões de estado e ações existentes dos equipamentos.
- Acrescentados testes para a edição compacta do inventário e cálculo de fórmulas de equipamento.

## 0.3.7
- Retomada a base visual estável da versão 0.3.4 antes de aplicar os ajustes desta versão.
- Retrato da identidade ampliado e informações com espaçamento mais compacto, sem reduzir as fontes.
- Barras de Ferimentos e Estresses com altura reduzida, largura preservada e controles proporcionais.
- Painel de Defesas corrigido para manter os valores e botões dentro da área do cartão, com espaçamento entre a divisão e os botões.
- Perícias com seletores quadrados maiores, nomes ligeiramente maiores e distribuição da área sem espaços vazios.
- Inventário em três colunas separadas no desktop; resumo de espaços centralizado e ampliado; título interno removido.
- Equipamentos sem etiquetas de tipo redundantes e sem subtítulos genéricos; Espaços e Equipado/Em uso alinhados na mesma linha.
- Controle de recolher/mostrar detalhes dos equipamentos restaurado, bloqueando a edição do nome enquanto recolhido.
- Nenhuma linha pontilhada foi adicionada aos equipamentos.

## 0.3.1
- Identidade separa Nome completo e Identificação.
- Ficha principal em três colunas equivalentes.
- Resistências e Equipamentos empilhados; Especialidades em duas colunas.
- Recursos preenchem a barra no segundo marco de condição, mantendo pontos permitidos até o limite terminal.
- Popup de condições em uma linha.
- Defesas ativas, Defletir e Aparar como botões de alternância vermelhos.
- Poderes e Rituais com prévia formatada, traços em etiquetas e editor expansível.
- Cabeçalho e navegação mantidos visíveis; rolagem localizada no desktop.
- Nome de equipamento bloqueado quando seus detalhes estão recolhidos.

## 0.3.0

- Aplicada a paleta preto, branco e vermelho em toda a interface.
- Acrescentada textura investigativa muito discreta, inspirada em mapas e quadros de investigação.
- Centralizada a barra de abas da ficha.
- Destacados os campos editáveis com superfícies mais claras e foco vermelho.
- Integrados os controles de Ferimentos e Estresses às próprias barras.
- Movidos os valores crônicos e os limites de condições para diálogos abertos pelo nome do recurso.
- Reorganizadas as perícias: Resistências e Equipamentos lado a lado; Especialidades abaixo, em duas colunas.
- Exibidos os níveis de treinamento com algarismos romanos I a V, mantendo valores numéricos no modelo.
- Removido o limite de espaços editável do inventário. A capacidade agora é calculada como 4 + treinamento em Força.
- Reorganizadas as informações dos itens de inventário em grupos funcionais.
- Adicionado controle com ícone de lápis para recolher/mostrar informações dos itens, junto à ação de excluir.
- Corrigida a atualização da ficha após adicionar ou remover equipamentos, poderes, rituais, parâmetros e traumas. A renderização não descarta mais as alterações recém-inseridas.
- Ampliados os testes automatizados para cobrir os novos componentes e cálculos.

## 0.3.2

- Alterada a edição da Identidade para interação contextual: os valores são exibidos como conteúdo da ficha e os controles aparecem somente após clique.
- Removida a marca do cabeçalho e centralizada a Identificação em destaque.
- Centralizados os valores de defesa em cartões quadrados.
- Removidas as setas dos seletores de perícia e movidos os algarismos romanos para antes dos nomes.
- Removido o ícone de engrenagem dos títulos de Ferimentos e Estresses.
- Substituídos os botões Editar/Concluir em Poderes e Rituais por edição direta de nome, traços e descrição.
- Preservada a edição automática e a leitura dos dados pelo modelo de ficha local.

## 0.3.3

- Cartões de defesas com números maiores e rótulos alinhados ao topo.
- Identidade redesenhada como cartão de identificação discreto, com imagem de capa do personagem.
- Campos da Identidade apresentados como “Opção: Texto” e mantidos com edição contextual.
- Evolução apresentada em percentual e em barra de dez segmentos, cada um representando 10% de progresso.
- Parâmetros e Traumas agora usam cartões de edição direta sem traços, com placeholders próprios.
- Colunas da aba Ficha esticadas à mesma altura no desktop.
- Testes adicionados para retrato, evolução, parâmetros, traumas, tamanho das defesas e altura das colunas.

## 0.3.4

- Aplicada edição contextual aos equipamentos: os dados são apresentados como conteúdo e cada valor vira um controle apenas ao ser selecionado.
- Botões de estado para Equipado, Em uso, Reação ativa e Controlar usos.
- Simplificada a estrutura dos cartões de inventário, sem o antigo alternador de detalhes.
- Retrato de identidade maior e quadrado, centralizado acima das informações.
- Barra de evolução mais alta e visualmente segmentada.
- Coluna central com Ferimentos, Estresses e Defesas em três faixas equilibradas, reduzindo os grandes espaços entre cartões.
- Cartões de defesa com valores maiores e botões de ação alinhados em três colunas.
