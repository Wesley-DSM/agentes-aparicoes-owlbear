# Formato de conteúdo A&A Fichas, versão 1

O catálogo do site é armazenado separadamente das fichas. Um arquivo JSON pode substituir o catálogo inteiro ou aplicar alterações pontuais. O formato usa identificadores estáveis (`id`) para localizar cada item.

## Campos gerais

```json
{
  "format": "aa-fichas-content",
  "version": 1,
  "mode": "merge",
  "metadata": {
    "game": "Agentes & Aparições",
    "bookVersion": "Alpha 0.8",
    "source": "Capítulo e páginas de origem",
    "note": "Observações sobre esta edição"
  },
  "powers": [],
  "rituals": [],
  "equipment": []
}
```

As três listas podem ser usadas em um arquivo completo (`mode: "replace"`). Em atualizações pontuais (`mode: "merge"`), inclua somente as listas que serão alteradas. Uma lista omitida permanece intacta.

## Itens

Poder:

```json
{
  "id": "power-combatente-exemplo",
  "name": "Nome do Poder",
  "className": "Combatente",
  "traits": "Ação · Reação",
  "description": "Descrição completa do poder."
}
```

Ritual:

```json
{
  "id": "ritual-exemplo",
  "name": "Nome do Ritual",
  "circles": 1,
  "duration": "Instantâneo",
  "range": "Toque",
  "target": "Um ser",
  "description": "Efeito principal.",
  "modifications": [
    {
      "name": "Efeito Aumentado",
      "circles": 1,
      "requirements": "",
      "description": "Descrição da modificação."
    }
  ]
}
```

Equipamento:

```json
{
  "id": "equip-arma-exemplo",
  "name": "Nome do Equipamento",
  "type": "weapon",
  "group": "Armas Simples",
  "description": "Observações adicionais.",
  "data": {
    "skill": "armas-simples",
    "damage": "2 + Força",
    "critical": 1,
    "hands": 1,
    "spaces": 1,
    "engates": 1,
    "range": "Corporal: 1m",
    "traits": ["Multiataque"],
    "other": ["Aparar"]
  }
}
```

Tipos de equipamento aceitos: `weapon`, `armor`, `shield`, `supply` e `accessory`. Os dados técnicos são específicos ao tipo e os campos extras podem ser preservados para futuras revisões.

## Atualizações pontuais

Um arquivo `merge` pode atualizar, adicionar ou excluir itens sem modificar as outras entradas. O `id` precisa ser igual ao do item existente para atualizá-lo.

```json
{
  "format": "aa-fichas-content",
  "version": 1,
  "mode": "merge",
  "powers": [
    {
      "id": "power-combatente-exemplo",
      "name": "Nome revisado",
      "className": "Combatente",
      "traits": "Ação",
      "description": "Texto revisado."
    },
    {
      "id": "power-combatente-novo",
      "name": "Poder novo",
      "className": "Combatente",
      "traits": "",
      "description": "Texto novo."
    },
    {
      "id": "power-combatente-remover",
      "_delete": true
    }
  ]
}
```

O arquivo completo usa `mode: "replace"` e deve conter `powers`, `rituals` e `equipment`. A substituição solicita confirmação no site. A mesclagem aplica apenas os IDs e as listas presentes no arquivo.

## Independência das fichas

Ao escolher um item na janela Adicionar, o site copia as informações para a ficha. Depois disso, o item da ficha pode ser editado livremente. Alterar ou remover o item no catálogo não altera personagens que já o receberam.

## Limites e observações da Alpha 0.8

O catálogo inicial foi transcrito da Alpha 0.8. Os dez Acessórios estão configurados com `data.spaces: 1`. Ao carregar uma biblioteca antiga da Alpha 0.8, o site migra os acessórios com `data.spacesUnspecified: true` e custo 0 para 1 Espaço, removendo a marcação antiga. Valores não nulos já ajustados manualmente são preservados.
