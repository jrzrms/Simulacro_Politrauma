export interface ArmarioItem {
  id: string;
  nombre: string;
  grupo: string;
  cantidad: number;
  unidad: string;
}

export interface PreguntaEscucha {
  id: 'peso' | 'anticoag' | 'tce' | 'si' | 'txa';
  texto: string;
  tipo?: 'peso';
  opciones?: string[];
}

export interface PacienteInfo {
  edad: number;
  sexo: string;
  peso_kg: number;
  anticoagulante: string;
  tce: boolean;
  pas: number;
  fc: number;
  glasgow: number;
  txa_prehospitalario: boolean;
}

export interface ClaveEscucha {
  anticoag: string;
  tce: string;
  txa: string;
  si: string;
  peso: number;
}

export interface RequeridoBandeja {
  grupo: string;
  min: number;
  max: number;
  unidad: string;
  explicacion: string;
}

export interface EventoClinico {
  minuto: number;
  quien: string;
  texto: string;
  opciones: string[];
  correcta: number;
  explicacion: string;
}

export interface Escenario {
  id: string;
  titulo: string;
  prealerta: string;
  paciente: PacienteInfo;
  clave_escucha: ClaveEscucha;
  bandeja: {
    requeridos: RequeridoBandeja[];
    no_indicados: string[];
    neutros: string[];
  };
  banco: {
    ptm: boolean;
    plaquetas: 'requerido' | 'neutro';
  };
  eventos: EventoClinico[];
}

export interface BancoDatos {
  armario: ArmarioItem[];
  no_indicados_explicacion: Record<string, string>;
  preguntas_escucha: PreguntaEscucha[];
  escenarios: Escenario[];
}

