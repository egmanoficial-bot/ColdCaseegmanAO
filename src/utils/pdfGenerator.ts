import { jsPDF } from 'jspdf';
import { CASE_DATA } from '../data/caseData';
import { loadImageAsDataUrl } from './imageLoader';

export async function generateCriminalDossierPDF(): Promise<jsPDF> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const totalPages = 15;

  // Pre-load forensic assets as DataURLs (parallel with fallback)
  const [
    imgCaseStudyCover,
    imgAutopsyFile,
    imgFootprint,
    imgFingerprint,
    imgCrimeTapePolaroids,
    imgNewspaper,
    imgCorkBoard,
    imgSuspectLineup
  ] = await Promise.all([
    loadImageAsDataUrl('/assets/aistudio/c20e8b631283805f32c9ef65e16e47f8_b1c67418.jpg'),
    loadImageAsDataUrl('/assets/aistudio/33de820cb1329e74366c1ea0eed592e7_2ddbec92.jpg'),
    loadImageAsDataUrl('/assets/aistudio/e5f4b189adb925499da2afc4e816daca_1dfdf251.jpg'),
    loadImageAsDataUrl('/assets/aistudio/d6b9fa624325c407e1123a4647311b57_99520ce0.jpg'),
    loadImageAsDataUrl('/assets/aistudio/a357fb842cb2034726e1840ad2bc72b0_cf494e72.jpg'),
    loadImageAsDataUrl('/assets/aistudio/93770ed478e12dda622898c2e9fcc80e_589484a1.jpg'),
    loadImageAsDataUrl('/assets/aistudio/0d571a4e3a78444130cf8138ca98488a_e4f2e58d.jpg'),
    loadImageAsDataUrl('/assets/aistudio/f3848bdc1ba19c66c27af7c8292833e8_fa123e55.jpg'),
  ]);

  // Helper for adding official header & footer to interior dossier pages
  const addHeaderFooter = (pageNumber: number, sectionTitle: string) => {
    // Header
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.3);
    doc.line(margin, 14, pageWidth - margin, 14);

    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 90, 90);
    doc.text('SERVIÇO DE INVESTIGAÇÃO CRIMINAL // DEIC - LUANDA', margin, 11);
    doc.text(`AUTOS: ${CASE_DATA.caseNumber}`, pageWidth - margin, 11, { align: 'right' });

    // Footer
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(`SEÇÃO: ${sectionTitle} // CUSTÓDIA RESERVADA`, margin, pageHeight - 8);
    doc.text(`PÁGINA ${pageNumber} DE ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  };

  // ==========================================
  // PÁGINA 1: CAPA OFICIAL DO PROCESSO PENAL (CASE STUDY 31)
  // ==========================================
  doc.setFillColor(246, 243, 235);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Heavy outer dossier frame
  doc.setDrawColor(45, 45, 45);
  doc.setLineWidth(1.4);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
  doc.setLineWidth(0.4);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24);

  // Top header block
  doc.setFont('courier', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(35, 35, 35);
  doc.text('REPÚBLICA DE ANGOLA', pageWidth / 2, 24, { align: 'center' });
  doc.setFontSize(8.5);
  doc.text('MINISTÉRIO DO INTERIOR · SERVIÇO DE INVESTIGAÇÃO CRIMINAL', pageWidth / 2, 29, { align: 'center' });
  doc.text('DEPARTAMENTO ESPECIAL DE CRIMES COMPLEXOS & FRAUDES (DEIC)', pageWidth / 2, 34, { align: 'center' });

  // Red Confidential Stamp
  doc.setDrawColor(190, 25, 25);
  doc.setLineWidth(1.2);
  doc.rect(pageWidth / 2 - 50, 42, 100, 14);
  doc.setFont('courier', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(190, 25, 25);
  doc.text('ARQUIVO CONFIDENCIAL // GRAU 1', pageWidth / 2, 51.5, { align: 'center' });

  // Optional cover photo preview
  if (imgCaseStudyCover) {
    try {
      doc.addImage(imgCaseStudyCover, 'JPEG', margin + 20, 62, contentWidth - 40, 52);
    } catch {
      // fallback handled
    }
  }

  // Case Title Banner
  const titleY = imgCaseStudyCover ? 122 : 80;
  doc.setFillColor(25, 28, 38);
  doc.rect(margin, titleY, contentWidth, 32, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('PROCESSO INVESTIGATIVO CRIME NIGHT', pageWidth / 2, titleY + 12, { align: 'center' });
  doc.setFontSize(11.5);
  doc.setTextColor(230, 175, 75);
  doc.text('CASO #407: O MISTÉRIO DA MANSÃO BELAS', pageWidth / 2, titleY + 21, { align: 'center' });
  doc.setFontSize(8);
  doc.setTextColor(190, 190, 190);
  doc.text('SIMULAÇÃO CRIMINAL COMPLETA EM 15 PÁGINAS COM EVIDÊNCIAS REAIS', pageWidth / 2, titleY + 27, { align: 'center' });

  // Metadata Grid
  let yPos = titleY + 40;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(40, 40, 40);

  const infoTable = [
    ['NÚMERO DO PROCESSO:', CASE_DATA.caseNumber],
    ['VÍTIMA PRINCIPAL:', `${CASE_DATA.victimName}, ${CASE_DATA.victimAge} anos`],
    ['OCUPAÇÃO / CARGO:', CASE_DATA.victimOccupation],
    ['LOCALIZAÇÃO DO CRIME:', CASE_DATA.location],
    ['DATA & HORA FATAL:', `${CASE_DATA.date} (Relógio parado às 22h18)`],
    ['MATERIAL APREENDIDO:', 'Laudo médico, Pegada nº 03, CCTV, Testamento ausente, 4 Suspeitos'],
    ['DESTINATÁRIO:', 'EQUIPA DE DETETIVES PARTICULARES (JOGO SOLO OU EM CASAL)'],
    ['VALOR OFICIAL DO CASO:', '3.500 KZ (KWANSAS ANGOLANOS)']
  ];

  infoTable.forEach(([lbl, val]) => {
    doc.setFont('courier', 'bold');
    doc.text(lbl, margin + 4, yPos);
    doc.setFont('courier', 'normal');
    doc.text(val, margin + 68, yPos);
    yPos += 6.5;
  });

  // Stamp at bottom
  doc.setDrawColor(160, 100, 30);
  doc.setLineWidth(0.8);
  doc.rect(margin + 4, pageHeight - 34, 76, 11);
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(160, 100, 30);
  doc.text('CUSTÓDIA POLICIAL HOMOLOGADA', margin + 8, pageHeight - 27);

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 100, 100);
  doc.text('WHATSAPP OFICIAL: +244 942 957 433', pageWidth - margin - 4, pageHeight - 27, { align: 'right' });

  // ==========================================
  // PÁGINA 2: MANUAL DA SESSÃO "CRIME NIGHT"
  // ==========================================
  doc.addPage();
  addHeaderFooter(2, 'MANUAL DO INVESTIGADOR');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(25, 28, 38);
  doc.text('MANUAL DO DETETIVE: COMO JOGAR A DOIS OU A SOLO', margin, 24);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('PROTOCOLO OPERACIONAL DE RESOLUÇÃO FORENSE · EDIÇÃO CASAL / GAME NIGHT', margin, 29);

  doc.setDrawColor(210, 210, 210);
  doc.line(margin, 33, pageWidth - margin, 33);

  yPos = 40;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(180, 30, 30);
  doc.text('1. O SEU PAPEL COMO EQUIPA INVESTIGATIVA', margin, yPos);

  yPos += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(50, 50, 50);
  const p2Intro =
    'Você e o seu parceiro de jogo estão na posse do dossiê criminal confidencial do assassinato do empresário Arthur Montenegro. Vocês devem examinar laudos periciais médicos, registros fotográficos reais de pegadas e impressões digitais, horários de câmaras de vigilância e interrogatórios gravados. O objectivo é provar QUEM é o assassino, COMO neutralizou a vítima e QUAL prova física destrói o seu álibi.';
  doc.text(doc.splitTextToSize(p2Intro, contentWidth), margin, yPos);

  yPos += 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(180, 30, 30);
  doc.text('2. A DINÂMICA EM TRÊS ENVELOPES CRONOLÓGICOS', margin, yPos);

  const phases = [
    {
      title: 'FASE 1: A CENA DO CRIME & EXAME CADAVÉRICO (Págs. 3 a 7)',
      desc: 'Leiam o auto de notícia policial, a autópsia com diagrama anatómico, a análise toxicológica do Midazolam e o molde da pegada na lama. Prestem atenção ao tempo de 30 minutos de metabolização gástrica e ao relógio parado às 22h18.'
    },
    {
      title: 'FASE 2: CONFRONTAÇÃO DE ÁLIBIS & RECORTE DE JORNAL (Págs. 8 a 13)',
      desc: 'Examinem as gravações CCTV, os artigos de jornal e as 4 fichas completas dos suspeitos. Se jogarem em casal, cada um pode interrogar dois suspeitos lendo as transcrições em voz alta para identificar hesitações e contradições.'
    },
    {
      title: 'FASE 3: FOLHA DE DEDUÇÃO & ABERTURA DO LACRE FINAL (Págs. 14 e 15)',
      desc: 'Preencham a Folha de Dedução na página 14 com a vossa teoria fundamentada. Somente após assinarem a vossa acusação devem abrir a página 15 com a resolução oficial do caso.'
    }
  ];

  yPos += 6;
  phases.forEach((phase) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(25, 28, 38);
    doc.text(phase.title, margin, yPos);
    yPos += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    const split = doc.splitTextToSize(phase.desc, contentWidth);
    doc.text(split, margin, yPos);
    yPos += split.length * 4.2 + 4;
  });

  yPos += 4;
  doc.setFillColor(245, 245, 240);
  doc.rect(margin, yPos, contentWidth, 36, 'F');
  doc.setDrawColor(200, 180, 140);
  doc.rect(margin, yPos, contentWidth, 36);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(160, 90, 20);
  doc.text('DICAS PARA A CRIME NIGHT PERFEITA (EM CASAL):', margin + 5, yPos + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(60, 60, 60);
  const tips =
    '• Iluminação baixa com abajur ou velas para recriar o escritório da mansão.\n' +
    '• Tenham lápis e post-its em mãos para traçar a linha do tempo entre as 21h10 e as 22h45.\n' +
    '• Sirvam um vinho ou chá (sem sedativos!) e debatam as motivações financeiras de cada suspeito.';
  doc.text(doc.splitTextToSize(tips, contentWidth - 10), margin + 5, yPos + 13);

  // ==========================================
  // PÁGINA 3: AUTO DE NOTÍCIA & CENA DO CRIME
  // ==========================================
  doc.addPage();
  addHeaderFooter(3, 'CENA DO CRIME & AUTO DE NOTÍCIA');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(25, 28, 38);
  doc.text('AUTO DE NOTÍCIA & PRIMEIRA INTERVENÇÃO POLICIAL', margin, 24);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(180, 30, 30);
  doc.text('BRIGADA DE HOMICÍDIOS // BOLETIM Nº 104-B', margin, 29);

  if (imgCrimeTapePolaroids) {
    try {
      doc.addImage(imgCrimeTapePolaroids, 'JPEG', margin, 34, contentWidth, 68);
    } catch {
      // fallback
    }
  }

  yPos = imgCrimeTapePolaroids ? 108 : 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(25, 28, 38);
  doc.text('1. RELATÓRIO DO ENCARREGADO DE PATRULHA (INSP. PEDRO MATOS)', margin, yPos);

  yPos += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);
  const sceneText =
    'Às 23h45 da noite de 14 de Outubro, a patrulha 04 deslocou-se à Quinta das Belas após alerta do alarme silencioso da biblioteca. O local encontrava-se isolado com fita de proteção. O corpo de Arthur Montenegro estava estendido de bruços sobre o chão de madeira nobre, junto à secretária de trabalho. O relógio de pulso parou às 22h18 devido ao choque físico contra o rebordo do móvel. A porta principal de carvalho estava fechada por dentro. Não foram encontrados sinais de disparo de armas de fogo ou luta violenta desordenada.';
  doc.text(doc.splitTextToSize(sceneText, contentWidth), margin, yPos);

  yPos += 26;
  doc.setFillColor(252, 245, 245);
  doc.rect(margin, yPos, contentWidth, 34, 'F');
  doc.setDrawColor(220, 100, 100);
  doc.rect(margin, yPos, contentWidth, 34);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 20, 20);
  doc.text('ELEMENTOS CHAVE IDENTIFICADOS NA BIBLIOTECA:', margin + 5, yPos + 6);

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(40, 40, 40);
  const elements = [
    '• Chávena de porcelana quebrada a 40cm da mão da vítima contendo resíduo viscoso amarelado.',
    '• Cofre de embutir atrás da pintura "A Tempestade" aberto com a chave física e senha original.',
    '• Papéis do novo testamento que deserdaria o Dr. Tiago e Leonardo Montenegro desaparecidos.',
    '• Janela lateral dos fundos entreaberta com marca de lama fresca no peitoril externo.'
  ];
  let elY = yPos + 12;
  elements.forEach((el) => {
    doc.text(el, margin + 5, elY);
    elY += 5;
  });

  // ==========================================
  // PÁGINA 4: LAUDO CADAVÉRICO & DIAGRAMA ANATÓMICO
  // ==========================================
  doc.addPage();
  addHeaderFooter(4, 'AUTO DE EXAME CADAVÉRICO');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(25, 28, 38);
  doc.text('EXAME MÉDICO-LEGAL & DIAGRAMA DE CONTUSÕES', margin, 24);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text(`PERITO RESPONSÁVEL: ${CASE_DATA.medicalReport.coroner} · SIC/IML`, margin, 29);

  if (imgAutopsyFile) {
    try {
      doc.addImage(imgAutopsyFile, 'JPEG', margin, 34, contentWidth, 75);
    } catch {
      // fallback
    }
  }

  yPos = imgAutopsyFile ? 114 : 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(25, 28, 38);
  doc.text('CONSTATAÇÕES ANATÓMICAS DO CADÁVER', margin, yPos);

  yPos += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);

  const autopsyDetails = [
    '1. CONTUSÃO ESCAPULAR E PUNHO DIREITO: Equimose arroxeada de 3x2cm na face anterior do punho, consistente com impacto contra o canto chanfrado da secretária de mogno no momento do colapso motor.',
    '2. AUSÊNCIA DE LESÕES DEFENSIVAS: Antebraços e palmas das mãos livres de cortes ou escoriações típicas de reação a ataque armado, indicando ausência de combate físico direto.',
    '3. DILATAÇÃO PUPILAR: Midríase moderada e congestão visceral aguda, características de paralisia farmacológica induzida.',
    '4. TEMPO ESTIMADO DE MORTE CLÍNICA: Entre as 22h15 e as 22h25, sincronizado com o impacto do relógio às 22h18.'
  ];

  autopsyDetails.forEach((dt) => {
    const s = doc.splitTextToSize(dt, contentWidth);
    doc.text(s, margin, yPos);
    yPos += s.length * 4 + 2;
  });

  // ==========================================
  // PÁGINA 5: EXAME TOXICOLÓGICO FORENSE & FARMACOCINÉTICA
  // ==========================================
  doc.addPage();
  addHeaderFooter(5, 'LAUDO TOXICOLÓGICO FORENSE');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(25, 28, 38);
  doc.text('LAUDO TOXICOLÓGICO FORENSE Nº 882-TOX', margin, 24);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(180, 30, 30);
  doc.text('IDENTIFICAÇÃO DE SUBSTÂNCIA SEDATIVA CONTROLADA', margin, 29);

  yPos = 38;
  doc.setFillColor(245, 247, 252);
  doc.rect(margin, yPos, contentWidth, 38, 'F');
  doc.setDrawColor(180, 190, 210);
  doc.rect(margin, yPos, contentWidth, 38);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 60, 120);
  doc.text('SUBSTÂNCIA IDENTIFICADA: MIDAZOLAM 15mg/3ml (SOLUÇÃO LÍQUIDA)', margin + 5, yPos + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);
  const toxDesc =
    'A análise cromatográfica dos sedimentos na base da chávena inglesa revelou concentração letal de Midazolam líquido sem cor nem sabor amargo pronunciado. Trata-se de um benzodiazepínico potente de ação ultracurta, restrito exclusivamente a anestesistas e médicos hospitalares autorizados sob receituário amarelo de controlo sanitário rigoroso.';
  doc.text(doc.splitTextToSize(toxDesc, contentWidth - 10), margin + 5, yPos + 14);

  yPos += 46;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(25, 28, 38);
  doc.text('TABELA DE FARMACOCINÉTICA E TEMPO DE ABSORÇÃO', margin, yPos);

  yPos += 5.5;
  doc.setFillColor(30, 35, 45);
  doc.rect(margin, yPos, contentWidth, 7, 'F');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('MINUTOS APÓS INGESTÃO', margin + 4, yPos + 5);
  doc.text('EFEITO BIOLÓGICO OBSERVADO', margin + 55, yPos + 5);
  doc.text('HORÁRIO CORRESPONDENTE NO CRIME', margin + 115, yPos + 5);

  const toxRows = [
    ['0 a 10 min', 'Dissolução gástrica sem sintomas perceptíveis.', '21h40 às 21h50 (Ingestão do chá)'],
    ['15 a 25 min', 'Lentidão psicomotora, descoordenação e visão turva.', '22h00 às 22h05 (Conversa na biblioteca)'],
    ['30 a 35 min', 'Sonolência profunda, ataxia motora e perda de postura.', '22h15 às 22h18 (Queda e relógio parado)'],
    ['40+ min', 'Coma induzido e paragem respiratória progressiva.', '22h25 em diante (Abandono do local)']
  ];

  yPos += 7;
  toxRows.forEach(([m, ef, hr]) => {
    doc.setFillColor(250, 250, 252);
    doc.rect(margin, yPos, contentWidth, 9, 'F');
    doc.setDrawColor(215, 215, 220);
    doc.line(margin, yPos + 9, pageWidth - margin, yPos + 9);

    doc.setFont('courier', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(180, 40, 40);
    doc.text(m, margin + 4, yPos + 6);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(40, 40, 40);
    doc.text(ef, margin + 55, yPos + 6);

    doc.setFont('courier', 'bold');
    doc.setTextColor(20, 20, 20);
    doc.text(hr, margin + 115, yPos + 6);
    yPos += 9;
  });

  yPos += 8;
  doc.setFillColor(254, 242, 242);
  doc.rect(margin, yPos, contentWidth, 24, 'F');
  doc.setDrawColor(220, 38, 38);
  doc.rect(margin, yPos, contentWidth, 24);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(185, 28, 28);
  doc.text('CONCLUSÃO DO PERITO MÉDICO:', margin + 4, yPos + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(60, 60, 60);
  doc.text(
    'O chá foi obrigatoriamente administrado entre as 21h35 e as 21h45. Qualquer suspeito que comprove estar ausente da mansão nesse intervalo exato NÃO preparou a bebida. Por outro lado, quem esteve com a vítima às 21h40 é o único autor material da sedação.',
    margin + 4,
    yPos + 11,
    { maxWidth: contentWidth - 8 }
  );

  // ==========================================
  // PÁGINA 6: PERÍCIA PAPILOSCÓPICA & DATILOSCOPIA
  // ==========================================
  doc.addPage();
  addHeaderFooter(6, 'PERÍCIA DATILOSCÓPICA');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(25, 28, 38);
  doc.text('RECOLHA PAPILOSCÓPICA E COMPARAÇÃO DATILOSCÓPICA', margin, 24);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('GABINETE DE IDENTIFICAÇÃO FORENSE · REGISTO DACTILAR Nº 77/B', margin, 29);

  if (imgFingerprint) {
    try {
      doc.addImage(imgFingerprint, 'JPEG', margin, 34, contentWidth, 75);
    } catch {
      // fallback
    }
  }

  yPos = imgFingerprint ? 114 : 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(25, 28, 38);
  doc.text('RESULTADO DA ANÁLISE DE IMPRESSÕES DIGITAIS NO LOCAL', margin, yPos);

  yPos += 5.5;
  const dactylResults = [
    '• COFRE EMBUTIDO: Limpo de impressões com solvente químico ou manipulado com luvas cirúrgicas sem pó.',
    '• CHÁVENA DE CAMOMILA: Impressão latente parcial no pires compatível com a vítima Arthur Montenegro; vestígio isolado na asa da chávena do Dr. Tiago Valente.',
    '• CHAVE MESTRE DE EMERGÊNCIA: Encontrada pousada sobre a secretária, contendo fragmento dérmico de Mariana Prado (que justificou ter usado a chave para abrir a correspondência matinal).',
    '• MAÇANETA DA PORTA DA BIBLIOTECA: Impressão do filho Leonardo Montenegro na face exterior da porta (coincidindo com o seu depoimento de ter batido à porta às 21h45).'
  ];

  dactylResults.forEach((r) => {
    const s = doc.splitTextToSize(r, contentWidth);
    doc.text(s, margin, yPos);
    yPos += s.length * 4 + 2;
  });

  // ==========================================
  // PÁGINA 7: PERÍCIA DE VESTÍGIOS: MOLDE DA PEGADA NA LAMA
  // ==========================================
  doc.addPage();
  addHeaderFooter(7, 'PERÍCIA DE VESTÍGIOS FÍSICOS');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(25, 28, 38);
  doc.text('EXAME MORFOMÉTRICO DE PEGADA COM ESCALA MÉTRICA (PROVA #03)', margin, 24);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(180, 30, 30);
  doc.text('EVIDÊNCIA FÍSICA COLETADA NO CANTEIRO NORTE', margin, 29);

  if (imgFootprint) {
    try {
      doc.addImage(imgFootprint, 'JPEG', margin, 34, contentWidth, 78);
    } catch {
      // fallback
    }
  }

  yPos = imgFootprint ? 116 : 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(25, 28, 38);
  doc.text('LAUDO PERICIAL DA PEGADA FOTOGRAFADA NA LAMA', margin, yPos);

  yPos += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);
  const footNote =
    'No jardim contíguo à janela da biblioteca, sob chuva intensa, os peritos recolheram a impressão plantar de um calçado de borracha com régua métrica de 30 cm. A análise revelou:\n' +
    '  a) Tamanho do calçado: 42 europeu.\n' +
    '  b) Desenho da sola: Padrão antiderrapante cruzado de marca italiana de alta gama.\n' +
    '  c) Particularidade ortopédica: Desgaste acentuado na borda póstero-lateral do calcanhar esquerdo, indicativo de pronação corrigida com palmilha ortopédica.\n' +
    '  d) Confrontação: Dos 4 suspeitos, apenas o Dr. Tiago Valente calça tamanho 42 e utiliza calçado ortopédico prescrito após cirurgia ao tornozelo em 2021.';
  doc.text(doc.splitTextToSize(footNote, contentWidth), margin, yPos);

  // ==========================================
  // PÁGINA 8: REGISTOS CCTV & LOG DO SISTEMA
  // ==========================================
  doc.addPage();
  addHeaderFooter(8, 'REGISTOS DE VIGILÂNCIA CCTV');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(25, 28, 38);
  doc.text('LOG DE CÂMARAS DE SEGURANÇA & OCORRÊNCIAS', margin, 24);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('SISTEMA INTEGRADO DE CIRCUITO FECHADO DA QUINTA DAS BELAS', margin, 29);

  yPos = 36;
  doc.setFillColor(30, 35, 45);
  doc.rect(margin, yPos, contentWidth, 7, 'F');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('CÂMARA / LOCAL', margin + 3, yPos + 5);
  doc.text('HORA', margin + 55, yPos + 5);
  doc.text('REGISTO VISUAL', margin + 80, yPos + 5);

  yPos += 7;
  CASE_DATA.cctvLogs.forEach((log: any) => {
    doc.setFillColor(log.anomaly ? 254 : 248, log.anomaly ? 242 : 248, log.anomaly ? 242 : 250);
    doc.rect(margin, yPos, contentWidth, 11, 'F');
    doc.setDrawColor(210, 210, 215);
    doc.line(margin, yPos + 11, pageWidth - margin, yPos + 11);

    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(log.anomaly ? 180 : 40, log.anomaly ? 30 : 40, log.anomaly ? 30 : 40);
    doc.text(log.camera, margin + 3, yPos + 7);
    doc.text(log.timestamp, margin + 55, yPos + 7);

    doc.setFont('courier', 'normal');
    doc.setTextColor(40, 40, 40);
    doc.text(doc.splitTextToSize(log.observation, contentWidth - 85), margin + 80, yPos + 5);
    yPos += 11;
  });

  yPos += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(25, 28, 38);
  doc.text('ANÁLISE PERICIAL DO APAGÃO NO DISJUNTOR', margin, yPos);

  yPos += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);
  const cctvSummary =
    'O corte de energia das 21h38 às 21h49 não foi causado pela tempestade, mas pela desativação manual da chave bipolar nº 4 no quadro de força do corredor de serviço. Apenas indivíduos que frequentavam a residência tinham conhecimento da localização desse painel secundário.';
  doc.text(doc.splitTextToSize(cctvSummary, contentWidth), margin, yPos);

  // ==========================================
  // PÁGINA 9: RECORTE DA IMPRENSA & COBERTURA
  // ==========================================
  doc.addPage();
  addHeaderFooter(9, 'IMPRENSA & REPERCUSSÃO');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(25, 28, 38);
  doc.text('O DIÁRIO DE LUANDA: COBERTURA DO CRIME', margin, 24);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('EDIÇÃO EXTRAORDINÁRIA DE 16 DE OUTUBRO DE 2024', margin, 29);

  if (imgNewspaper) {
    try {
      doc.addImage(imgNewspaper, 'JPEG', margin, 34, contentWidth, 80);
    } catch {
      // fallback
    }
  }

  yPos = imgNewspaper ? 120 : 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(25, 28, 38);
  doc.text(CASE_DATA.newsClipping.headline, margin, yPos, { maxWidth: contentWidth });

  yPos += 11;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);
  doc.text(doc.splitTextToSize(CASE_DATA.newsClipping.article, contentWidth), margin, yPos);

  // ==========================================
  // PÁGINA 10: SUSPEITO 01 - DRA. SOFIA ALBUQUERQUE
  // ==========================================
  doc.addPage();
  addHeaderFooter(10, 'FICHA DE SUSPEITO 01');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(25, 28, 38);
  doc.text('FICHA DE SUSPEITO Nº 01: DRA. SOFIA ALBUQUERQUE', margin, 24);

  yPos = 34;
  const s1 = CASE_DATA.suspects[0];

  doc.setFillColor(248, 248, 252);
  doc.rect(margin, yPos, contentWidth, 120, 'F');
  doc.setDrawColor(190, 190, 200);
  doc.rect(margin, yPos, contentWidth, 120);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 30, 40);
  doc.text(`${s1.name.toUpperCase()} (34 anos)`, margin + 6, yPos + 10);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(`Profissão: ${s1.role} · Vínculo: ${s1.relation}`, margin + 6, yPos + 16);

  let sy = yPos + 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 30, 30);
  doc.text('MOTIVAÇÃO APURADA:', margin + 6, sy);
  sy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(doc.splitTextToSize(s1.motive, contentWidth - 12), margin + 6, sy);

  sy += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 80, 140);
  doc.text('ÁLIBI ALEGADO:', margin + 6, sy);
  sy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(doc.splitTextToSize(s1.alibi, contentWidth - 12), margin + 6, sy);

  sy += 14;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 20, 20);
  doc.text('CONTRADIÇÃO TÉCNICA COMPROVADA:', margin + 6, sy);
  sy += 5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 30, 30);
  doc.text(doc.splitTextToSize(s1.contradiction, contentWidth - 12), margin + 6, sy);

  sy += 14;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(doc.splitTextToSize(`Transcrição: ${s1.testimony}`, contentWidth - 12), margin + 6, sy);

  // ==========================================
  // PÁGINA 11: SUSPEITO 02 - DR. TIAGO VALENTE
  // ==========================================
  doc.addPage();
  addHeaderFooter(11, 'FICHA DE SUSPEITO 02');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(25, 28, 38);
  doc.text('FICHA DE SUSPEITO Nº 02: DR. TIAGO VALENTE', margin, 24);

  yPos = 34;
  const s2 = CASE_DATA.suspects[1];

  doc.setFillColor(248, 248, 252);
  doc.rect(margin, yPos, contentWidth, 120, 'F');
  doc.setDrawColor(190, 190, 200);
  doc.rect(margin, yPos, contentWidth, 120);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 30, 40);
  doc.text(`${s2.name.toUpperCase()} (42 anos)`, margin + 6, yPos + 10);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(`Profissão: ${s2.role} · Vínculo: ${s2.relation}`, margin + 6, yPos + 16);

  sy = yPos + 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 30, 30);
  doc.text('MOTIVAÇÃO APURADA:', margin + 6, sy);
  sy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(doc.splitTextToSize(s2.motive, contentWidth - 12), margin + 6, sy);

  sy += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 80, 140);
  doc.text('ÁLIBI ALEGADO:', margin + 6, sy);
  sy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(doc.splitTextToSize(s2.alibi, contentWidth - 12), margin + 6, sy);

  sy += 14;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 20, 20);
  doc.text('CONTRADIÇÃO TÉCNICA COMPROVADA:', margin + 6, sy);
  sy += 5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 30, 30);
  doc.text(doc.splitTextToSize(s2.contradiction, contentWidth - 12), margin + 6, sy);

  sy += 16;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(doc.splitTextToSize(`Transcrição: ${s2.testimony}`, contentWidth - 12), margin + 6, sy);

  // ==========================================
  // PÁGINA 12: SUSPEITO 03 - LEONARDO MONTENEGRO
  // ==========================================
  doc.addPage();
  addHeaderFooter(12, 'FICHA DE SUSPEITO 03');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(25, 28, 38);
  doc.text('FICHA DE SUSPEITO Nº 03: LEONARDO MONTENEGRO', margin, 24);

  yPos = 34;
  const s3 = CASE_DATA.suspects[2];

  doc.setFillColor(248, 248, 252);
  doc.rect(margin, yPos, contentWidth, 120, 'F');
  doc.setDrawColor(190, 190, 200);
  doc.rect(margin, yPos, contentWidth, 120);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 30, 40);
  doc.text(`${s3.name.toUpperCase()} (26 anos)`, margin + 6, yPos + 10);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(`Profissão: ${s3.role} · Vínculo: ${s3.relation}`, margin + 6, yPos + 16);

  sy = yPos + 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 30, 30);
  doc.text('MOTIVAÇÃO APURADA:', margin + 6, sy);
  sy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(doc.splitTextToSize(s3.motive, contentWidth - 12), margin + 6, sy);

  sy += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 80, 140);
  doc.text('ÁLIBI ALEGADO:', margin + 6, sy);
  sy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(doc.splitTextToSize(s3.alibi, contentWidth - 12), margin + 6, sy);

  sy += 14;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 20, 20);
  doc.text('CONTRADIÇÃO TÉCNICA COMPROVADA:', margin + 6, sy);
  sy += 5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 30, 30);
  doc.text(doc.splitTextToSize(s3.contradiction, contentWidth - 12), margin + 6, sy);

  sy += 16;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(doc.splitTextToSize(`Transcrição: ${s3.testimony}`, contentWidth - 12), margin + 6, sy);

  // ==========================================
  // PÁGINA 13: SUSPEITO 04 - MARIANA PRADO
  // ==========================================
  doc.addPage();
  addHeaderFooter(13, 'FICHA DE SUSPEITO 04');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(25, 28, 38);
  doc.text('FICHA DE SUSPEITO Nº 04: MARIANA PRADO', margin, 24);

  yPos = 34;
  const s4 = CASE_DATA.suspects[3];

  doc.setFillColor(248, 248, 252);
  doc.rect(margin, yPos, contentWidth, 120, 'F');
  doc.setDrawColor(190, 190, 200);
  doc.rect(margin, yPos, contentWidth, 120);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 30, 40);
  doc.text(`${s4.name.toUpperCase()} (29 anos)`, margin + 6, yPos + 10);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(`Profissão: ${s4.role} · Vínculo: ${s4.relation}`, margin + 6, yPos + 16);

  sy = yPos + 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 30, 30);
  doc.text('MOTIVAÇÃO APURADA:', margin + 6, sy);
  sy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(doc.splitTextToSize(s4.motive, contentWidth - 12), margin + 6, sy);

  sy += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 80, 140);
  doc.text('ÁLIBI ALEGADO:', margin + 6, sy);
  sy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(doc.splitTextToSize(s4.alibi, contentWidth - 12), margin + 6, sy);

  sy += 14;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 20, 20);
  doc.text('CONTRADIÇÃO TÉCNICA COMPROVADA:', margin + 6, sy);
  sy += 5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 30, 30);
  doc.text(doc.splitTextToSize(s4.contradiction, contentWidth - 12), margin + 6, sy);

  sy += 16;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(doc.splitTextToSize(`Transcrição: ${s4.testimony}`, contentWidth - 12), margin + 6, sy);

  // ==========================================
  // PÁGINA 14: FOLHA DE DEDUÇÃO E VEREDITO DO JOGADOR
  // ==========================================
  doc.addPage();
  addHeaderFooter(14, 'CADERNO DE DEDUÇÃO');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(25, 28, 38);
  doc.text('FOLHA DE TRABALHO & DEDUÇÃO DO INVESTIGADOR', margin, 24);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('PREENCHAM ANTES DE ABRIR O ENVELOPE SELADO NA PÁGINA SEGUINTE', margin, 29);

  if (imgCorkBoard) {
    try {
      doc.addImage(imgCorkBoard, 'JPEG', margin, 34, contentWidth, 54);
    } catch {
      // fallback
    }
  }

  yPos = imgCorkBoard ? 94 : 36;
  const questions = [
    {
      q: '1. NOME DO ASSASSINO INDICADO PELA EQUIPA:',
      h: 'Qual dos 4 suspeitos possuía o motivo mais urgente e acesso à substância médica controlada?'
    },
    {
      q: '2. COMO OCORREU A ADMINISTRAÇÃO DO SEDATIVO?',
      h: 'Explique por que razão Arthur Montenegro não desconfiou e bebeu o chá voluntariamente.'
    },
    {
      q: '3. QUAL É A PROVA DETERMINANTE QUE DESTRÓI O ÁLIBI?',
      h: 'Como o tempo biológico de 30 minutos e a pegada com escala métrica ligam o autor à cena?'
    },
    {
      q: '4. O QUE REALMENTE FOI RETIRADO DO COFRE E POR QUÊ?',
      h: 'Não foram barras de ouro nem joias; que contrato crucial desapareceu da biblioteca?'
    }
  ];

  questions.forEach((item) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(180, 30, 30);
    doc.text(item.q, margin, yPos);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(110, 110, 110);
    doc.text(`Pista analítica: ${item.h}`, margin, yPos + 4);

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.line(margin, yPos + 11, pageWidth - margin, yPos + 11);
    doc.line(margin, yPos + 17, pageWidth - margin, yPos + 17);

    yPos += 24;
  });

  // Warning banner
  doc.setDrawColor(180, 25, 25);
  doc.setLineWidth(0.8);
  doc.rect(margin, pageHeight - 28, contentWidth, 12);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(180, 25, 25);
  doc.text('AVISO CRUCIAL: A PÁGINA 15 CONTÉM O ENVELOPE DE RESOLUÇÃO FINAL LACRADO.', pageWidth / 2, pageHeight - 20.5, {
    align: 'center'
  });

  // ==========================================
  // PÁGINA 15: ENVELOPE LACRADO #03 - SOLUÇÃO OFICIAL
  // ==========================================
  doc.addPage();
  addHeaderFooter(15, 'ENVELOPE LACRADO #03 - SOLUÇÃO');

  doc.setFillColor(180, 25, 25);
  doc.rect(margin, 20, contentWidth, 16, 'F');
  doc.setFont('courier', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text('ENVELOPE SELADO #03: A VERDADE FORENSE (CONFIDENCIAL)', pageWidth / 2, 30, { align: 'center' });

  yPos = 44;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(25, 28, 38);
  doc.text('VEREDITO & RECONSTITUIÇÃO: RESERVADO AO PROPRIETÁRIO', margin, yPos);

  yPos += 7;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(170, 30, 30);
  doc.text('RESOLUÇÃO OFICIAL DO CRIME:', margin, yPos);

  yPos += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);
  const solNotice = doc.splitTextToSize(
    'A confissão oficial, o motivo apurado e a cronologia dos minutos fatais são transmitidos de forma lacrada e manual pelo proprietário após confirmação via WhatsApp. As soluções são rigorosamente confidenciais.',
    contentWidth
  );
  doc.text(solNotice, margin, yPos);
  yPos += solNotice.length * 4.2 + 8;

  // Final Steps Box
  doc.setFillColor(245, 245, 248);
  doc.rect(margin, yPos, contentWidth, 38, 'F');
  doc.setDrawColor(180, 180, 190);
  doc.rect(margin, yPos, contentWidth, 38);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(25, 28, 38);
  doc.text('INFORMAÇÃO CONFIDENCIAL COLD CASE:', margin + 4, yPos + 6);

  yPos += 11;
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(40, 40, 40);
  const disclaimer = doc.splitTextToSize(
    'O dossiê completo diagramado é entregue exclusivamente pelo proprietário após confirmação no WhatsApp (+244 942 957 433).',
    contentWidth - 8
  );
  doc.text(disclaimer, margin + 4, yPos);

  return doc;
}
