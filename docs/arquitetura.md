# Arquitetura inicial

## Objetivo

Manter a biblioteca e o editor de fichas utilizáveis localmente durante o desenvolvimento, com uma camada de persistência separada para permitir a futura integração com autenticação e sincronização.

## Camadas

- `index.html`: estrutura semântica, biblioteca, diálogos de criação e ponto de montagem do editor.
- `styles.css`: identidade visual responsiva da biblioteca, do formulário de criação e do editor.
- `src/app.js`: estado da interface, eventos, biblioteca, criação básica, recorte de imagem, navegação do editor e salvamento automático.
- `src/sheet-editor.js`: modelo de ficha, normalização dos dados, perícias, recursos, cálculo de defesas e renderização das abas do editor.
- `src/database.js`: acesso de baixo nível ao IndexedDB.
- `src/local-repository.js`: operações de leitura e escrita da biblioteca local.
- `src/backup.js`: serialização, validação e restauração de backups, incluindo imagens e normalização dos dados importados.
- `src/save-queue.js`: fila serializada de operações de persistência, preservando a ordem das gravações e permitindo novas tentativas após falhas.
- `src/portraits.js`: capas demonstrativas em SVG para fichas sem imagem própria.

## Modelo atual de personagem

```js
{
  id: 'UUID',
  name: 'Nome',
  kind: 'agent' | 'threat',
  role: 'Classe',
  organization: 'Organização',
  occupation: 'Ocupação',
  folderId: 'folder-...' | '',
  tags: ['campanha'],
  archived: false,
  coverBlob: Blob | null,
  coverPosition: { x: 50, y: 50 },
  coverZoom: 1,
  coverShape: 'square' | 'circle',
  sheetData: {},
  isDemo: false,
  createdAt: 0,
  updatedAt: 0,
  sortOrder: 0
}
```

`sheetData` guarda os dados mecânicos da ficha. O formulário inicial de criação limita-se aos metadados da biblioteca e à imagem. Ao salvar um personagem novo, o editor completo é aberto.

## Modelo da ficha

`src/sheet-editor.js` define e normaliza os campos de identidade, Evolução, Ferimentos, Estresses, defesas, 22 perícias, inventário, poderes, rituais, parâmetros, traumas e história. As perícias são agrupadas em Resistências e Equipamentos lado a lado, com Especialidades em duas colunas abaixo. Os níveis internos continuam numéricos de 1 a 5, mas a interface os exibe como algarismos romanos I a V.

Evasão, Proteção e Convicção são recalculadas a partir do treinamento e dos equipamentos. O inventário separa armas, armaduras/escudos e suprimentos. A capacidade é calculada como 4 + treinamento em Força e não é editável manualmente. Os detalhes dos itens podem ser recolhidos. Os controles de Ferimentos e Estresses ficam integrados às barras; os valores crônicos e os limites das condições são editados em diálogos específicos.

O modelo parte da estrutura da ficha da extensão Owlbear, mas a compatibilidade ainda não é uma importação/exportação direta do formato da extensão. As funções que dependem da sala Owlbear, como rolagens compartilhadas e iniciativa, não são reproduzidas nesta versão.

## Persistência e sincronização futura

A aplicação utiliza `LocalRepository`, e não acessa o IndexedDB diretamente na camada de interface. Para sincronizar vários dispositivos, será implementado um repositório remoto com o mesmo contrato de operações da camada local.

A sincronização deverá tratar conflitos por personagem. Uma edição local offline não pode sobrescrever silenciosamente uma edição mais recente feita em outro dispositivo. O identificador de cada ficha deve permanecer estável ao sincronizar.

## Compartilhamento futuro

O compartilhamento será controlado no servidor. A interface não deve decidir permissões de acesso. As permissões mínimas previstas são `view` e `edit`, com revogação pelo proprietário. Links públicos, se existirem, devem usar tokens não previsíveis e validados pelo servidor, nunca depender apenas de um identificador de personagem.

## Testes

Os testes ficam em `tests/` e são executados com `npm test`. Eles verificam o modelo e a renderização da ficha, a validação de backups, a ordem dos salvamentos e o isolamento do cache do service worker.

## Itens ainda não implementados

- Contas, login e recuperação de senha.
- Sincronização multi-dispositivo e funcionamento offline com fila de alterações remotas.
- Compartilhamento real por usuário ou link.
- Importação/exportação direta do formato HTML/JSON da extensão Owlbear.
- Rolagens automatizadas, CHAT, iniciativa e demais ações ligadas à sala Owlbear.
- Testes automatizados de interface e migrações versionadas do esquema da ficha.
