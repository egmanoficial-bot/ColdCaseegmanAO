import type { ColdCaseItem } from '../types/case';

/**
 * Casos iniciais públicos da plataforma COLD CASE.
 * IMPORTANTE: NÃO contêm soluções reais, culpados, motivos secretos
 * ou cronologias confidenciais no código enviado ao navegador.
 */
export const INITIAL_CASES: ColdCaseItem[] = [
  {
    id: 'case-0407',
    caseNumber: 'CASO #0407-B',
    title: 'O Enigma da Mansão Belas',
    subtitle: 'A Última Noite de Arthur Montenegro',
    category: 'Homicídio',
    status: 'PUBLICADO',
    featured: true,
    coverImage: '/assets/aistudio/efc0f16d82b8a6768f7413ab851fc204_2bcdfdce.jpg',
    victim: {
      name: 'Arthur Montenegro',
      age: 58,
      occupation: 'Magnata de Investimentos & Colecionador de Arte Antiga',
      biography:
        'Fundador de um império de investimentos e proeminente mecenas cultural. Conhecido pelo temperamento meticuloso e desconfiança crônica em relação aos herdeiros nos seus últimos meses.',
      photoUrl: '/src/assets/images/victim_crime_scene_1794220155260.jpg'
    },
    countryRegion: 'Angola',
    location: 'Condomínio Quinta das Belas, Luanda',
    crimeDate: '14 de Outubro · 23h45 (Relógio parado às 22h18)',
    shortSummary:
      'Encontrado desacordado na biblioteca blindada após um apagão. O cofre foi violado sem uso de explosivos e o testamento milionário foi subtraído com uma chávena de chá com sedativo hospitalar.',
    fullDescription:
      'Durante uma violenta tempestade que provocou oscilações no fornecimento de energia, Arthur Montenegro foi encontrado estendido de bruços junto à secretária de mogno. A porta de segurança encontrava-se fechada por dentro. Atrás da tela renascentista, o cofre embutido na parede foi acionado com o código de 6 dígitos e a chave física original, sendo roubados todos os títulos executórios de dívidas e o novo testamento. Uma chávena de porcelana continha infusão de camomila com alta concentração de Midazolam de uso cirúrgico restrito.',
    difficulty: 'Intermédio',
    estimatedDuration: '90 - 120 min',
    playerCount: '1 - 4 Jogadores (Casal ou Solo)',
    priceKz: 2500,
    evidenceImages: [
      {
        id: 'ev-img-1',
        title: 'Mural de Conexões e Pistas',
        imageUrl: '/assets/aistudio/0d571a4e3a78444130cf8138ca98488a_e4f2e58d.jpg',
        caption: 'Mural forense com cruzamento de horários, rotas de saída e fotografias dos 4 suspeitos.',
        tag: 'INVESTIGAÇÃO',
        isVisible: true,
        order: 0
      },
      {
        id: 'ev-img-2',
        title: 'Auto de Autópsia & Diagrama Anatómico',
        imageUrl: '/assets/aistudio/33de820cb1329e74366c1ea0eed592e7_2ddbec92.jpg',
        caption: 'Exame cadavérico registrando contusão no punho às 22h18 e ausência de luta armada.',
        tag: 'MEDICINA LEGAL',
        isVisible: true,
        order: 1
      },
      {
        id: 'ev-img-3',
        title: 'Molde de Pegada na Lama com Escala',
        imageUrl: '/assets/aistudio/e5f4b189adb925499da2afc4e816daca_1dfdf251.jpg',
        caption: 'Pegada de bota masculina tamanho 42 com desgaste ortopédico no calcanhar esquerdo.',
        tag: 'BALÍSTICA & VESTÍGIOS',
        isVisible: true,
        order: 2
      },
      {
        id: 'ev-img-4',
        title: 'Ficha Papiloscópica Comparativa',
        imageUrl: '/assets/aistudio/d6b9fa624325c407e1123a4647311b57_99520ce0.jpg',
        caption: 'Impressões latentes recolhidas na asa da chávena de chá e na chave mestra.',
        tag: 'DATILOSCOPIA',
        isVisible: true,
        order: 3
      }
    ],
    investigationDocs: [
      {
        id: 'doc-01',
        title: 'Laudo Toxicológico do IML: Dosagem de Midazolam',
        category: 'Laudo Pericial',
        previewSnippet:
          'Identificada substância depressora do SNC com tempo de metabolização de 25-35 minutos antes do colapso mecânico das 22h18.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-02',
        title: 'Auto de Perícia Papiloscópica & Molde de Bota',
        category: 'Vestígios & Balística',
        previewSnippet:
          'Molde em gesso com escala de 30 cm colhido no canteiro externo. Padrão ortopédico tamanho 42 com desgaste unilateral no salto.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-03',
        title: 'Transcrição dos Interrogatórios dos 4 Suspeitos',
        category: 'Interrogatório',
        previewSnippet:
          'Depoimentos cruzados da esposa, do sócio médico, do filho herdeiro e da secretária executiva com álibis cronometrados.',
        securityLevel: 'PARCIAL'
      },
      {
        id: 'doc-04',
        title: 'Envelope Selado #03: Veredicto & Cronologia Minuto a Minuto',
        category: 'Envelope Selado',
        previewSnippet:
          'Documento confidencial lacrado com a revelação irrefutável do assassino, do motivo financeiro e da prova que desmonta o álibi.',
        securityLevel: 'LACRADO'
      }
    ],
    includedItems: [
      'Dossiê Policial Completo em PDF Diagramado (15 Páginas A4)',
      'Laudo Médico-Legal & Relatório Toxicológico de Midazolam',
      'Molde de Pegada na Lama com Escala Métrica de 30 cm',
      'Fichas Detalhadas dos 4 Suspeitos com Interrogatórios',
      'Registos de Câmaras CCTV e Log do Apagão de 11 minutos',
      'Recorte do Jornal com Detalhes da Noite do Crime',
      'Folha de Dedução do Investigador para Casais ou Solo',
      'Envelope Selado #03 com Solução Oficial Minuto a Minuto'
    ],
    vault: {
      pdfFileName: 'Dossie_Criminal_Caso_Mansao_Belas_15Paginas.pdf',
      pdfFileSize: '2.4 MB',
      culpritName: 'CLASSIFICADO // CONFIDENCIAL',
      culpritMotive: 'REVELAÇÃO SELADA NO ENVELOPE',
      howItHappened: 'Apenas no dossiê oficial completo',
      brokenAlibiProof: 'Apenas no dossiê oficial completo',
      stepByStepChronology: [
        'Passo 1: Confidencial',
        'Passo 2: Confidencial',
        'Passo 3: Confidencial'
      ]
    },
    createdAt: '2024-10-16T10:00:00Z',
    updatedAt: '2024-10-20T14:30:00Z'
  },
  {
    id: 'case-1309',
    caseNumber: 'CASO #1309-P',
    title: 'O Poltergeist da Colina dos Corvos',
    subtitle: 'Fenómenos Paranormais ou Crime Premeditado?',
    category: 'Sobrenatural & Paranormal',
    status: 'PUBLICADO',
    featured: false,
    coverImage: '/assets/aistudio/4f441a0d10fe97a36e660c3e1aabd714_d67b8812.jpg',
    victim: {
      name: 'Professor Gabriel Von Stauffen',
      age: 51,
      occupation: 'Pesquisador de Fenómenos Paranormais & Parapsicólogo',
      biography:
        'Autor renomado de estudos sobre manifestações espectrais e casas assombradas. Passou 3 semanas trancado na ala leste do casarão para provar a existência de aparições antes de ser encontrado sem vida.',
      photoUrl: '/assets/aistudio/4f441a0d10fe97a36e660c3e1aabd714_d67b8812.jpg'
    },
    countryRegion: 'Reino Unido',
    location: 'Casarão Secular de Raven Hill, Escócia',
    crimeDate: '31 de Outubro · 03h14',
    shortSummary:
      'Gritos espectrais ecoaram pelos corredores e o pesquisador foi achado na sala de espelhos. As testemunhas juram que viram um vulto espectral, mas a perícia achou cabos ocultos e um composto alucinógeno.',
    fullDescription:
      'Gabriel Von Stauffen organizou uma vigília paranormal na infame mansão da colina. Às 03h14, os sensores acústicos captaram variações de frequência e quebra de vidros. O corpo foi localizado cercado por anotações criptografadas e sal grosso. Os participantes juram terem presenciado o fantasma da antiga proprietária, mas a autópsia detectou inalação contínua de escopolamina e dispositivos de projeção holográfica escondidos no forro do teto.',
    difficulty: 'Difícil',
    estimatedDuration: '100 - 130 min',
    playerCount: '1 - 4 Jogadores (Casal ou Grupo)',
    priceKz: 3800,
    evidenceImages: [
      {
        id: 'ev-img-p1',
        title: 'Gravação EVP & Espectrograma de Áudio',
        imageUrl: '/assets/aistudio/0d571a4e3a78444130cf8138ca98488a_e4f2e58d.jpg',
        caption: 'Análise de frequência acústica registando voz misteriosa às 03h12 no corredor escuro.',
        tag: 'PARANORMAL & FORENSE',
        isVisible: true,
        order: 0
      },
      {
        id: 'ev-img-p2',
        title: 'Vestimenta do Pesquisador com Inscrições',
        imageUrl: '/assets/aistudio/4f441a0d10fe97a36e660c3e1aabd714_d67b8812.jpg',
        caption: 'Jaleco do parapsicólogo recolhido com resíduos de cinzas rituais e substância química.',
        tag: 'VESTÍGIOS',
        isVisible: true,
        order: 1
      }
    ],
    investigationDocs: [
      {
        id: 'doc-p1',
        title: 'Espectrograma de Frequências & Áudio EVP das 03h14',
        category: 'Laudo Pericial',
        previewSnippet:
          'Pico sonoro de 18 Hz (infrassom) capaz de induzir paranoia e alucinações visuais em ambientes fechados.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-p2',
        title: 'Diário de Bordo Paranormal com Páginas Manuscritas',
        category: 'Evidência Oculta',
        previewSnippet:
          'Anotações desesperadas da vítima sobre a porta da adega que se abria sozinha e passos no piso superior.',
        securityLevel: 'PARCIAL'
      },
      {
        id: 'doc-p3',
        title: 'Relatório Técnico do Mecanismo de Projeção Óptica',
        category: 'Vestígios & Balística',
        previewSnippet:
          'Projetor miniaturizado com bateria externa encontrado camuflado atrás de um quadro a óleo do século XIX.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-p4',
        title: 'Envelope Selado: Desfecho Paranormal ou Homicídio Humano?',
        category: 'Envelope Selado',
        previewSnippet:
          'Revelação completa de quem orquestrou a suposta assombração e o motivo por trás da morte do professor.',
        securityLevel: 'LACRADO'
      }
    ],
    includedItems: [
      'Dossiê Sobrenatural Completo em PDF (14 Páginas)',
      'Transcrição dos Registos de Áudio EVP e Eletromagnéticos',
      'Planta Arquitetônica da Mansão com Rotas Ocultas',
      'Depoimento dos 3 Médiuns e Convidados da Sessão',
      'Envelope Lacrado com a Resolução e Quebra da Farsa'
    ],
    vault: {
      pdfFileName: 'Dossie_Sobrenatural_Caso_Colina_Corvos.pdf',
      pdfFileSize: '2.5 MB',
      culpritName: 'CLASSIFICADO // CONFIDENCIAL',
      culpritMotive: 'REVELAÇÃO SELADA NO ENVELOPE',
      howItHappened: 'Apenas no dossiê oficial completo',
      brokenAlibiProof: 'Apenas no dossiê oficial completo',
      stepByStepChronology: [
        'Passo 1: Confidencial',
        'Passo 2: Confidencial',
        'Passo 3: Confidencial'
      ]
    },
    createdAt: '2024-11-02T18:00:00Z',
    updatedAt: '2024-11-08T12:00:00Z'
  },
  {
    id: 'case-0725',
    caseNumber: 'CASO #0725-F',
    title: 'O Desaparecimento na Floresta Negra',
    subtitle: 'O Mistério da Cabana Abandonada',
    category: 'Desaparecimento',
    status: 'PUBLICADO',
    featured: false,
    coverImage: '/assets/aistudio/e4f415a5d9e8c4ed330a937056d24a7f_72896e31.jpg',
    victim: {
      name: 'Dra. Clara Silveira',
      age: 28,
      occupation: 'Bióloga e Pesquisadora Ambiental',
      biography:
        'Especialista em ecossistemas fluviais. Desapareceu misteriosamente durante uma expedição solitária de recolha de amostras de solo perto da antiga represa.',
      photoUrl: '/assets/aistudio/e4f415a5d9e8c4ed330a937056d24a7f_72896e31.jpg'
    },
    countryRegion: 'Alemanha',
    location: 'Reserva Florestal do Vale Sombrio, Baden-Württemberg',
    crimeDate: '19 de Novembro · Último sinal às 17h42',
    shortSummary:
      'A tenda de investigação foi encontrada intacta com o caderno de campo aberto a meio de uma frase. O último registo GPS aponta para uma cabana fechada há trinta anos.',
    fullDescription:
      'A Dra. Clara Silveira enviou uma mensagem de voz encriptada ao orientador afirmando ter descoberto descargas químicas ilegais no rio subterrâneo. Três horas depois, o seu transmissor satélite cessou emissão junto às ruínas de uma antiga estação madeireira. No local havia marcas recentes de pneumáticos pesados e duas chávenas ainda mornas.',
    difficulty: 'Fácil',
    estimatedDuration: '60 - 90 min',
    playerCount: '1 - 4 Jogadores (Iniciante / Casal)',
    priceKz: 3500,
    evidenceImages: [
      {
        id: 'ev-img-f1',
        title: 'Mapa Topográfico com Rastro GPS',
        imageUrl: '/assets/aistudio/e4f415a5d9e8c4ed330a937056d24a7f_72896e31.jpg',
        caption: 'Coordenadas recolhidas antes do corte de sinal na margem oeste do ribeiro.',
        tag: 'GEOLOCALIZAÇÃO',
        isVisible: true,
        order: 0
      },
      {
        id: 'ev-img-f2',
        title: 'Registo Fotográfico de Campo',
        imageUrl: '/assets/aistudio/a357fb842cb2034726e1840ad2bc72b0_cf494e72.jpg',
        caption: 'Polaroids recuperadas da mochila térmica abandonada junto ao trilho norte.',
        tag: 'VESTÍGIOS',
        isVisible: true,
        order: 1
      }
    ],
    investigationDocs: [
      {
        id: 'doc-f1',
        title: 'Relatório Laboratorial das Amostras de Água',
        category: 'Laudo Pericial',
        previewSnippet:
          'Presença de solventes industriais compatíveis com uma instalação privada a 4 km rio acima.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-f2',
        title: 'Transcrição das Mensagens de Voz de Emergência',
        category: 'Interrogatório',
        previewSnippet:
          'Áudio cortado aos 14 segundos após menção a uma viatura todo-o-terreno sem matrícula.',
        securityLevel: 'PARCIAL'
      },
      {
        id: 'doc-f3',
        title: 'Envelope Selado: Destino da Pesquisadora & Responsável',
        category: 'Envelope Selado',
        previewSnippet:
          'Reconstituição integral dos factos e localização exata para fecho do processo.',
        securityLevel: 'LACRADO'
      }
    ],
    includedItems: [
      'Dossiê Completo em PDF Diagramado (14 Páginas A4)',
      'Mapa do Trilho Florestal e Registos GPS',
      'Transcrições dos Guardas Florestais e Colegas',
      'Folha de Dedução do Investigador',
      'Envelope Selado com a Solução Oficial'
    ],
    vault: {
      pdfFileName: 'Dossie_Desaparecimento_Floresta_Negra.pdf',
      pdfFileSize: '2.1 MB',
      culpritName: 'CLASSIFICADO // CONFIDENCIAL',
      culpritMotive: 'REVELAÇÃO SELADA NO ENVELOPE',
      howItHappened: 'Apenas no dossiê oficial completo',
      brokenAlibiProof: 'Apenas no dossiê oficial completo',
      stepByStepChronology: [
        'Passo 1: Confidencial',
        'Passo 2: Confidencial',
        'Passo 3: Confidencial'
      ]
    },
    createdAt: '2024-11-12T15:00:00Z',
    updatedAt: '2024-11-18T11:20:00Z'
  },
  {
    id: 'case-0512',
    caseNumber: 'CASO #0512-L',
    title: 'Sombras no Porto do Lobito',
    subtitle: 'O Contentor Lacrado do Cais 4',
    category: 'Fraude & Roubo',
    status: 'PUBLICADO',
    featured: false,
    coverImage: '/assets/aistudio/a357fb842cb2034726e1840ad2bc72b0_cf494e72.jpg',
    victim: {
      name: 'Mateus Kandimba',
      age: 44,
      occupation: 'Despachante Aduaneiro Sénior',
      biography:
        'Com 18 anos de serviço no terminal marítimo, preparava-se para entregar uma auditoria interna sobre mercadorias desaparecidas quando foi dado como desaparecido durante o turno da madrugada.',
      photoUrl: '/assets/aistudio/c20e8b631283805f32c9ef65e16e47f8_b1c67418.jpg'
    },
    countryRegion: 'Angola',
    location: 'Terminal Marítimo do Lobito, Benguela',
    crimeDate: '03 de Dezembro · 01h50',
    shortSummary:
      'O manifesto de carga foi adulterado minutos antes da saída do navio. Uma pasta com selos oficiais e três bilhetes de embarque ligam o esquema a um dos quatro colegas de turno.',
    fullDescription:
      'Durante uma madrugada de nevoeiro cerrado no Porto do Lobito, o sistema de controlo de contentores registou uma autorização manual feita com o cartão magnético do despachante Mateus Kandimba — vinte minutos depois de a portaria sul confirmar a sua saída a pé. Dentro do contentor nº 418 foram encontrados apenas envelopes rasgados e um relógio partido.',
    difficulty: 'Intermédio',
    estimatedDuration: '80 - 110 min',
    playerCount: '1 - 4 Jogadores (Casal ou Solo)',
    priceKz: 2500,
    evidenceImages: [
      {
        id: 'ev-img-l1',
        title: 'Evidências Fotográficas do Cais 4',
        imageUrl: '/assets/aistudio/a357fb842cb2034726e1840ad2bc72b0_cf494e72.jpg',
        caption: 'Pasta documental encontrada junto às gruas de carga do terminal sul.',
        tag: 'CENA DO CRIME',
        isVisible: true,
        order: 0
      },
      {
        id: 'ev-img-l2',
        title: 'Envelopes Aduaneiros Apreendidos',
        imageUrl: '/assets/aistudio/c20e8b631283805f32c9ef65e16e47f8_b1c67418.jpg',
        caption: 'Selos numerados com assinaturas divergentes no manifesto das 01h42.',
        tag: 'DOCUMENTAL',
        isVisible: true,
        order: 1
      }
    ],
    investigationDocs: [
      {
        id: 'doc-l1',
        title: 'Log Electrónico das Cancelas do Cais 4',
        category: 'Câmara de Segurança',
        previewSnippet:
          'Divergência de 19 minutos entre o registo biométrico do portão principal e a abertura do contentor.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-l2',
        title: 'Depoimentos da Equipa de Turno Noturno',
        category: 'Interrogatório',
        previewSnippet:
          'Quatro testemunhos com versões incompatíveis sobre quem tinha a segunda via do cartão de acesso.',
        securityLevel: 'PARCIAL'
      },
      {
        id: 'doc-l3',
        title: 'Envelope Selado: Autor do Desvio & Rota da Carga',
        category: 'Envelope Selado',
        previewSnippet:
          'Explicação completa da fraude portuária e do álibi forjado no turno da madrugada.',
        securityLevel: 'LACRADO'
      }
    ],
    includedItems: [
      'Dossiê Completo em PDF Diagramado (14 Páginas A4)',
      'Manifestos Aduaneiros & Registos das Cancelas',
      'Interrogatórios dos 4 Suspeitos do Terminal',
      'Folha de Dedução do Investigador',
      'Envelope Selado com a Solução Oficial'
    ],
    vault: {
      pdfFileName: 'Dossie_Porto_Lobito_14Paginas.pdf',
      pdfFileSize: '2.2 MB',
      culpritName: 'CLASSIFICADO // CONFIDENCIAL',
      culpritMotive: 'REVELAÇÃO SELADA NO ENVELOPE',
      howItHappened: 'Apenas no dossiê oficial completo',
      brokenAlibiProof: 'Apenas no dossiê oficial completo',
      stepByStepChronology: [
        'Passo 1: Confidencial',
        'Passo 2: Confidencial',
        'Passo 3: Confidencial'
      ]
    },
    createdAt: '2024-11-22T09:00:00Z',
    updatedAt: '2024-11-28T16:40:00Z'
  }
];
