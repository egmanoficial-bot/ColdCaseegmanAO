import { CaseDossier } from '../types/case';

export interface ForensicPhotoEvidence {
  id: string;
  code: string;
  title: string;
  tag: string;
  description: string;
  imagePath: string;
  forensicNote: string;
}

export const FORENSIC_GALLERY: ForensicPhotoEvidence[] = [
  {
    id: 'photo-1',
    code: 'PROVA TÉCNICA #01',
    title: 'Mural Geral de Conexões e Rotas de Fuga',
    tag: 'PLANEAMENTO',
    description: 'Quadro de cortiça apreendido no local de investigação cruzando horários de tráfego, rotas de saída e suspeitos.',
    imagePath: '/assets/aistudio/0d571a4e3a78444130cf8138ca98488a_e4f2e58d.jpg',
    forensicNote: 'A linha vermelha conecta o portão norte da mansão ao anexo dos fundos onde a pegada foi identificada.'
  },
  {
    id: 'photo-2',
    code: 'PROVA TÉCNICA #02',
    title: 'Auto de Exame Cadavérico com Diagrama Anatómico',
    tag: 'MEDICINA LEGAL',
    description: 'Ficha oficial aberta do gabinete forense contendo esquema de contusões, marcas corporais e laudo toxicológico.',
    imagePath: '/assets/aistudio/33de820cb1329e74366c1ea0eed592e7_2ddbec92.jpg',
    forensicNote: 'Contusão leve no punho direito sugere tentativa de agarrar o tampo da secretária no instante do desmaio às 22h18.'
  },
  {
    id: 'photo-3',
    code: 'PROVA TÉCNICA #03',
    title: 'Molde Forense de Pegada na Lama com Escala Métrica',
    tag: 'BALÍSTICA & VESTÍGIOS',
    description: 'Marca de bota de sola de borracha tamanho 42 recolhida no canteiro exterior junto à janela dos fundos da biblioteca.',
    imagePath: '/assets/aistudio/e5f4b189adb925499da2afc4e816daca_1dfdf251.jpg',
    forensicNote: 'Desgaste assimétrico no calcanhar esquerdo coincide com calçado ortopédico utilizado pelo Dr. Tiago Valente.'
  },
  {
    id: 'photo-4',
    code: 'PROVA TÉCNICA #04',
    title: 'Fichas Papiloscópicas e Comparação Datiloscópica',
    tag: 'IMPRESSÕES DIGITAIS',
    description: 'Cartão de recolha de impressões digitais da chávena de porcelana e maçaneta interna da biblioteca.',
    imagePath: '/assets/aistudio/d6b9fa624325c407e1123a4647311b57_99520ce0.jpg',
    forensicNote: 'Vestígio parcial do polegar direito identificado na asa da chávena de camomila.'
  },
  {
    id: 'photo-5',
    code: 'PROVA TÉCNICA #05',
    title: 'Polaroids da Cena: Fita de Isolamento e Objeto Contundente',
    tag: 'CENA DO CRIME',
    description: 'Registo fotográfico imediato tirado pela equipa pericial ao romper o isolamento da biblioteca.',
    imagePath: '/assets/aistudio/a357fb842cb2034726e1840ad2bc72b0_cf494e72.jpg',
    forensicNote: 'O giz branco delimita a posição exata da queda de Arthur Montenegro junto ao tapete persa.'
  },
  {
    id: 'photo-6',
    code: 'PROVA TÉCNICA #06',
    title: 'Arquivo Histórico: Envelopes de Estudos de Casos 31 & 7253',
    tag: 'CUSTÓDIA JUDICIAL',
    description: 'Envelopes de arquivo manila originais contendo os testamentos prévios e o contrato de dívida da clínica.',
    imagePath: '/assets/aistudio/c20e8b631283805f32c9ef65e16e47f8_b1c67418.jpg',
    forensicNote: 'O envelope relativo à dívida de 45 milhões do Dr. Tiago estava rasgado e vazio no interior do cofre.'
  },
  {
    id: 'photo-7',
    code: 'PROVA TÉCNICA #07',
    title: 'Edição Especial de Notícia: Escândalo Financeiro & Homicídio',
    tag: 'IMPRENSA',
    description: 'Jornal de grande circulação detalhando as disputas de herança e a intervenção da polícia de homicídios.',
    imagePath: '/assets/aistudio/93770ed478e12dda622898c2e9fcc80e_589484a1.jpg',
    forensicNote: 'A publicação acelerou o desespero do autor para ocultar os recibos antes da auditoria matinal.'
  },
  {
    id: 'photo-8',
    code: 'PROVA TÉCNICA #08',
    title: 'Ficha de Registro Criminal & Antecedentes dos Suspeitos',
    tag: 'INTERROGATÓRIO',
    description: 'Painel com histórico de ocorrências e fichamento criminal dos quatro indivíduos que estavam na mansão.',
    imagePath: '/assets/aistudio/f3848bdc1ba19c66c27af7c8292833e8_fa123e55.jpg',
    forensicNote: 'Revela denúncias anteriores de fraude em prescrições médicas arquivadas por falta de provas há 3 anos.'
  }
];

