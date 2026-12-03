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
    difficulty: 'Normal',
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
        previewSnippet: 'Identificada substância depressora do SNC com tempo de metabolização de 25-35 minutos antes do colapso mecânico das 22h18.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-02',
        title: 'Auto de Perícia Papiloscópica & Molde de Bota',
        category: 'Vestígios & Balística',
        previewSnippet: 'Molde em gesso com escala de 30 cm colhido no canteiro externo. Padrão ortopédico tamanho 42 com desgaste unilateral no salto.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-03',
        title: 'Transcrição dos Interrogatórios dos 4 Suspeitos',
        category: 'Interrogatório',
        previewSnippet: 'Depoimentos cruzados da esposa, do sócio médico, do filho herdeiro e da secretária executiva com álibis cronometrados.',
        securityLevel: 'PARCIAL'
      },
      {
        id: 'doc-04',
        title: 'Envelope Selado #03: Veredicto & Cronologia Minuto a Minuto',
        category: 'Envelope Selado',
        previewSnippet: 'Documento confidencial lacrado com a revelação irrefutável do assassino, do motivo financeiro e da prova que desmonta o álibi.',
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
    category: 'Sobrenatural & Fantasmas',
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
        previewSnippet: 'Pico sonoro de 18 Hz (infrassom) capaz de induzir paranoia e alucinações visuais em ambientes fechados.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-p2',
        title: 'Diário de Bordo Paranormal com Páginas Manuscritas',
        category: 'Evidência Oculta',
        previewSnippet: 'Anotações desesperadas da vítima sobre a porta da adega que se abria sozinha e passos no piso superior.',
        securityLevel: 'PARCIAL'
      },
      {
        id: 'doc-p3',
        title: 'Relatório Técnico do Mecanismo de Projeção Óptica',
        category: 'Vestígios & Balística',
        previewSnippet: 'Projetor miniaturizado com bateria externa encontrado camuflado atrás de um quadro a óleo do século XIX.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-p4',
        title: 'Envelope Selado: Desfecho Paranormal ou Homicídio Humano?',
        category: 'Envelope Selado',
        previewSnippet: 'Revelação completa de quem orquestrou a suposta assombração e o motivo por trás da morte do professor.',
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
    crimeDate: '03 de Novembro · 19h00',
    shortSummary:
      'Uma investigadora desaparece na mata densa. No seu acampamento abandonado, a polícia encontra uma fita gravada, um diário com páginas arrancadas e três suspeitos com relatos contraditórios.',
    fullDescription:
      'A viatura de campo da Dra. Clara Silveira foi encontrada com a porta do condutor aberta e o motor sem bateria a 4 km da estrada principal. No interior da cabana abandonada onde pernoitava, a polícia localizou mapas topográficos com coordenadas marcadas a caneta vermelha, uma fita de vídeo danificada e vestígios de combustível derramado. Três membros da equipa florestal alegam que ela se perdeu na mata.',
    difficulty: 'Difícil',
    estimatedDuration: '100 - 130 min',
    playerCount: '1 - 4 Jogadores',
    priceKz: 4000,
    evidenceImages: [
      {
        id: 'ev-img-21',
        title: 'Cartaz de Pessoas Desaparecidas',
        imageUrl: '/assets/aistudio/e4f415a5d9e8c4ed330a937056d24a7f_72896e31.jpg',
        caption: 'Boletim oficial de busca com coordenadas do último sinal de rádio transmitido.',
        tag: 'BUSCA E RESGATE',
        isVisible: true,
        order: 0
      },
      {
        id: 'ev-img-22',
        title: 'Mapa Topográfico & Fios de Conexão',
        imageUrl: '/assets/aistudio/a46d351593c9152481ab84862e7593ce_b9ed9788.jpg',
        caption: 'Mapeamento perimetral do leito do rio e cabana isolada.',
        tag: 'GEOPROFISSIONAL',
        isVisible: true,
        order: 1
      }
    ],
    investigationDocs: [
      {
        id: 'doc-f1',
        title: 'Transcrição do Último Sinal de Rádio & Fita VHS',
        category: 'Laudo Pericial',
        previewSnippet: 'Gravação truncada contendo ruído de motor de barco a motor às 18h45 na margem sul do lago.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-f2',
        title: 'Mapa Topográfico Militar com Anotações em Vermelho',
        category: 'Vestígios & Balística',
        previewSnippet: 'Ponto de coordenadas X-409 marcado como local de contaminação e descarte clandestino.',
        securityLevel: 'PARCIAL'
      },
      {
        id: 'doc-f3',
        title: 'Envelope Selado: A Localização Final e o Responsável',
        category: 'Envelope Selado',
        previewSnippet: 'Solução lacrada contendo o paradeiro da investigadora e a prova material que incrimina o autor.',
        securityLevel: 'LACRADO'
      }
    ],
    includedItems: [
      'Dossiê de Desaparecimento em PDF (14 Páginas)',
      'Transcrição da Gravação da Fita VHS',
      'Mapa Topográfico em Alta Resolução da Reserva',
      'Fichas dos 3 Suspeitos com Testemunhos',
      'Envelope Lacrado com a Resolução e Localização Final'
    ],
    vault: {
      pdfFileName: 'Dossie_Caso_0725_Floresta_Negra.pdf',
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
    createdAt: '2024-11-05T09:00:00Z',
    updatedAt: '2024-11-08T18:00:00Z'
  },
  {
    id: 'case-0118',
    caseNumber: 'CASO #0118-M',
    title: 'A Conspiração do Hotel Miramar',
    subtitle: 'Segredos na Suíte Presidencial 804',
    category: 'Fraude & Roubo',
    status: 'PUBLICADO',
    featured: false,
    coverImage: '/assets/aistudio/c20e8b631283805f32c9ef65e16e47f8_b1c67418.jpg',
    victim: {
      name: 'Carlos Mendonça',
      age: 45,
      occupation: 'Corretor Cambial & Negociador Internacional',
      biography:
        'Conhecido por intermediar fundos de investimento estrangeiros e leilões de pedras preciosas brutas.',
      photoUrl: '/assets/aistudio/f3848bdc1ba19c66c27af7c8292833e8_fa123e55.jpg'
    },
    countryRegion: 'Angola',
    location: 'Avenida Marítima, Suíte 804, Benguela',
    crimeDate: '28 de Outubro · 02h15',
    shortSummary:
      'Uma maleta contendo títulos ao portador e uma lista confidencial de contas bancárias desaparece de um hotel 5 estrelas sem violação forçada da fechadura magnética.',
    fullDescription:
      'Durante a madrugada de uma conferência de negócios, Carlos Mendonça foi encontrado trancado na casa de banho da suíte, sob efeito de narcótico de contato. A maleta de alumínio blindada foi levada. O registo da fechadura inteligente acusa apenas duas entradas no quarto.',
    difficulty: 'Fácil',
    estimatedDuration: '60 - 80 min',
    playerCount: '1 - 3 Jogadores',
    priceKz: 2500,
    evidenceImages: [
      {
        id: 'ev-img-31',
        title: 'Envelopes de Custódia Judicial',
        imageUrl: '/assets/aistudio/c20e8b631283805f32c9ef65e16e47f8_b1c67418.jpg',
        caption: 'Envelopes lacrados apreendidos na receção do hotel.',
        tag: 'DOCUMENTAL',
        isVisible: true,
        order: 0
      }
    ],
    investigationDocs: [
      {
        id: 'doc-m1',
        title: 'Relatório de Acesso da Fechadura Magnética RFID',
        category: 'Câmara de Segurança',
        previewSnippet: 'Registo de leitura de chave mestra com carimbo de tempo às 01h55 da madrugada.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-m2',
        title: 'Depoimento dos Funcionários do Turno da Noite',
        category: 'Interrogatório',
        previewSnippet: 'Relatos da recepcionista, do mensageiro e da gerente de relações VIP.',
        securityLevel: 'PARCIAL'
      },
      {
        id: 'doc-m3',
        title: 'Envelope Lacrado: A Revelação do Culpado e Rota de Saída',
        category: 'Envelope Selado',
        previewSnippet: 'Solução completa desmascarando quem clonou o cartão e levou a maleta.',
        securityLevel: 'LACRADO'
      }
    ],
    includedItems: [
      'Dossiê de Fraude Cambial em PDF (12 Páginas)',
      'Relatório de Acessos Eletrónicos das Portas do Hotel',
      'Extrato de Contas Secretas e Conversas Vazadas',
      'Envelope com a Resolução'
    ],
    vault: {
      pdfFileName: 'Dossie_Caso_0118_Hotel_Miramar.pdf',
      pdfFileSize: '1.9 MB',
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
    createdAt: '2024-11-01T14:00:00Z',
    updatedAt: '2024-11-06T11:20:00Z'
  },
  {
    id: 'case-0902',
    caseNumber: 'CASO #0902-S',
    title: 'Sombras no Sanatório dos Montes',
    subtitle: 'O Prontuário do Paciente Zero & Aparições Noturnas',
    category: 'Sobrenatural & Fantasmas',
    status: 'PUBLICADO',
    featured: false,
    coverImage: '/assets/aistudio/efc0f16d82b8a6768f7413ab851fc204_2bcdfdce.jpg',
    victim: {
      name: 'Identidade Protegida (Paciente Zero)',
      age: 39,
      occupation: 'Antigo Pesquisador Farmacêutico',
      biography:
        'Internado em regime de alta segurança após alegar conspiração em testes de novos químicos comportamentais.',
      photoUrl: '/assets/aistudio/4f441a0d10fe97a36e660c3e1aabd714_d67b8812.jpg'
    },
    countryRegion: 'Suíça',
    location: 'Ala Psiquiátrica Isolada dos Montes, Graubünden',
    crimeDate: '10 de Setembro · 03h00',
    shortSummary:
      'Um paciente com conhecimentos sigilosos é achado sem vida na cela lacrada. Câmeras falharam às 02h30 e os enfermeiros relatam aparições de sombras nos corredores.',
    fullDescription:
      'Caso misterioso detalhando supostas manifestações sobrenaturais e conspiração farmacêutica dentro de um sanatório isolado. Prontuários clínicos rasgados, testemunhos de enfermeiros aterrorizados e três médicos sob suspeita pericial.',
    difficulty: 'Difícil',
    estimatedDuration: '120 - 150 min',
    playerCount: '2 - 4 Jogadores',
    priceKz: 4500,
    evidenceImages: [
      {
        id: 'ev-img-41',
        title: 'Prontuário Psiquiátrico e Vestimenta',
        imageUrl: '/assets/aistudio/4f441a0d10fe97a36e660c3e1aabd714_d67b8812.jpg',
        caption: 'Jaleco do paciente com inscrições codificadas na gola.',
        tag: 'PSICOLOGIA FORENSE',
        isVisible: true,
        order: 0
      }
    ],
    investigationDocs: [
      {
        id: 'doc-s1',
        title: 'Prontuário Psiquiátrico do Paciente Zero',
        category: 'Laudo Pericial',
        previewSnippet: 'Ficha médica confidencial com relatos de alucinações auditivas e fórmula química anotada à margem.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-s2',
        title: 'Relatório do Apagão do Circuito Fechado às 02h30',
        category: 'Câmara de Segurança',
        previewSnippet: 'Oscilação inexplicável no gerador auxiliar e sensores térmicos desativados.',
        securityLevel: 'CONFIDENCIAL'
      },
      {
        id: 'doc-s3',
        title: 'Envelope Selado: A Solução Definitiva do Sanatório',
        category: 'Envelope Selado',
        previewSnippet: 'Dedução comprovada de como o crime foi executado e quem forjou os relatos sobrenaturais.',
        securityLevel: 'LACRADO'
      }
    ],
    includedItems: [
      'Dossiê Psiquiátrico em PDF (16 Páginas)',
      'Prontuários Clínicos e Fichas de Medicação',
      'Depoimentos da Equipa Médica Noturna',
      'Solução Lacrada com Revelação da Conspiração'
    ],
    vault: {
      pdfFileName: 'Dossie_Caso_0902_Sanatorio.pdf',
      pdfFileSize: '2.8 MB',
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
    createdAt: '2024-11-07T16:00:00Z',
    updatedAt: '2024-11-07T16:00:00Z'
  }
];
