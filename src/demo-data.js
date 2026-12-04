const now = Date.now();
const demoCharacters = [
  {
    id: '550e8400-e29b-41d4-a716-446655440001', name: 'Helena Duarte', kind: 'agent', role: 'Especialista',
    organization: 'Instituto', occupation: 'Investigadora', folderId: '', tags: ['exemplo', 'investigação'],
    archived: false, coverBlob: null, coverPosition: { x: 50, y: 48 }, portraitKey: 'helena',
    sheetData: {}, createdAt: now - 6 * 86400000, updatedAt: now - 2 * 3600000, sortOrder: 6, isDemo: true
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440002', name: 'Ícaro Vale', kind: 'agent', role: 'Combatente',
    organization: 'EMPAP', occupation: 'Agente de campo', folderId: '', tags: ['exemplo', 'combate'],
    archived: false, coverBlob: null, coverPosition: { x: 50, y: 48 }, portraitKey: 'icaro',
    sheetData: {}, createdAt: now - 5 * 86400000, updatedAt: now - 8 * 3600000, sortOrder: 5, isDemo: true
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440003', name: 'Joana Ferraz', kind: 'agent', role: 'Exorcista',
    organization: 'Instituto', occupation: 'Consultora', folderId: '', tags: ['exemplo', 'rituais'],
    archived: false, coverBlob: null, coverPosition: { x: 50, y: 48 }, portraitKey: 'joana',
    sheetData: {}, createdAt: now - 4 * 86400000, updatedAt: now - 14 * 3600000, sortOrder: 4, isDemo: true
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440004', name: 'Marcos Vidal', kind: 'agent', role: 'Monstruoso',
    organization: 'Paralink', occupation: 'Segurança', folderId: '', tags: ['exemplo'],
    archived: false, coverBlob: null, coverPosition: { x: 50, y: 48 }, portraitKey: 'marcos',
    sheetData: {}, createdAt: now - 3 * 86400000, updatedAt: now - 1 * 86400000, sortOrder: 3, isDemo: true
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440005', name: 'Aparição do Poço', kind: 'threat', role: 'Aparição',
    organization: '', occupation: '', folderId: '', tags: ['exemplo', 'ameaça'],
    archived: false, coverBlob: null, coverPosition: { x: 50, y: 48 }, portraitKey: 'poco',
    sheetData: {}, createdAt: now - 2 * 86400000, updatedAt: now - 20 * 3600000, sortOrder: 2, isDemo: true
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440006', name: 'O Homem Oco', kind: 'threat', role: 'Criatura',
    organization: '', occupation: '', folderId: '', tags: ['exemplo', 'ameaça'],
    archived: false, coverBlob: null, coverPosition: { x: 50, y: 48 }, portraitKey: 'oco',
    sheetData: {}, createdAt: now - 1 * 86400000, updatedAt: now - 4 * 3600000, sortOrder: 1, isDemo: true
  }
];

export { demoCharacters };