export const BANCO_DATOS: BancoDatos = {
  armario: [
    { id: 'ccp500', nombre: 'Complejo protrombínico 500 UI (vial)', grupo: 'ccp', cantidad: 500, unidad: 'UI' },
    { id: 'ccp1000', nombre: 'Complejo protrombínico 1.000 UI (vial)', grupo: 'ccp', cantidad: 1000, unidad: 'UI' },
    { id: 'fib1', nombre: 'Fibrinógeno humano 1 g (vial)', grupo: 'fib', cantidad: 1, unidad: 'g' },
    { id: 'txa', nombre: 'Ácido tranexámico 500 mg/5 mL (ampolla)', grupo: 'txa', cantidad: 500, unidad: 'mg' },
    { id: 'ida', nombre: 'Idarucizumab 2,5 g/50 mL (vial)', grupo: 'ida', cantidad: 2.5, unidad: 'g' },
    { id: 'prot', nombre: 'Protamina 50 mg/5 mL (vial)', grupo: 'prot', cantidad: 50, unidad: 'mg' },
    { id: 'ddavp', nombre: 'Desmopresina 4 µg/1 mL (ampolla)', grupo: 'ddavp', cantidad: 4, unidad: 'µg' },
    { id: 'cacl', nombre: 'Cloruro cálcico 10 % 10 mL (ampolla)', grupo: 'cacl', cantidad: 1, unidad: 'ampolla' },
    { id: 'cagluc', nombre: 'Gluconato cálcico 10 % 10 mL (ampolla)', grupo: 'cagluc', cantidad: 1, unidad: 'ampolla' },
    { id: 'plasmalyte', nombre: 'Plasmalyte 500 mL (bolsa)', grupo: 'plasmalyte', cantidad: 1, unidad: 'bolsa' },
    { id: 'ssf', nombre: 'Suero fisiológico 0,9 % 500 mL (bolsa)', grupo: 'ssf', cantidad: 1, unidad: 'bolsa' },
    { id: 'ringer', nombre: 'Ringer lactato 500 mL (bolsa)', grupo: 'ringer', cantidad: 1, unidad: 'bolsa' },
    { id: 'nora', nombre: 'Noradrenalina 1 mg/mL (ampolla)', grupo: 'nora', cantidad: 1, unidad: 'ampolla' },
    { id: 'dobu', nombre: 'Dobutamina 250 mg/20 mL (vial)', grupo: 'dobu', cantidad: 1, unidad: 'vial' },
  ],
  no_indicados_explicacion: {
    ccp: 'El complejo protrombínico no está indicado en este paciente.',
    ida: 'El idarucizumab solo revierte el dabigatrán.',
    prot: 'La protamina solo revierte la heparina (HBPM administrada hace menos de 8 h).',
    ddavp: 'La desmopresina es para los pacientes antiagregados.',
    ssf: 'El protocolo pide evitar el suero fisiológico al 0,9 %: el cristaloide de elección es balanceado y sin calcio (Plasmalyte).',
    ringer: 'El Ringer lactato no es el cristaloide del protocolo (lleva calcio y es hipotónico, a evitar en el TCE grave).',
    cagluc: 'El protocolo usa cloruro cálcico, no gluconato, y solo si el calcio iónico es inferior a 1 mmol/L.',
    dobu: 'La dobutamina solo se plantea si la ecocardiografía muestra disfunción miocárdica.',
  },
  preguntas_escucha: [
    { id: 'peso', texto: '¿Qué peso estimado dio el SEM?', tipo: 'peso' },
    {
      id: 'anticoag',
      texto: '¿Qué antitrombótico toma?',
      opciones: ['Apixabán', 'Acenocumarol', 'Dabigatrán', 'Enoxaparina', 'Ácido acetilsalicílico + clopidogrel', 'Ninguno'],
    },
    { id: 'tce', texto: '¿Hay sospecha de TCE grave?', opciones: ['Sí', 'No'] },
    { id: 'si', texto: 'Índice de shock (FC/PAS):', opciones: ['Mayor de 1', 'Igual o menor de 1'] },
    { id: 'txa', texto: '¿Ha recibido ácido tranexámico antes de llegar?', opciones: ['Sí', 'No'] },
  ],
  escenarios: [
    {
      id: 'S1',
      titulo: 'Moto y apixabán, con TCE',
      prealerta:
        'Sant Pau, aquí unidad de soporte vital avanzado del SEM. Llegada en unos diez minutos. Varón de 58 años, motorista, colisión frontal contra un turismo. Glasgow 9, con herida en la cabeza. Tensión arterial 85 de sistólica, frecuencia cardiaca 120. Peso estimado, unos 80 kilos. Toma apixabán por una fibrilación auricular; última dosis hace unas tres horas. No hemos podido administrar tranexámico. Dos vías periféricas. Cambio.',
      paciente: {
        edad: 58,
        sexo: 'Hombre',
        peso_kg: 80,
        anticoagulante: 'Apixabán (última dosis hace 3 h)',
        tce: true,
        pas: 85,
        fc: 120,
        glasgow: 9,
        txa_prehospitalario: false,
      },
      clave_escucha: { anticoag: 'Apixabán', tce: 'Sí', txa: 'No', si: 'Mayor de 1', peso: 80 },
      bandeja: {
        requeridos: [
          {
            grupo: 'ccp',
            min: 1800,
            max: 4400,
            unidad: 'UI',
            explicacion: 'Inhibidor del factor Xa: complejo protrombínico 25-50 UI/kg (2.000-4.000 UI para 80 kg).',
          },
          {
            grupo: 'txa',
            min: 1000,
            max: 2000,
            unidad: 'mg',
            explicacion:
              'Ácido tranexámico 1 g en 10 minutos (2 ampollas), cuanto antes y sin esperar al ROTEM. Puedes dejar preparada también la segunda dosis de 1 g para 8 horas.',
          },
          {
            grupo: 'fib',
            min: 2,
            max: 2,
            unidad: 'g',
            explicacion:
              'Fibrinógeno 2 g empírico (2 viales): paciente inestable con un mecanismo que hace sospechar un sangrado importante, hasta tener el ROTEM.',
          },
          {
            grupo: 'plasmalyte',
            min: 1,
            max: 10,
            unidad: 'bolsa',
            explicacion: 'Cristaloide balanceado sin calcio (Plasmalyte), dosis inicial de 10-15 mL/kg.',
          },
        ],
        no_indicados: ['ida', 'prot', 'ddavp', 'ssf', 'ringer', 'cagluc', 'dobu'],
        neutros: ['nora', 'cacl'],
      },
      banco: { ptm: true, plaquetas: 'neutro' },
      eventos: [
        {
          minuto: 6,
          quien: 'Gasometría',
          texto: 'Calcio iónico 0,94 mmol/L. ¿Qué hacemos?',
          opciones: [
            'Cloruro cálcico 10 mL al 10 % por una vía distinta de la de los hemoderivados',
            'Cloruro cálcico 10 mL al 10 % por la misma vía de los concentrados de hematíes',
            'Gluconato cálcico 10 mL al 10 %',
            'No tratar hasta el siguiente control',
          ],
          correcta: 0,
          explicacion:
            'Con calcio iónico inferior a 1 mmol/L se administra cloruro cálcico 10 mL al 10 %, nunca por la misma vía que los hemoderivados.',
        },
        {
          minuto: 12,
          quien: 'Anestesista',
          texto: 'PAS 82, PAM 60. Propongo mantener hipotensión permisiva hasta el quirófano. ¿Farmacia?',
          opciones: [
            'No: con TCE grave el objetivo es PAM ≥90 mmHg o PAS ≥110 mmHg; noradrenalina junto con la reposición, por vía periférica si hace falta',
            'Sí: PAS de 70-90 mmHg hasta controlar el sangrado',
            'Dobutamina',
            'Esperar a tener una vía central para iniciar la noradrenalina',
          ],
          correcta: 0,
          explicacion:
            'La hipotensión permisiva está contraindicada en el TCE. El objetivo es PAM ≥90 mmHg o PAS ≥110 mmHg; la noradrenalina es el vasopresor de elección y la vía periférica es segura.',
        },
        {
          minuto: 18,
          quien: 'ROTEM',
          texto: 'FIBTEM A5 de 5 mm. ¿Qué propones?',
          opciones: ['Fibrinógeno 3-4 g', 'Fibrinógeno 1 g', 'Solo plasma fresco congelado', 'Esperar al siguiente ROTEM'],
          correcta: 0,
          explicacion: 'Con FIBTEM A5 inferior a 7-9 mm se administran 3-4 g de fibrinógeno, guiados por el ROTEM.',
        },
        {
          minuto: 24,
          quien: 'Enfermería',
          texto: '¿Cuelgo un suero fisiológico de 1.000 mL?',
          opciones: [
            'No: cristaloide balanceado sin calcio (Plasmalyte), 10-15 mL/kg y según objetivo',
            'Sí, suero fisiológico',
            'Ringer lactato',
            'Suero glucosado al 5 %',
          ],
          correcta: 0,
          explicacion: 'El protocolo pide cristaloides balanceados sin calcio (Plasmalyte) y evitar el suero fisiológico al 0,9 %.',
        },
        {
          minuto: 30,
          quien: 'Jefe de equipo',
          texto: 'Farmacia, ¿cómo seguimos con el ácido tranexámico?',
          opciones: [
            'Segunda dosis de 1 g en perfusión durante 8 horas',
            'Repetir 1 g en bolo ahora',
            'No hace falta más ácido tranexámico',
            '2 g en bolo',
          ],
          correcta: 0,
          explicacion: 'El protocolo pauta 1 g en 10 minutos y otro 1 g en las 8 horas siguientes.',
        },
      ],
    },
    {
      id: 'S2',
      titulo: 'Precipitada con acenocumarol, INR desconocido',
      prealerta:
        'Sant Pau, aquí SVA del SEM. Llegada en unos ocho minutos. Mujer de 54 años, precipitada desde un segundo piso, unos seis metros. Glasgow 15, consciente y orientada, con dolor pélvico intenso. Tensión 80 de sistólica, frecuencia 115. Unos 70 kilos. Toma acenocumarol por una trombosis venosa profunda de hace dos meses; no sabemos el último INR. No hemos dado tranexámico. Cambio.',
      paciente: {
        edad: 54,
        sexo: 'Mujer',
        peso_kg: 70,
        anticoagulante: 'Acenocumarol (INR desconocido)',
        tce: false,
        pas: 80,
        fc: 115,
        glasgow: 15,
        txa_prehospitalario: false,
      },
      clave_escucha: { anticoag: 'Acenocumarol', tce: 'No', txa: 'No', si: 'Mayor de 1', peso: 70 },
      bandeja: {
        requeridos: [
          {
            grupo: 'ccp',
            min: 1890,
            max: 2310,
            unidad: 'UI',
            explicacion:
              'Acenocumarol con INR desconocido: complejo protrombínico 30 UI/kg (2.100 UI para 70 kg; con viales de 500 y 1.000 UI, 2.000 UI).',
          },
          {
            grupo: 'txa',
            min: 1000,
            max: 2000,
            unidad: 'mg',
            explicacion:
              'Ácido tranexámico 1 g en 10 minutos (2 ampollas), cuanto antes y sin esperar al ROTEM. Puedes dejar preparada también la segunda dosis de 1 g para 8 horas.',
          },
          {
            grupo: 'fib',
            min: 2,
            max: 2,
            unidad: 'g',
            explicacion:
              'Fibrinógeno 2 g empírico (2 viales): paciente inestable con un mecanismo que hace sospechar un sangrado importante, hasta tener el ROTEM.',
          },
          {
            grupo: 'plasmalyte',
            min: 1,
            max: 10,
            unidad: 'bolsa',
            explicacion: 'Cristaloide balanceado sin calcio (Plasmalyte), dosis inicial de 10-15 mL/kg.',
          },
        ],
        no_indicados: ['ida', 'prot', 'ddavp', 'ssf', 'ringer', 'cagluc', 'dobu'],
        neutros: ['nora', 'cacl'],
      },
      banco: { ptm: true, plaquetas: 'neutro' },
      eventos: [
        {
          minuto: 8,
          quien: 'Laboratorio',
          texto: 'Llega el INR: 2,4. ¿Añadimos más complejo protrombínico?',
          opciones: [
            'No: con INR de 1,5-3 bastan 15 UI/kg y ya ha recibido 30 UI/kg',
            'Sí, otros 15 UI/kg',
            'Sí, hasta 50 UI/kg',
            'Sí, otros 30 UI/kg',
          ],
          correcta: 0,
          explicacion: 'Con INR conocido de 1,5-3 la dosis es de 15 UI/kg; con INR desconocido se dan 30 UI/kg. Ya está cubierta.',
        },
        {
          minuto: 14,
          quien: 'Jefe de equipo',
          texto: 'PAS 84, sin TCE. ¿Iniciamos noradrenalina para llegar a 110?',
          opciones: [
            'No: hipotensión permisiva, PAS de 70-90 mmHg hasta controlar el sangrado, con hemoderivados',
            'Sí: noradrenalina hasta PAS 110',
            'Sí: dobutamina',
            'Suero fisiológico 2 L rápido',
          ],
          correcta: 0,
          explicacion:
            'Sin TCE, en un paciente joven y sin cardiopatía, se permite durante un tiempo limitado una PAS de 70-90 mmHg hasta controlar el foco de sangrado.',
        },
        {
          minuto: 20,
          quien: 'Gasometría',
          texto: 'Calcio iónico 1,08 mmol/L. ¿Damos calcio?',
          opciones: [
            'No: el objetivo es más de 1 mmol/L; seguir controlando',
            'Cloruro cálcico 10 mL al 10 %',
            'Gluconato cálcico 10 mL al 10 %',
            'Cloruro cálcico 20 mL al 10 %',
          ],
          correcta: 0,
          explicacion: 'El cloruro cálcico se da cuando el calcio iónico es inferior a 1 mmol/L; con 1,08 se vigila.',
        },
        {
          minuto: 26,
          quien: 'ROTEM',
          texto: 'FIBTEM A5 de 12 mm. ¿Damos más fibrinógeno?',
          opciones: [
            'No por ahora: el FIBTEM A5 está por encima de 7-9 mm',
            'Sí, fibrinógeno 3-4 g',
            'Sí, fibrinógeno 1 g',
            'Sí, plasma fresco congelado en lugar de fibrinógeno',
          ],
          correcta: 0,
          explicacion: 'El fibrinógeno guiado por objetivos se da con FIBTEM A5 inferior a 7-9 mm; con 12-14 mm no está indicado.',
        },
        {
          minuto: 32,
          quien: 'Jefe de equipo',
          texto: 'Farmacia, ¿cómo seguimos con el ácido tranexámico?',
          opciones: [
            'Segunda dosis de 1 g en perfusión durante 8 horas',
            'Repetir 1 g en bolo ahora',
            'No hace falta más ácido tranexámico',
            '2 g en bolo',
          ],
          correcta: 0,
          explicacion: 'El protocolo pauta 1 g en 10 minutos y otro 1 g en las 8 horas siguientes.',
        },
      ],
    },
    {
      id: 'S3',
      titulo: 'Atropello con dabigatrán',
      prealerta:
        'Sant Pau, aquí SVA del SEM. Llegada en unos doce minutos. Varón de 63 años, atropellado por un turismo. Glasgow 14. Dolor abdominal con defensa en el hipocondrio izquierdo. Tensión 88 de sistólica, frecuencia 108. Unos 75 kilos. Toma dabigatrán 150 miligramos cada 12 horas; última dosis esta mañana. Le hemos administrado un gramo de ácido tranexámico hace veinte minutos. Cambio.',
      paciente: {
        edad: 63,
        sexo: 'Hombre',
        peso_kg: 75,
        anticoagulante: 'Dabigatrán (última dosis esta mañana)',
        tce: false,
        pas: 88,
        fc: 108,
        glasgow: 14,
        txa_prehospitalario: true,
      },
      clave_escucha: { anticoag: 'Dabigatrán', tce: 'No', txa: 'Sí', si: 'Mayor de 1', peso: 75 },
      bandeja: {
        requeridos: [
          {
            grupo: 'ida',
            min: 5,
            max: 5,
            unidad: 'g',
            explicacion: 'Dabigatrán: idarucizumab 5 g (2 viales de 2,5 g).',
          },
          {
            grupo: 'txa',
            min: 1000,
            max: 1000,
            unidad: 'mg',
            explicacion:
              'Ya recibió el primer gramo de ácido tranexámico en la ambulancia: solo hay que preparar la segunda dosis, 1 g para 8 horas.',
          },
          {
            grupo: 'fib',
            min: 2,
            max: 2,
            unidad: 'g',
            explicacion:
              'Fibrinógeno 2 g empírico (2 viales): paciente inestable con un mecanismo que hace sospechar un sangrado importante, hasta tener el ROTEM.',
          },
          {
            grupo: 'plasmalyte',
            min: 1,
            max: 10,
            unidad: 'bolsa',
            explicacion: 'Cristaloide balanceado sin calcio (Plasmalyte), dosis inicial de 10-15 mL/kg.',
          },
        ],
        no_indicados: ['ccp', 'prot', 'ddavp', 'ssf', 'ringer', 'cagluc', 'dobu'],
        neutros: ['nora', 'cacl'],
      },
      banco: { ptm: true, plaquetas: 'neutro' },
      eventos: [
        {
          minuto: 7,
          quien: 'Gasometría',
          texto: 'Calcio iónico 0,88 mmol/L. ¿Qué hacemos?',
          opciones: [
            'Cloruro cálcico 10 mL al 10 % por una vía distinta de la de los hemoderivados',
            'Cloruro cálcico 10 mL al 10 % por la misma vía de los concentrados de hematíes',
            'Gluconato cálcico 10 mL al 10 %',
            'No tratar hasta el siguiente control',
          ],
          correcta: 0,
          explicacion:
            'Con calcio iónico inferior a 1 mmol/L se administra cloruro cálcico 10 mL al 10 %, nunca por la misma vía que los hemoderivados.',
        },
        {
          minuto: 12,
          quien: 'Jefe de equipo',
          texto: '¿Damos también complejo protrombínico?',
          opciones: [
            'No: con idarucizumab disponible no hace falta; el CCP es la alternativa si no hubiera idarucizumab',
            'Sí, 25-50 UI/kg',
            'Sí, 15 UI/kg',
            'Sí, 30 UI/kg',
          ],
          correcta: 0,
          explicacion: 'Para el dabigatrán el protocolo indica idarucizumab 5 g; el complejo protrombínico solo si no está disponible.',
        },
        {
          minuto: 17,
          quien: 'Jefe de equipo',
          texto: 'PAS 76, sin TCE. ¿Iniciamos noradrenalina para llegar a 110?',
          opciones: [
            'No: hipotensión permisiva, PAS de 70-90 mmHg hasta controlar el sangrado, con hemoderivados',
            'Sí: noradrenalina hasta PAS 110',
            'Sí: dobutamina',
            'Suero fisiológico 2 L rápido',
          ],
          correcta: 0,
          explicacion:
            'Sin TCE, en un paciente joven y sin cardiopatía, se permite durante un tiempo limitado una PAS de 70-90 mmHg hasta controlar el foco de sangrado.',
        },
        {
          minuto: 22,
          quien: 'Banco de sangre',
          texto: '¿Qué proporción de plasma y concentrados de hematíes enviamos?',
          opciones: [
            'Al menos 1 plasma por cada 2 concentrados de hematíes',
            '1 plasma por cada 4 concentrados',
            'Solo concentrados de hematíes hasta tener el ROTEM',
            'Solo plasma',
          ],
          correcta: 0,
          explicacion: 'En la hemorragia masiva el protocolo recomienda una proporción alta de plasma: al menos 1:2.',
        },
        {
          minuto: 28,
          quien: 'ROTEM',
          texto: 'FIBTEM A5 de 6 mm. ¿Qué propones?',
          opciones: ['Fibrinógeno 3-4 g', 'Fibrinógeno 1 g', 'Solo plasma fresco congelado', 'Esperar al siguiente ROTEM'],
          correcta: 0,
          explicacion: 'Con FIBTEM A5 inferior a 7-9 mm se administran 3-4 g de fibrinógeno, guiados por el ROTEM.',
        },
      ],
    },
    {
      id: 'S4',
      titulo: 'Caída de una anciana con enoxaparina',
      prealerta:
        'Sant Pau, aquí SVA del SEM. Llegada en unos diez minutos. Mujer de 78 años, caída por las escaleras de su casa. Glasgow 15. Deformidad en el muslo derecho y dolor pélvico. Tensión 86 de sistólica, frecuencia 112. Unos 60 kilos. Está con enoxaparina 60 miligramos cada 12 horas por una embolia de pulmón; se puso la última dosis hace unas cinco horas. No hemos dado tranexámico. Cambio.',
      paciente: {
        edad: 78,
        sexo: 'Mujer',
        peso_kg: 60,
        anticoagulante: 'Enoxaparina 60 mg/12 h (última dosis hace 5 h)',
        tce: false,
        pas: 86,
        fc: 112,
        glasgow: 15,
        txa_prehospitalario: false,
      },
      clave_escucha: { anticoag: 'Enoxaparina', tce: 'No', txa: 'No', si: 'Mayor de 1', peso: 60 },
      bandeja: {
        requeridos: [
          {
            grupo: 'prot',
            min: 50,
            max: 50,
            unidad: 'mg',
            explicacion:
              'HBPM hace menos de 8 h: 1 mg de protamina por cada 100 UI anti-Xa. 60 mg de enoxaparina son 6.000 UI anti-Xa, que darían 60 mg, pero el máximo es 50 mg (1 vial).',
          },
          {
            grupo: 'txa',
            min: 1000,
            max: 2000,
            unidad: 'mg',
            explicacion:
              'Ácido tranexámico 1 g en 10 minutos (2 ampollas), cuanto antes y sin esperar al ROTEM. Puedes dejar preparada también la segunda dosis de 1 g para 8 horas.',
          },
          {
            grupo: 'fib',
            min: 2,
            max: 2,
            unidad: 'g',
            explicacion:
              'Fibrinógeno 2 g empírico (2 viales): paciente inestable con un mecanismo que hace sospechar un sangrado importante, hasta tener el ROTEM.',
          },
          {
            grupo: 'plasmalyte',
            min: 1,
            max: 10,
            unidad: 'bolsa',
            explicacion: 'Cristaloide balanceado sin calcio (Plasmalyte), dosis inicial de 10-15 mL/kg.',
          },
        ],
        no_indicados: ['ccp', 'ida', 'ddavp', 'ssf', 'ringer', 'cagluc', 'dobu'],
        neutros: ['nora', 'cacl'],
      },
      banco: { ptm: true, plaquetas: 'neutro' },
      eventos: [
        {
          minuto: 6,
          quien: 'Residente de urgencias',
          texto: 'PAS 84, sin TCE. Propongo hipotensión permisiva, PAS de 70-90. ¿Farmacia?',
          opciones: [
            'No: está contraindicada en ancianos; objetivo de presión individualizado, con reposición y noradrenalina si no responde',
            'Sí, PAS de 70-90 mmHg',
            'Dobutamina',
            'Suero fisiológico 2 L rápido',
          ],
          correcta: 0,
          explicacion:
            'La hipotensión permisiva está contraindicada en pacientes con neurotrauma, exanguinados, ancianos o con enfermedad cardiovascular.',
        },
        {
          minuto: 12,
          quien: 'Gasometría',
          texto: 'Calcio iónico 0,96 mmol/L. ¿Qué hacemos?',
          opciones: [
            'Cloruro cálcico 10 mL al 10 % por una vía distinta de la de los hemoderivados',
            'Cloruro cálcico 10 mL al 10 % por la misma vía de los concentrados de hematíes',
            'Gluconato cálcico 10 mL al 10 %',
            'No tratar hasta el siguiente control',
          ],
          correcta: 0,
          explicacion:
            'Con calcio iónico inferior a 1 mmol/L se administra cloruro cálcico 10 mL al 10 %, nunca por la misma vía que los hemoderivados.',
        },
        {
          minuto: 18,
          quien: 'ROTEM',
          texto: 'FIBTEM A5 de 14 mm. ¿Damos más fibrinógeno?',
          opciones: [
            'No por ahora: el FIBTEM A5 está por encima de 7-9 mm',
            'Sí, fibrinógeno 3-4 g',
            'Sí, fibrinógeno 1 g',
            'Sí, plasma fresco congelado en lugar de fibrinógeno',
          ],
          correcta: 0,
          explicacion: 'El fibrinógeno guiado por objetivos se da con FIBTEM A5 inferior a 7-9 mm; con 12-14 mm no está indicado.',
        },
        {
          minuto: 24,
          quien: 'Anestesista',
          texto: 'Ecocardiografía: disfunción del ventrículo izquierdo. Sigue hipotensa pese a la reposición y a la noradrenalina.',
          opciones: ['Añadir dobutamina', 'Subir solo la noradrenalina', 'Suspender la noradrenalina', 'Bolo de suero fisiológico'],
          correcta: 0,
          explicacion: 'Con disfunción miocárdica en la ecocardiografía, el protocolo recomienda añadir dobutamina como soporte.',
        },
        {
          minuto: 30,
          quien: 'Jefe de equipo',
          texto: 'Farmacia, ¿cómo seguimos con el ácido tranexámico?',
          opciones: [
            'Segunda dosis de 1 g en perfusión durante 8 horas',
            'Repetir 1 g en bolo ahora',
            'No hace falta más ácido tranexámico',
            '2 g en bolo',
          ],
          correcta: 0,
          explicacion: 'El protocolo pauta 1 g en 10 minutos y otro 1 g en las 8 horas siguientes.',
        },
      ],
    },
    {
      id: 'S5',
      titulo: 'Moto con doble antiagregación y TCE',
      prealerta:
        'Sant Pau, aquí SVA del SEM. Llegada en unos quince minutos. Varón de 66 años, motorista, derrape a alta velocidad. Glasgow 8, lo hemos intubado en el lugar. Tensión 92 de sistólica, frecuencia 100. Unos 90 kilos. Lleva un stent coronario desde hace tres meses y toma ácido acetilsalicílico y clopidogrel. No hemos dado tranexámico. Cambio.',
      paciente: {
        edad: 66,
        sexo: 'Hombre',
        peso_kg: 90,
        anticoagulante: 'Ácido acetilsalicílico + clopidogrel',
        tce: true,
        pas: 92,
        fc: 100,
        glasgow: 8,
        txa_prehospitalario: false,
      },
      clave_escucha: {
        anticoag: 'Ácido acetilsalicílico + clopidogrel',
        tce: 'Sí',
        txa: 'No',
        si: 'Mayor de 1',
        peso: 90,
      },
      bandeja: {
        requeridos: [
          {
            grupo: 'ddavp',
            min: 24.3,
            max: 29.7,
            unidad: 'µg',
            explicacion: 'Antiagregantes: desmopresina 0,3 µg/kg = 27 µg para 90 kg, que son 7 ampollas de 4 µg (28 µg).',
          },
          {
            grupo: 'txa',
            min: 1000,
            max: 2000,
            unidad: 'mg',
            explicacion:
              'Ácido tranexámico 1 g en 10 minutos (2 ampollas), cuanto antes y sin esperar al ROTEM. Puedes dejar preparada también la segunda dosis de 1 g para 8 horas.',
          },
          {
            grupo: 'fib',
            min: 2,
            max: 2,
            unidad: 'g',
            explicacion:
              'Fibrinógeno 2 g empírico (2 viales): paciente inestable con un mecanismo que hace sospechar un sangrado importante, hasta tener el ROTEM.',
          },
          {
            grupo: 'plasmalyte',
            min: 1,
            max: 10,
            unidad: 'bolsa',
            explicacion: 'Cristaloide balanceado sin calcio (Plasmalyte), dosis inicial de 10-15 mL/kg.',
          },
        ],
        no_indicados: ['ccp', 'ida', 'prot', 'ssf', 'ringer', 'cagluc', 'dobu'],
        neutros: ['nora', 'cacl'],
      },
      banco: { ptm: true, plaquetas: 'requerido' },
      eventos: [
        {
          minuto: 6,
          quien: 'Anestesista',
          texto: 'PAS 96, PAM 68. Propongo mantener hipotensión permisiva hasta el quirófano. ¿Farmacia?',
          opciones: [
            'No: con TCE grave el objetivo es PAM ≥90 mmHg o PAS ≥110 mmHg; noradrenalina junto con la reposición, por vía periférica si hace falta',
            'Sí: PAS de 70-90 mmHg hasta controlar el sangrado',
            'Dobutamina',
            'Esperar a tener una vía central para iniciar la noradrenalina',
          ],
          correcta: 0,
          explicacion:
            'La hipotensión permisiva está contraindicada en el TCE. El objetivo es PAM ≥90 mmHg o PAS ≥110 mmHg; la noradrenalina es el vasopresor de elección y la vía periférica es segura.',
        },
        {
          minuto: 12,
          quien: 'Enfermería',
          texto: '¿Pongo Ringer lactato para la reposición?',
          opciones: [
            'No: en el TCE grave se evitan las soluciones hipotónicas; Plasmalyte',
            'Sí, Ringer lactato',
            'Suero glucosado al 5 %',
            'Un coloide',
          ],
          correcta: 0,
          explicacion: 'El protocolo evita el Ringer lactato y los glucosados en el TCE grave; el cristaloide de elección es Plasmalyte.',
        },
        {
          minuto: 18,
          quien: 'Gasometría',
          texto: 'Calcio iónico 0,90 mmol/L. ¿Qué hacemos?',
          opciones: [
            'Cloruro cálcico 10 mL al 10 % por una vía distinta de la de los hemoderivados',
            'Cloruro cálcico 10 mL al 10 % por la misma vía de los concentrados de hematíes',
            'Gluconato cálcico 10 mL al 10 %',
            'No tratar hasta el siguiente control',
          ],
          correcta: 0,
          explicacion:
            'Con calcio iónico inferior a 1 mmol/L se administra cloruro cálcico 10 mL al 10 %, nunca por la misma vía que los hemoderivados.',
        },
        {
          minuto: 24,
          quien: 'ROTEM',
          texto: 'FIBTEM A5 de 6 mm. ¿Qué propones?',
          opciones: ['Fibrinógeno 3-4 g', 'Fibrinógeno 1 g', 'Solo plasma fresco congelado', 'Esperar al siguiente ROTEM'],
          correcta: 0,
          explicacion: 'Con FIBTEM A5 inferior a 7-9 mm se administran 3-4 g de fibrinógeno, guiados por el ROTEM.',
        },
        {
          minuto: 30,
          quien: 'Jefe de equipo',
          texto: 'Farmacia, ¿cómo seguimos con el ácido tranexámico?',
          opciones: [
            'Segunda dosis de 1 g en perfusión durante 8 horas',
            'Repetir 1 g en bolo ahora',
            'No hace falta más ácido tranexámico',
            '2 g en bolo',
          ],
          correcta: 0,
          explicacion: 'El protocolo pauta 1 g en 10 minutos y otro 1 g en las 8 horas siguientes.',
        },
      ],
    },
  ],
};

export const NOMBRES_GRUPO: Record<string, string> = {
  ccp: 'Complejo protrombínico (CCP)',
  fib: 'Fibrinógeno humano',
  txa: 'Ácido tranexámico',
  ida: 'Idarucizumab',
  prot: 'Protamina',
  ddavp: 'Desmopresina',
  cacl: 'Cloruro cálcico 10 %',
  cagluc: 'Gluconato cálcico 10 %',
  plasmalyte: 'Plasmalyte 500 mL',
  ssf: 'Suero fisiológico 0,9 %',
  ringer: 'Ringer lactato',
  nora: 'Noradrenalina',
  dobu: 'Dobutamina',
};

export const UNIDADES_GRUPO: Record<string, string> = {
  ccp: 'UI',
  fib: 'g',
  txa: 'mg',
  ida: 'g',
  prot: 'mg',
  ddavp: 'µg',
  cacl: 'ampolla',
  cagluc: 'ampolla',
  plasmalyte: 'bolsa',
  ssf: 'bolsa',
  ringer: 'bolsa',
  nora: 'ampolla',
  dobu: 'vial',
};