export const CASE_DATA: CaseDossier = {
  caseNumber: "PIC-LU-2024/0407-B",
  title: "O Enigma da Mansão Belas: O Caso Arthur Montenegro",
  location: "Condomínio Privado Quinta das Belas, Luanda, Angola",
  date: "14 de Outubro de 2024 - 23h45",
  victimName: "Arthur Montenegro",
  victimAge: 58,
  victimOccupation: "Magnata de Investimentos & Colecionador de Arte",
  caseSummary:
    "Na noite de 14 de Outubro de 2024, durante uma violenta tempestade em Belas, Arthur Montenegro foi encontrado desacordado em sua biblioteca privativa com a tranca electrónica ativada por dentro. O cofre blindado embutido atrás da tela de pintura foi aberto sem o uso de explosivos, subtraindo-se o testamento oficial e títulos executórios de dívidas no valor de mais de 45 milhões de Kwanzas. No chão, a perícia recolheu uma chávena quebrada com infusão aromática com altas concentrações de Midazolam (sedativo hospitalar). O relógio de pulso parou exatamente às 22h18.",
  medicalReport: {
    coroner: "Dr. Ernesto Kiala — Chefe de Perícia Toxicológica e Médico-Legal",
    preliminaryFinding: "Choque farmacológico agudo por ingestão de composto depressor do sistema nervoso central",
    timeOfIncident: "Janela crítica de ingestão: 21h35 a 21h45 | Paragem mecânica: 22h18",
    substanceFound: "Midazolam Líquido 15mg/3ml (Fórmula injetável/oral restrita a bloco operatório)",
    details: [
      "Ausência de marcas de agulha: a substância foi ingerida por via oral dissolvida no chá de camomila morno com açúcar mascavo.",
      "A absorção biológica gástrica do Midazolam exige entre 25 a 35 minutos para provocar sonolência irreversível e colapso motor total.",
      "A queda física da vítima ocorreu às 22h18, provocando a rutura do vidro mineral do relógio Patek Philippe ao bater no canto chanfrado da mesa.",
      "Na pele do punho direito da vítima foram detectados microresíduos de látex esterilizado sem pó, compatíveis com luvas cirúrgicas profissionais."
    ],
    conclusion:
      "A vítima confiava plenamente em quem lhe serviu a bebida. A porta de segurança não apresentava arrombamento por chave de fendas ou pé de cabra. A administração foi premeditada para garantir a abertura voluntária do cofre enquanto a vítima ainda conseguia articular o segredo de 6 dígitos."
  },
  newsClipping: {
    newspaperName: "O Diário de Luanda — Caderno Investigativo",
    headline: "TRAGÉDIA NA QUINTA DAS BELAS: MAGNATA ARTHUR MONTENEGRO SEDADO E COFRE MILIONÁRIO SAQUEADO",
    editionDate: "16 de Outubro de 2024",
    article:
      "Uma das investigações mais sigilosas do ano mobilizou equipas do Serviço de Investigação Criminal até à luxuosa propriedade de Belas. Fontes internas confirmam que documentos estratégicos que definiriam a falência de clínicas e a exclusão de herdeiros foram levados da biblioteca. A família alega inocência, mas a perícia trabalha com a certeza de que o autor conhecia a chave física mestra e os pontos cegos das câmaras de segurança durante o apagão do gerador."
  },
  suspects: [
    {
      id: "suspect-1",
      name: "Dra. Sofia Albuquerque",
      age: 34,
      role: "Esposa & Curadora de Obras de Arte",
      photoUrl: "/src/assets/images/suspect_sofia_1794220155978.jpg",
      relation: "Casada há 4 anos com a vítima (separação de bens em litígio)",
      motive: "Arthur descobriu que Sofia transferiu sigilosamente 18 milhões de Kwanzas para uma conta offshore e ameaçou deserdá-la no novo testamento que seria assinado no dia seguinte.",
      alibi: "Afirma que permaneceu no quarto de hóspedes do piso superior a ler e a tomar um banho de imersão entre as 21h15 e as 23h30.",
      contradiction: "O registo magnético da fechadura do quarto indica abertura da porta às 21h48 e fechamento às 22h25. No entanto, ela foi vista no piso inferior pela empregada doméstica às 22h00.",
      fingerprintsFound: false,
      testimony:
        "«O Arthur estava furioso no jantar. Ele disse que ia nos desmascarar a todos. Eu subi para o quarto porque não aguentava mais os gritos dele. Não entrei na biblioteca e não sei quem preparou o chá.»",
      psychReport:
        "Postura defensiva calculada. Fala pausadamente e desvia o olhar ao ser questionada sobre a sua ausência de 37 minutos registada no leitor electrónico."
    },
    {
      id: "suspect-2",
      name: "Dr. Tiago Valente",
      age: 42,
      role: "Médico Cardiologista & Sócio Comercial",
      photoUrl: "/src/assets/images/suspect_tiago_1794220157102.jpg",
      relation: "Médico particular de Arthur e co-investidor na Clínica Belas Vida",
      motive: "Arthur financiou 45 milhões de Kwanzas para a clínica de Tiago. Ao descobrir fraudes nos balanços, Arthur marcou a execução judicial da hipoteca para a manhã do dia 15 de Outubro.",
      alibi: "Declarou estar de plantão presencial no bloco cirúrgico da Clínica Sagrada Esperança entre 20h00 e 02h00.",
      contradiction: "O livro de registo hospitalar atesta que Tiago ausentou-se às 21h12 alegando 'emergência particular externa'. O seu carro foi captado pelo radar na via expressa sentido Belas às 21h36. Além disso, a pegada na lama (molde nº 03) calça bota tamanho 42 com compensação ortopédica idêntica à dele.",
      fingerprintsFound: true,
      testimony:
        "«O Arthur era meu amigo e padrinho. Eu prescrevi sedativos para ele há dias porque ele sofria de insónia crónica. Como médico, conheço os riscos. Eu não precisava roubar nada, estávamos renegociando os prazos da clínica civilizadamente.»",
      psychReport:
        "Traços de narcisismo clínico e arrogância intelectual. Tenta invalidar as perguntas da perícia argumentando que a polícia não tem conhecimento farmacológico para interpretar o laudo."
    },
    {
      id: "suspect-3",
      name: "Leonardo Montenegro",
      age: 26,
      role: "Filho Primogénito da Vítima",
      photoUrl: "/src/assets/images/suspect_tiago_1794220157102.jpg",
      relation: "Filho do primeiro casamento de Arthur",
      motive: "Dívidas acumuladas em jogos de azar clandestinos com ameaças de morte por agiotas. Arthur suspendeu as suas mesadas e o ameaçou formalmente com deserdação.",
      alibi: "Afirma que passou a noite inteira num bar e lounge na Ilha de Luanda com amigos até às 03h00.",
      contradiction: "A torre telefónica de Belas registou conexão do seu telemóvel às 21h45 a menos de 500 metros da mansão. O seu carro passou na portagem do Morro Bento às 21h25.",
      fingerprintsFound: true,
      testimony:
        "«Eu admito que fui à mansão tentar implorar dinheiro para ele! Mas a porta da biblioteca estava com a luz fraca e trancada. Bati, ninguém respondeu, fiquei com medo e fui embora. Não tenho estômago para ferir o meu pai!»",
      psychReport:
        "Personalidade imatura, instável e impulsiva. Entra em pânico sob pressão e chora com facilidade, padrão incompatível com a limpeza metodológica da cena do crime."
    },
    {
      id: "suspect-4",
      name: "Mariana Prado",
      age: 29,
      role: "Secretária Executiva & Gestora Residencial",
      photoUrl: "/src/assets/images/suspect_sofia_1794220155978.jpg",
      relation: "Assistente pessoal confidencial há 6 anos, possuía acesso às senhas e chaves",
      motive: "Desvio contínuo de faturas corporativas da fundação. Uma auditoria surpresa que começaria no dia 15 iria revelar o sumiço de 12 milhões de Kwanzas.",
      alibi: "Afirma que deixou a residência às 19h30 após preparar a bandeja de chá de ervas e a correspondência do patrão.",
      contradiction: "O cartão magnético master atribuído a Mariana foi acionado no painel de controlo do alarme do corredor às 22h12, exatamente 6 minutos antes do colapso de Arthur.",
      fingerprintsFound: false,
      testimony:
        "«Eu dediquei os melhores anos da minha juventude ao senhor Arthur. Eu conhecia o cofre porque era eu que organizava os arquivos. Ele próprio confiava mais em mim do que nos filhos ou na esposa.»",
      psychReport:
        "Frieza comportamental e compostura de ferro. Responde apenas o estritamente perguntado, demonstrando autocontrolo emocional treinado."
    }
  ],
  evidences: [
    {
      id: "ev-1",
      code: "EVIDÊNCIA #01",
      title: "Chávena de Chá de Camomila com Sedativo",
      category: "forense",
      description: "Porcelana quebrada sobre a secretária de mogno. Vestígios de infusão aromatizada com resíduos de Midazolam líquido sem odor.",
      significance: "O assassino preparou ou serviu a bebida logo antes de as portas serem trancadas.",
      date: "14/10/2024",
      time: "21h38",
      imageUrl: "/assets/aistudio/a357fb842cb2034726e1840ad2bc72b0_cf494e72.jpg"
    },
    {
      id: "ev-2",
      code: "EVIDÊNCIA #02",
      title: "Molde Forense da Pegada de Bota na Lama",
      category: "forense",
      description: "Pegada profunda com marcas de sulcos industriais de bota masculina tamanho 42 no jardim dos fundos, debaixo da janela.",
      significance: "Comprova que o autor utilizou a janela para escapar ou verificar a vulnerabilidade da biblioteca durante o apagão.",
      date: "14/10/2024",
      time: "23h50",
      imageUrl: "/assets/aistudio/e5f4b189adb925499da2afc4e816daca_1dfdf251.jpg"
    },
    {
      id: "ev-3",
      code: "EVIDÊNCIA #03",
      title: "Bilhete Carbonizado na Lareira da Biblioteca",
      category: "documento",
      description: "Fragmento com timbre bancário: «...o teu silêncio foi comprado, mas o preço subiu. Se não entregares o original até às 22h...»",
      significance: "Comprova chantagem e marcação de encontro secreto dentro da biblioteca na hora fatal.",
      date: "14/10/2024",
      time: "Recuperado às 00h15"
    },
    {
      id: "ev-4",
      code: "EVIDÊNCIA #04",
      title: "Ficha Médica de Prescrição Hospitalar Controlada",
      category: "digital",
      description: "Receituário eletrónico de Midazolam 15mg assinado digitalmente pelo Dr. Tiago Valente no dia 09/10/2024.",
      significance: "Liga diretamente o composto químico utilizado na intoxicação à posse do médico assistente.",
      date: "09/10/2024",
      time: "14h20",
      imageUrl: "/assets/aistudio/33de820cb1329e74366c1ea0eed592e7_2ddbec92.jpg"
    },
    {
      id: "ev-5",
      code: "EVIDÊNCIA #05",
      title: "Registo da Câmara de Vigilância do Portão Norte (CCTV)",
      category: "cctv",
      description: "Gravação infravermelha com silhueta usando capa impermeável entrando com chave física às 21h42.",
      significance: "Descarta arrombamento violento externo e comprova cúmplice ou autor com livre acesso.",
      date: "14/10/2024",
      time: "21h42",
      imageUrl: "/src/assets/images/cctv_security_gate_1794220156182.jpg"
    }
  ],
  cctvLogs: [
    {
      camera: "CAM 01 - Portão Principal",
      timestamp: "21:15:02",
      observation: "Entrada do Mercedes preto (Placa LD-44-91). Condutor não identificado com nitidez devido à chuva.",
      anomaly: true
    },
    {
      camera: "CAM 03 - Pátio do Jardim Norte",
      timestamp: "21:38:40",
      observation: "Luzes do jardim desativadas simultaneamente durante 11 minutos (corte no disjuntor interno).",
      anomaly: true
    },
    {
      camera: "CAM 04 - Corredor da Biblioteca",
      timestamp: "21:44:15",
      observation: "Silhueta com casaco impermeável aproxima-se da porta da biblioteca com bandeja em mãos.",
      anomaly: false
    },
    {
      camera: "CAM 04 - Corredor da Biblioteca",
      timestamp: "22:15:30",
      observation: "Mesma silhueta sai do corredor carregando uma pasta de couro preta sob o casaco.",
      anomaly: true
    },
    {
      camera: "CAM 02 - Garagem Subterrânea",
      timestamp: "22:24:50",
      observation: "Porta de segurança fechada com chave mestre. Alarme geral resetado manualmente.",
      anomaly: true
    }
  ],
  psychologicalReport: {
    analyst: "Dra. Beatriz Ramos — Psicóloga Forense Criminal & Perita em Dissimulação",
    summary:
      "O perfil do autor denota meticulosidade e narcisismo protetor. A escolha de um sedativo potente sem odor em vez de uma arma barulhenta reflete a necessidade de manter a calma da vítima tempo suficiente para a extração do código do cofre sem alertar os seguranças do condomínio.",
    suspectNotes: [
      {
        suspectName: "Dra. Sofia Albuquerque",
        assessment: "Comportamento ansioso focado no medo de penúria financeira. Tendência a acusar terceiros para se esquivar de perguntas sobre sua movimentação no piso superior."
      },
      {
        suspectName: "Dr. Tiago Valente",
        assessment: "Apresenta frieza profissional e desprezo pela autoridade investigativa. Utiliza seu prestígio médico para tentar desqualificar o laudo de absorção gástrica."
      },
      {
        suspectName: "Leonardo Montenegro",
        assessment: "Forte instabilidade emocional e dependência de adrenalina. A ausência de premeditação sofisticada descarta que ele tenha planeado a dosagem química."
      },
      {
        suspectName: "Mariana Prado",
        assessment: "Raciocínio lógico estruturado. Demonstrou autocontrolo fora do comum durante todo o interrogatório de 3 horas sem alterar a frequência cardíaca basal."
      }
    ]
  }
};

