# Histórico de alterações

## 1.0.3

- Adicionado campo Etiquetas à identidade da ficha Owlbear. As etiquetas são editáveis, separadas por vírgulas e preservadas no intercâmbio com A&A Fichas.
- O editor HTML independente também apresenta e salva as etiquetas.
- Mantida a compatibilidade do formato `aa-fichas-character` v1.

## 1.0.2

- A ficha agora possui campos separados de Nome completo e Identificação, além de Categoria (Agente ou Ameaça).
- O arquivo interoperável `.aaficha.json` pode ser exportado em **Opções da ficha → Exportar para A&A Fichas**.
- A importação aceita arquivos individuais exportados pelo site A&A Fichas e backups do site que contenham exatamente um personagem.
- Os dados de Nome completo, Identificação, categoria, etiquetas, perícias, recursos, defesas, inventário, poderes, rituais, parâmetros, traumas e história são preservados na transferência.
- Fórmulas textuais de Evasão e Proteção, como `3 + Agilidade` e `Fortitude`, são mantidas e calculadas tanto na extensão quanto no HTML independente.
- A versão HTML independente foi atualizada para preservar e calcular as fórmulas de defesa durante edição offline.
