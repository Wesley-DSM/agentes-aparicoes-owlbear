# Agentes & Aparições | Ficha para Owlbear Rodeo

**Versão da extensão:** 1.0.5

## Instalar no Owlbear Rodeo

**Manifesto da extensão:** [Adicionar Ficha A&A ao Owlbear Rodeo](https://wesley-dsm.github.io/agentes-aparicoes-owlbear/manifest.json)

**Página pública:** https://wesley-dsm.github.io/agentes-aparicoes-owlbear/

Adicione o endereço do manifesto à lista de extensões do Owlbear Rodeo. A extensão é atualizada pela publicação do repositório no GitHub Pages.

## Como abrir a ficha

Selecione um token na camada **Personagens** (`CHARACTER`) e abra seu menu de contexto. No computador, clique com o botão direito; em dispositivos touch, use o menu de contexto do Owlbear. Selecione **Ficha A&A**.

Os dados da ficha são salvos nos metadados do token e permanecem associados a ele na sala.

## Funções disponíveis

- **Ficha de personagem:** Nome completo, Identificação, Categoria (Agente ou Ameaça), Etiquetas, Classe, Organização, Ocupação, Evolução, Ferimentos, Estresses, defesas, Convicção e 22 perícias.
- **Inventário:** cadastro e edição de armas, armaduras, escudos e suprimentos. Equipamentos podem participar dos cálculos de ataques e defesas.
- **Poderes e rituais:** registro de habilidades, traços e descrições com formatação e referências a perícias.
- **Rolagens:** testes de perícia e rolagens de dados compartilhados no CHAT, com DT, rerrolagens e resultados visíveis aos participantes.
- **CHAT:** mensagens, rolagens, ataques e usos de poderes e rituais, com histórico compartilhado e reações.
- **Iniciativa:** controle de turnos e rodadas, com opção de exibir recursos, defesas e perícias dos personagens.
- **Aparência dos tokens:** personalização da posição e da apresentação de nomes, barras e defesas na cena.
- **Aparência individual:** temas Owlbear e Personalizado. O tema personalizado permite ajustar cores, transparência e arredondamento sem alterar a interface dos demais participantes.
- **Uso em dispositivos móveis:** interface adaptada a telas menores e controles por toque.

## Exportar e importar fichas

Em **Opções da ficha**, use **Exportar para A&A Fichas** para gerar um arquivo JSON individual `.aaficha.json`, próprio para transferir o personagem para a biblioteca do site.

Para importar, use **Opções da ficha → Importar ficha**. A extensão aceita JSON individual `.aaficha.json` exportado pelo site, backup JSON do site contendo exatamente um personagem e arquivos HTML independentes gerados por versões anteriores da extensão. A importação de HTML foi mantida para recuperar arquivos antigos; a extensão 1.0.4 não oferece mais exportação nem edição offline em HTML.

A transferência mantém Nome completo, Identificação, Categoria, Etiquetas (editáveis e separadas por vírgulas), classe, organização, ocupação, evolução, recursos, defesas, perícias, inventário, poderes, rituais, parâmetros, traumas e história. Pastas, arquivamento e imagem de capa da biblioteca são específicos do site; a imagem do token é administrada separadamente pelo Owlbear. Um backup completo do site com vários personagens deve ser dividido em exportações individuais antes de ser importado, pois cada ficha importada é associada ao token atualmente selecionado.

## Referência e licença

A geometria das barras foi adaptada de [Bubbles for Owlbear Rodeo](https://github.com/SeamusFinlayson/Bubbles-for-Owlbear-Rodeo), por Seamus Finlayson e Owlbear Rodeo, sob licença GNU GPL v3. Consulte os arquivos `LICENSE` e `THIRD_PARTY_NOTICES.md`.
